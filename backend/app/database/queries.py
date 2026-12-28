"""Schema-verified DuckDB OLAP analytical queries for FinOpsFlow."""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from pathlib import Path
import time
from typing import Any

from app.config import settings
from app.database.duckdb_manager import DuckDBManager, DuckDBManagerError
from app.database.report import write_duckdb_report


@dataclass
class QueryResult:
    """Result and timing metadata for a single DuckDB analytical query."""

    key: str
    title: str
    sql: str
    columns: list[str]
    rows: list[tuple[Any, ...]]
    elapsed_ms: float

    @property
    def row_count(self) -> int:
        return len(self.rows)

    def to_dicts(self) -> list[dict[str, Any]]:
        return [dict(zip(self.columns, row)) for row in self.rows]


REQUIRED_AZURE_COLUMNS = (
    "Date",
    "CostInBillingCurrency",
    "BillingCurrencyCode",
    "SubscriptionName",
    "SubscriptionId",
    "MeterCategory",
    "ResourceId",
    "ResourceName",
    "ResourceGroup",
)


def _validate_columns(actual_columns: list[str], required: tuple[str, ...], view_name: str) -> None:
    missing = [col for col in required if col not in actual_columns]
    if missing:
        raise DuckDBManagerError(
            f"View '{view_name}' is missing required column(s): {', '.join(missing)}"
        )


def build_azure_queries(view_name: str = "azure_billing") -> list[tuple[str, str, str]]:
    """Build the 6 required analytical SQL queries for the raw Azure Parquet view.

    Uses ``TRY_CAST`` and ``TRY_STRPTIME(..., '%m/%d/%Y')`` because raw CSV
    ingestion preserved columns as ``string`` via the lossless fallback.
    """
    return [
        (
            "total_expenditure",
            "Total Cloud Expenditure",
            f"""
SELECT
    COALESCE(MIN(BillingCurrencyCode), 'UNKNOWN') AS currency,
    ROUND(SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)), 4) AS total_cost,
    COUNT(*) AS record_count,
    COUNT(DISTINCT SubscriptionId) AS subscription_count,
    COUNT(DISTINCT ResourceId) AS resource_count,
    MIN(TRY_STRPTIME(Date, '%m/%d/%Y')::DATE) AS min_date,
    MAX(TRY_STRPTIME(Date, '%m/%d/%Y')::DATE) AS max_date
FROM {view_name}
""".strip(),
        ),
        (
            "daily_expenditure",
            "Daily Expenditure",
            f"""
SELECT
    TRY_STRPTIME(Date, '%m/%d/%Y')::DATE AS usage_date,
    COUNT(*) AS record_count,
    ROUND(SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)), 4) AS daily_cost
FROM {view_name}
GROUP BY usage_date
ORDER BY usage_date
""".strip(),
        ),
        (
            "cost_by_subscription",
            "Cost by Subscription / Account",
            f"""
WITH totals AS (
    SELECT SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)) AS grand_total
    FROM {view_name}
)
SELECT
    SubscriptionName AS subscription_name,
    SubscriptionId AS subscription_id,
    COUNT(*) AS record_count,
    ROUND(SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)), 4) AS total_cost,
    ROUND(
        100.0 * SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)) / NULLIF((SELECT grand_total FROM totals), 0),
        2
    ) AS share_pct
FROM {view_name}
GROUP BY SubscriptionName, SubscriptionId
ORDER BY total_cost DESC
""".strip(),
        ),
        (
            "cost_by_service_category",
            "Cost by Service Category",
            f"""
WITH totals AS (
    SELECT SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)) AS grand_total
    FROM {view_name}
)
SELECT
    COALESCE(NULLIF(MeterCategory, ''), 'Uncategorized') AS service_category,
    COUNT(*) AS record_count,
    ROUND(SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)), 4) AS total_cost,
    ROUND(
        100.0 * SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)) / NULLIF((SELECT grand_total FROM totals), 0),
        2
    ) AS share_pct
FROM {view_name}
GROUP BY service_category
ORDER BY total_cost DESC
""".strip(),
        ),
        (
            "top_10_resources",
            "Top 10 Expensive Resources",
            f"""
SELECT
    COALESCE(NULLIF(ANY_VALUE(ResourceName), ''), '(unnamed)') AS resource_name,
    ANY_VALUE(ResourceGroup) AS resource_group,
    ANY_VALUE(SubscriptionName) AS subscription_name,
    ANY_VALUE(MeterCategory) AS service_category,
    COUNT(*) AS record_count,
    ROUND(SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)), 4) AS total_cost,
    ResourceId AS resource_id
FROM {view_name}
GROUP BY ResourceId
ORDER BY total_cost DESC
LIMIT 10
""".strip(),
        ),
        (
            "monthly_expenditure",
            "Monthly Expenditure",
            f"""
SELECT
    STRFTIME(TRY_STRPTIME(Date, '%m/%d/%Y')::DATE, '%Y-%m') AS usage_month,
    COUNT(DISTINCT TRY_STRPTIME(Date, '%m/%d/%Y')::DATE) AS active_days,
    COUNT(*) AS record_count,
    ROUND(SUM(TRY_CAST(CostInBillingCurrency AS DOUBLE)), 4) AS monthly_cost
FROM {view_name}
GROUP BY usage_month
ORDER BY usage_month
""".strip(),
        ),
    ]


def run_azure_analytics(
    db: DuckDBManager,
) -> list[QueryResult]:
    """Verify Azure Parquet schema and execute all 6 analytical queries."""
    view_name = db.view_name_for("azure")
    if not db.has_provider("azure"):
        raise DuckDBManagerError(
            f"Azure Parquet file not found at {db.parquet_path_for('azure')}."
        )

    columns = db.get_view_columns(view_name)
    _validate_columns(columns, REQUIRED_AZURE_COLUMNS, view_name)

    results: list[QueryResult] = []
    for key, title, sql in build_azure_queries(view_name):
        start = time.perf_counter()
        cols, rows = db.execute_query(sql)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        results.append(
            QueryResult(
                key=key,
                title=title,
                sql=sql,
                columns=cols,
                rows=rows,
                elapsed_ms=elapsed_ms,
            )
        )
    return results


def _print_result(res: QueryResult, max_rows: int = 20) -> None:
    print(f"\n=== {res.title} ({res.row_count} rows, {res.elapsed_ms:.2f} ms) ===")
    print(" | ".join(res.columns))
    for row in res.rows[:max_rows]:
        print(" | ".join(str(v) for v in row))
    if res.row_count > max_rows:
        print(f"... ({res.row_count - max_rows} more rows)")


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="FinOpsFlow Step 3: Execute DuckDB OLAP queries on billing Parquet files."
    )
    parser.add_argument(
        "--report",
        action="store_true",
        help="Generate/update docs/duckdb_report.md after executing queries.",
    )
    return parser


def main() -> int:
    args = _build_arg_parser().parse_args()
    report_path = settings.base_dir / "docs" / "duckdb_report.md" if args.report else None

    with DuckDBManager() as db:
        views = db.register_parquet_views(("azure", "aws"))
        aws_available = "aws" in views
        print(f"DuckDB database: {db.db_path}")
        print(f"Registered views: {list(views.keys())}")
        if not aws_available:
            print("AWS Parquet not found — skipped (no data fabricated).")

        results = run_azure_analytics(db)
        for res in results:
            _print_result(res)

        if report_path is not None:
            azure_cols = db.get_view_columns(db.view_name_for("azure"))
            write_duckdb_report(
                report_path=report_path,
                db_path=db.db_path,
                azure_parquet_path=views["azure"],
                aws_available=aws_available,
                azure_column_count=len(azure_cols),
                results=results,
            )
            print(f"\nReport written to: {report_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
