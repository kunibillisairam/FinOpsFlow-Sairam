"""FOCUS 1.0 schema, data quality, and cost reconciliation validator."""

from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path
from typing import Any

import duckdb
import pyarrow as pa
import pyarrow.parquet as pq

from app.normalization.focus_mapping import (
    AZURE_FOCUS_MAPPINGS,
    FOCUS_ARROW_SCHEMA,
    FOCUS_DECIMAL_TYPE,
)

# Fields that must be non-null whenever populated in FinOpsFlow's Azure normalization.
STRICT_NON_NULL_COLUMNS = (
    "ProviderName",
    "BillingAccountId",
    "BillingAccountName",
    "BillingCurrency",
    "BillingPeriodStart",
    "BillingPeriodEnd",
    "ChargePeriodStart",
    "ChargeCategory",
    "BilledCost",
    "ServiceName",
    "SubAccountId",
    "SubAccountName",
)

# FOCUS 1.0 mandatory columns that are intentionally allowed NULL/partial on this export.
KNOWN_UNRESOLVED_COLUMNS = (
    "EffectiveCost",
    "ServiceCategory",
    "ChargeClass",
)


@dataclass
class FocusValidationResult:
    """Detailed validation results for a normalized FOCUS 1.0 Parquet dataset."""

    output_path: Path
    exists: bool = False
    readable: bool = False
    row_count: int = 0
    expected_row_count: int = 0
    row_count_match: bool = False
    schema_columns_present: bool = False
    types_match: bool = False
    currencies_valid: bool = False
    dates_valid: bool = False
    billed_cost_reconciled: bool = False
    billed_cost_diff: Decimal = Decimal("0")
    null_counts: dict[str, int] = field(default_factory=dict)
    issues: list[dict[str, Any]] = field(default_factory=list)
    mapping_completeness: dict[str, int] = field(default_factory=dict)

    @property
    def structural_valid(self) -> bool:
        """True when schema, row counts, types, currencies, dates, and BilledCost pass."""
        return (
            self.exists
            and self.readable
            and self.row_count_match
            and self.schema_columns_present
            and self.types_match
            and self.currencies_valid
            and self.dates_valid
            and self.billed_cost_reconciled
            and not any(i["severity"] == "error" for i in self.issues)
        )

    @property
    def compliance_status(self) -> str:
        """Never claim full FOCUS compliance while mandatory mappings remain unresolved."""
        if not self.structural_valid:
            return "failed"
        has_warnings = any(i["severity"] == "warning" for i in self.issues)
        return "partial_compliance" if has_warnings else "compliant"


def _escape_sql_path(path: Path) -> str:
    return path.resolve().as_posix().replace("'", "''")


def validate_focus_parquet(
    output_path: Path,
    expected_row_count: int,
    expected_billed_cost_sum: Decimal,
    cost_tolerance: Decimal = Decimal("0.0001"),
) -> FocusValidationResult:
    """Run structural, semantic, currency, date, and cost reconciliation checks."""
    result = FocusValidationResult(
        output_path=output_path,
        expected_row_count=expected_row_count,
    )

    # Mapping completeness summary
    counts: dict[str, int] = {}
    for m in AZURE_FOCUS_MAPPINGS:
        counts[m.status] = counts.get(m.status, 0) + 1
    result.mapping_completeness = counts

    if not output_path.exists():
        result.issues.append(
            {"severity": "error", "check": "file_exists", "detail": f"Missing file: {output_path}"}
        )
        return result

    result.exists = True

    try:
        pf = pq.ParquetFile(output_path)
        actual_schema = pf.schema_arrow
        result.readable = True
        result.row_count = pf.metadata.num_rows
        result.row_count_match = result.row_count == expected_row_count
        if not result.row_count_match:
            result.issues.append(
                {
                    "severity": "error",
                    "check": "row_count_match",
                    "detail": f"expected={expected_row_count}, actual={result.row_count}",
                }
            )

        expected_names = FOCUS_ARROW_SCHEMA.names
        missing_cols = [name for name in expected_names if name not in actual_schema.names]
        result.schema_columns_present = len(missing_cols) == 0
        if missing_cols:
            result.issues.append(
                {
                    "severity": "error",
                    "check": "required_columns",
                    "detail": f"Missing columns: {', '.join(missing_cols)}",
                }
            )

        type_mismatches: list[str] = []
        for field_def in FOCUS_ARROW_SCHEMA:
            if field_def.name in actual_schema.names:
                actual_type = actual_schema.field(field_def.name).type
                if actual_type != field_def.type:
                    type_mismatches.append(
                        f"{field_def.name}: expected {field_def.type}, got {actual_type}"
                    )
        result.types_match = len(type_mismatches) == 0
        if type_mismatches:
            result.issues.append(
                {
                    "severity": "error",
                    "check": "data_types",
                    "detail": "; ".join(type_mismatches),
                }
            )

        # Verify decimal type on cost columns explicitly.
        for cost_col in ("BilledCost", "EffectiveCost", "UsageQuantity"):
            if cost_col in actual_schema.names:
                if actual_schema.field(cost_col).type != FOCUS_DECIMAL_TYPE:
                    result.types_match = False

        # Collect null counts from Arrow table.
        table = pf.read()
        for col_name in actual_schema.names:
            result.null_counts[col_name] = int(table.column(col_name).null_count)

        for col_name in STRICT_NON_NULL_COLUMNS:
            nulls = result.null_counts.get(col_name, 0)
            if nulls > 0:
                result.issues.append(
                    {
                        "severity": "error",
                        "check": "mandatory_non_null",
                        "detail": f"{col_name} has {nulls:,} unexpected null value(s).",
                    }
                )

        for col_name in KNOWN_UNRESOLVED_COLUMNS:
            nulls = result.null_counts.get(col_name, 0)
            if nulls > 0:
                result.issues.append(
                    {
                        "severity": "warning",
                        "check": "unresolved_focus_field",
                        "detail": f"{col_name} has {nulls:,} NULL row(s) (intentionally left unresolved; not fabricated).",
                    }
                )
    except Exception as exc:
        result.readable = False
        result.issues.append(
            {"severity": "error", "check": "parquet_read", "detail": str(exc)}
        )
        return result

    if not result.schema_columns_present:
        return result

    # Semantic checks via DuckDB
    conn = duckdb.connect(":memory:")
    try:
        escaped = _escape_sql_path(output_path)

        bad_currency = int(
            conn.execute(
                f"""
                SELECT COUNT(*) FROM read_parquet('{escaped}')
                WHERE BillingCurrency IS NULL OR LENGTH(BillingCurrency) != 3
                """
            ).fetchone()[0]
        )
        result.currencies_valid = bad_currency == 0
        if bad_currency > 0:
            result.issues.append(
                {
                    "severity": "error",
                    "check": "billing_currency",
                    "detail": f"{bad_currency:,} row(s) have invalid BillingCurrency.",
                }
            )

        bad_dates = int(
            conn.execute(
                f"""
                SELECT COUNT(*) FROM read_parquet('{escaped}')
                WHERE BillingPeriodStart IS NULL
                   OR BillingPeriodEnd IS NULL
                   OR ChargePeriodStart IS NULL
                   OR BillingPeriodEnd < BillingPeriodStart
                """
            ).fetchone()[0]
        )
        result.dates_valid = bad_dates == 0
        if bad_dates > 0:
            result.issues.append(
                {
                    "severity": "error",
                    "check": "date_validity",
                    "detail": f"{bad_dates:,} row(s) have invalid or out-of-order dates.",
                }
            )

        actual_billed = Decimal(
            str(
                conn.execute(
                    f"SELECT COALESCE(SUM(BilledCost), 0) FROM read_parquet('{escaped}')"
                ).fetchone()[0]
            )
        )
        result.billed_cost_diff = abs(actual_billed - expected_billed_cost_sum)
        result.billed_cost_reconciled = result.billed_cost_diff <= cost_tolerance
        if not result.billed_cost_reconciled:
            result.issues.append(
                {
                    "severity": "error",
                    "check": "billed_cost_reconciliation",
                    "detail": (
                        f"expected={expected_billed_cost_sum}, actual={actual_billed}, "
                        f"diff={result.billed_cost_diff}"
                    ),
                }
            )
    finally:
        conn.close()

    return result
