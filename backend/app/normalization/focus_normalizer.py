"""FOCUS 1.0 normalization engine powered by DuckDB and PyArrow."""

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
import time

import duckdb
import pyarrow as pa
import pyarrow.parquet as pq

from app.config import settings
from app.normalization.focus_mapping import (
    AZURE_CHARGE_CATEGORY_MAP,
    AZURE_EFFECTIVE_COST_ELIGIBLE_MODELS,
    FOCUS_ARROW_SCHEMA,
    FOCUS_VERSION,
    get_adapter,
)
from app.normalization.focus_validator import FocusValidationResult, validate_focus_parquet
from app.normalization.report import write_focus_report


class NormalizationError(RuntimeError):
    """Raised when FOCUS normalization fails due to missing input or schema errors."""


@dataclass
class NormalizationSummary:
    """Execution metadata and reconciliation metrics for a normalization run."""

    provider: str
    focus_version: str
    input_path: Path
    output_path: Path
    input_row_count: int
    output_row_count: int
    input_billed_cost_sum: Decimal
    output_billed_cost_sum: Decimal
    effective_cost_populated_rows: int
    effective_cost_null_rows: int
    output_size_bytes: int
    elapsed_ms: float
    validation: FocusValidationResult
    warnings: list[str] = field(default_factory=list)


def _escape_sql_path(path: Path) -> str:
    return path.resolve().as_posix().replace("'", "''")


def _build_azure_normalization_sql(input_parquet: Path) -> str:
    """Construct DuckDB SQL transforming Azure EA Actual Cost to FOCUS 1.0 schema."""
    escaped = _escape_sql_path(input_parquet)
    charge_cases = "\n        ".join(
        f"WHEN ChargeType = '{src}' THEN '{dst}'"
        for src, dst in AZURE_CHARGE_CATEGORY_MAP.items()
    )
    eligible_sql = ", ".join(f"'{m}'" for m in sorted(AZURE_EFFECTIVE_COST_ELIGIBLE_MODELS))

    return f"""
SELECT
    CASE
        WHEN PublisherType = 'Azure' THEN 'Microsoft'
        ELSE PublisherType
    END AS ProviderName,
    NULLIF(TRIM(BillingAccountId), '') AS BillingAccountId,
    NULLIF(TRIM(BillingAccountName), '') AS BillingAccountName,
    UPPER(NULLIF(TRIM(BillingCurrencyCode), '')) AS BillingCurrency,
    TRY_STRPTIME(BillingPeriodStartDate, '%m/%d/%Y')::TIMESTAMPTZ AS BillingPeriodStart,
    (TRY_STRPTIME(BillingPeriodEndDate, '%m/%d/%Y') + INTERVAL 1 DAY)::TIMESTAMPTZ AS BillingPeriodEnd,
    TRY_STRPTIME(Date, '%m/%d/%Y')::TIMESTAMPTZ AS ChargePeriodStart,
    CASE
        {charge_cases}
        ELSE NULL
    END AS ChargeCategory,
    CAST(NULL AS VARCHAR) AS ChargeClass,
    TRY_CAST(CostInBillingCurrency AS DECIMAL(18, 6)) AS BilledCost,
    CASE
        WHEN PricingModel IN ({eligible_sql}) AND ChargeType = 'Usage'
            THEN TRY_CAST(CostInBillingCurrency AS DECIMAL(18, 6))
        ELSE CAST(NULL AS DECIMAL(18, 6))
    END AS EffectiveCost,
    TRY_CAST(Quantity AS DECIMAL(18, 6)) AS UsageQuantity,
    NULLIF(TRIM(MeterCategory), '') AS ServiceName,
    CAST(NULL AS VARCHAR) AS ServiceCategory,
    NULLIF(TRIM(ResourceId), '') AS ResourceId,
    NULLIF(TRIM(ResourceName), '') AS ResourceName,
    NULLIF(TRIM(ResourceLocation), '') AS RegionName,
    NULLIF(TRIM(SubscriptionId), '') AS SubAccountId,
    NULLIF(TRIM(SubscriptionName), '') AS SubAccountName,
    NULLIF(TRIM(PricingModel), '') AS x_AzurePricingModel,
    NULLIF(TRIM(ServiceFamily), '') AS x_AzureServiceFamilyRaw,
    CASE
        WHEN PricingModel IN ({eligible_sql}) AND ChargeType = 'Usage'
            THEN 'derived_ondemand_or_spot_usage'
        ELSE 'unresolved_commitment_actual_export'
    END AS x_EffectiveCostStatus,
    Date AS x_BillingDateRaw
FROM read_parquet('{escaped}')
""".strip()


def normalize_azure_to_focus(
    input_path: Path | None = None,
    output_path: Path | None = None,
    compression: str = "snappy",
) -> NormalizationSummary:
    """Transform ``data/processed/azure/billing.parquet`` into FOCUS 1.0 Parquet."""
    adapter = get_adapter("azure")
    src = input_path or (settings.data_dir / "processed" / "azure" / "billing.parquet")
    dst = output_path or (settings.data_dir / "processed" / "focus" / "focus_billing.parquet")

    if not src.exists():
        raise NormalizationError(f"Azure Parquet input not found: {src}")

    start = time.perf_counter()
    conn = duckdb.connect(":memory:")
    try:
        conn.execute("SET TimeZone = 'UTC';")
        escaped_src = _escape_sql_path(src)
        actual_cols = [
            row[0] for row in conn.execute(f"DESCRIBE SELECT * FROM read_parquet('{escaped_src}')").fetchall()
        ]
        missing = [c for c in adapter.get_required_source_columns() if c not in actual_cols]
        if missing:
            raise NormalizationError(
                f"Azure Parquet missing required column(s) for FOCUS normalization: {', '.join(missing)}"
            )

        input_stats = conn.execute(
            f"""
            SELECT
                COUNT(*) AS cnt,
                COALESCE(SUM(TRY_CAST(CostInBillingCurrency AS DECIMAL(18, 6))), 0) AS sum_cost
            FROM read_parquet('{escaped_src}')
            """
        ).fetchall()[0]
        input_row_count = int(input_stats[0])
        input_billed_sum = Decimal(str(input_stats[1]))

        sql = _build_azure_normalization_sql(src)
        arrow_table = conn.sql(sql).to_arrow_table()
        # Enforce canonical schema types explicitly (UTC timestamp[us] and decimal128(18, 6)).
        arrow_table = arrow_table.cast(FOCUS_ARROW_SCHEMA, safe=False)

        dst.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = dst.with_suffix(".parquet.tmp")
        pq.write_table(arrow_table, tmp_path, compression=compression)
        tmp_path.replace(dst)

        eff_col = arrow_table.column("EffectiveCost")
        eff_nulls = int(eff_col.null_count)
        eff_populated = int(arrow_table.num_rows - eff_nulls)
        billed_sum_out = conn.execute(
            f"SELECT COALESCE(SUM(BilledCost), 0) FROM read_parquet('{_escape_sql_path(dst)}')"
        ).fetchone()[0]
        output_billed_sum = Decimal(str(billed_sum_out))
    finally:
        conn.close()

    elapsed_ms = (time.perf_counter() - start) * 1000.0
    validation = validate_focus_parquet(
        output_path=dst,
        expected_row_count=input_row_count,
        expected_billed_cost_sum=input_billed_sum,
    )

    warnings = [
        "EffectiveCost left NULL for commitment rows (Reservation/SavingsPlan) because EA-Cost-Actual.csv is not an amortized export.",
        "ServiceCategory left NULL because Azure ServiceFamily is uniformly 'Compute' across all rows in this export.",
        "ChargeClass left NULL because no correction/adjustment column exists in the Azure export.",
        "BillingPeriodEnd converted from Azure's inclusive end date (2024-06-30) to FOCUS exclusive UTC boundary (2024-07-01T00:00:00Z).",
    ]

    return NormalizationSummary(
        provider="azure",
        focus_version=FOCUS_VERSION,
        input_path=src,
        output_path=dst,
        input_row_count=input_row_count,
        output_row_count=validation.row_count,
        input_billed_cost_sum=input_billed_sum,
        output_billed_cost_sum=output_billed_sum,
        effective_cost_populated_rows=eff_populated,
        effective_cost_null_rows=eff_nulls,
        output_size_bytes=dst.stat().st_size,
        elapsed_ms=elapsed_ms,
        validation=validation,
        warnings=warnings,
    )


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="FinOpsFlow Step 4: Normalize Azure billing Parquet into FOCUS 1.0 schema."
    )
    parser.add_argument(
        "--provider",
        choices=["azure"],
        default="azure",
        help="Provider to normalize (AWS CUR adapter pending real dataset).",
    )
    parser.add_argument(
        "--report",
        action="store_true",
        help="Generate/update docs/focus_normalization_report.md after normalization.",
    )
    return parser


def main() -> int:
    args = _build_arg_parser().parse_args()
    summary = normalize_azure_to_focus()

    print(
        f"[FOCUS {summary.focus_version}] provider={summary.provider} "
        f"rows={summary.output_row_count:,}/{summary.input_row_count:,} "
        f"elapsed={summary.elapsed_ms:.1f}ms"
    )
    print(f"  Output: {summary.output_path} ({summary.output_size_bytes:,} bytes)")
    print(
        f"  BilledCost sum: input={summary.input_billed_cost_sum} "
        f"output={summary.output_billed_cost_sum}"
    )
    print(
        f"  EffectiveCost: populated={summary.effective_cost_populated_rows:,} "
        f"null_unresolved={summary.effective_cost_null_rows:,}"
    )
    print(f"  Validation status: {summary.validation.compliance_status}")
    for issue in summary.validation.issues:
        print(f"  ISSUE [{issue['severity']}]: {issue['check']} - {issue['detail']}")

    if args.report:
        report_path = settings.base_dir / "docs" / "focus_normalization_report.md"
        write_focus_report(summary, report_path, generated_at=datetime.now(timezone.utc))
        print(f"Report written to: {report_path}")

    return 0 if summary.validation.structural_valid else 1


if __name__ == "__main__":
    raise SystemExit(main())
