"""Reproducible 10M-row synthetic OLAP benchmark for DuckDB (ClickHouse-ready SQL).

Stores synthetic benchmark data strictly under ``data/benchmark/`` — never mixed
into real billing CSVs, FOCUS Parquet, or production DuckDB analytics tables.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import platform
import shutil
import statistics
import time
from typing import Any

import duckdb

from app.config import settings

BENCHMARK_ROWS = 10_000_000
BENCHMARK_DIR = settings.data_dir / "benchmark"
BENCHMARK_PARQUET = BENCHMARK_DIR / "synthetic_focus_10m.parquet"
RESULTS_JSON = BENCHMARK_DIR / "benchmark_results.json"


def _escape(path: Path) -> str:
    return path.resolve().as_posix().replace("'", "''")


def generate_benchmark_parquet(
    output_path: Path = BENCHMARK_PARQUET,
    num_rows: int = BENCHMARK_ROWS,
) -> float:
    """Generate a deterministic 10M-row synthetic FOCUS-style Parquet dataset."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = output_path.with_suffix(".parquet.tmp")
    escaped = _escape(tmp_path)

    start = time.perf_counter()
    con = duckdb.connect(":memory:")
    try:
        con.execute("SET TimeZone = 'UTC';")
        con.execute(
            f"""
            COPY (
                SELECT
                    '2024-' || LPAD(CAST(((i % 12) + 1) AS VARCHAR), 2, '0') AS BillingMonth,
                    CASE WHEN (i % 5) < 3 THEN 'Microsoft' ELSE 'AWS' END AS ProviderName,
                    'acct-' || LPAD(CAST(((i % 20) + 1) AS VARCHAR), 2, '0') AS SubAccountName,
                    CASE (i % 12)
                        WHEN 0 THEN 'Microsoft Fabric'
                        WHEN 1 THEN 'SQL Database'
                        WHEN 2 THEN 'Storage'
                        WHEN 3 THEN 'Azure App Service'
                        WHEN 4 THEN 'Virtual Machines'
                        WHEN 5 THEN 'Amazon EC2'
                        WHEN 6 THEN 'Amazon S3'
                        WHEN 7 THEN 'Amazon RDS'
                        WHEN 8 THEN 'Networking'
                        WHEN 9 THEN 'Defender for Cloud'
                        WHEN 10 THEN 'Functions'
                        ELSE 'Log Analytics'
                    END AS ServiceName,
                    'USD' AS BillingCurrency,
                    CAST(
                        CASE
                            WHEN (i % 4) = 0 THEN -((i % 97) * 0.0125)
                            ELSE ((i % 1000) * 0.015 + 0.01)
                        END
                        AS DECIMAL(18, 6)
                    ) AS BilledCost,
                    CASE
                        WHEN (i % 200) = 0 THEN CAST(NULL AS DECIMAL(18, 6))
                        ELSE CAST(
                            CASE
                                WHEN (i % 4) = 0 THEN -((i % 97) * 0.0125)
                                ELSE ((i % 1000) * 0.015 + 0.01)
                            END
                            AS DECIMAL(18, 6)
                        )
                    END AS EffectiveCost,
                    TRUE AS is_synthetic
                FROM generate_series(1, {num_rows}) AS t(i)
            ) TO '{escaped}' (FORMAT PARQUET, COMPRESSION SNAPPY);
            """
        )
    finally:
        con.close()

    tmp_path.replace(output_path)
    return time.perf_counter() - start


def build_queries(source_expr: str) -> list[tuple[str, str, str]]:
    """Return the 5 benchmark SQL queries using equivalent logic for DuckDB & ClickHouse."""
    return [
        (
            "total_billed_cost",
            "Total BilledCost Aggregation",
            f"""
SELECT
    COUNT(*) AS row_count,
    COUNT(*) FILTER (WHERE BilledCost < 0) AS negative_rows,
    SUM(BilledCost) AS total_billed_cost
FROM {source_expr}
""".strip(),
        ),
        (
            "primary_monthly_effective_cost",
            "Primary Target: SUM(EffectiveCost) GROUP BY BillingMonth",
            f"""
SELECT
    BillingMonth,
    COUNT(*) AS row_count,
    COUNT(*) FILTER (WHERE EffectiveCost IS NULL) AS unresolved_effective_cost_rows,
    SUM(EffectiveCost) AS total_effective_cost_known
FROM {source_expr}
GROUP BY BillingMonth
ORDER BY BillingMonth
""".strip(),
        ),
        (
            "monthly_effective_and_billed",
            "Monthly BilledCost + EffectiveCost Coverage",
            f"""
SELECT
    BillingMonth,
    COUNT(*) AS row_count,
    SUM(BilledCost) AS total_billed_cost,
    SUM(EffectiveCost) AS total_effective_cost_known,
    COUNT(*) FILTER (WHERE EffectiveCost IS NULL) AS null_effective_cost
FROM {source_expr}
GROUP BY BillingMonth
ORDER BY BillingMonth
""".strip(),
        ),
        (
            "service_level_cost",
            "Service-Level Cost Aggregation",
            f"""
SELECT
    ServiceName,
    COUNT(*) AS row_count,
    SUM(BilledCost) AS total_billed_cost,
    SUM(EffectiveCost) AS total_effective_cost_known,
    COUNT(*) FILTER (WHERE EffectiveCost IS NULL) AS null_effective_cost
FROM {source_expr}
GROUP BY ServiceName
ORDER BY total_billed_cost DESC
""".strip(),
        ),
        (
            "account_level_cost",
            "Account-Level Cost Aggregation",
            f"""
SELECT
    SubAccountName,
    COUNT(*) AS row_count,
    SUM(BilledCost) AS total_billed_cost,
    SUM(EffectiveCost) AS total_effective_cost_known,
    COUNT(*) FILTER (WHERE EffectiveCost IS NULL) AS null_effective_cost
FROM {source_expr}
GROUP BY SubAccountName
ORDER BY total_billed_cost DESC
""".strip(),
        ),
    ]


def run_benchmark(
    parquet_path: Path = BENCHMARK_PARQUET,
    warm_runs: int = 5,
) -> dict[str, Any]:
    """Run cold + warm repeated benchmarks on DuckDB directly over Parquet."""
    source_expr = f"read_parquet('{_escape(parquet_path)}')"
    queries = build_queries(source_expr)
    query_metrics: list[dict[str, Any]] = []

    for key, title, sql in queries:
        # Cold run: fresh connection
        cold_con = duckdb.connect(":memory:")
        try:
            t0 = time.perf_counter()
            cold_rows = cold_con.execute(sql).fetchall()
            cold_ms = (time.perf_counter() - t0) * 1000.0
        finally:
            cold_con.close()

        # Warm runs: repeated on a single connection
        warm_con = duckdb.connect(":memory:")
        warm_times_ms: list[float] = []
        try:
            for _ in range(warm_runs):
                t0 = time.perf_counter()
                _ = warm_con.execute(sql).fetchall()
                warm_times_ms.append((time.perf_counter() - t0) * 1000.0)
        finally:
            warm_con.close()

        query_metrics.append(
            {
                "key": key,
                "title": title,
                "row_count_returned": len(cold_rows),
                "cold_ms": round(cold_ms, 2),
                "warm_runs_ms": [round(x, 2) for x in warm_times_ms],
                "warm_median_ms": round(statistics.median(warm_times_ms), 2),
                "warm_min_ms": round(min(warm_times_ms), 2),
                "warm_max_ms": round(max(warm_times_ms), 2),
                "sample_result": [str(c) for c in cold_rows[0]] if cold_rows else [],
            }
        )

    clickhouse_bin = shutil.which("clickhouse") or shutil.which("clickhouse-server")
    disk = shutil.disk_usage("C:\\")
    results: dict[str, Any] = {
        "parquet_path": str(parquet_path),
        "parquet_size_bytes": parquet_path.stat().st_size,
        "num_rows": BENCHMARK_ROWS,
        "duckdb_version": duckdb.__version__,
        "clickhouse_available": bool(clickhouse_bin),
        "platform": platform.platform(),
        "cpu_threads": os.cpu_count(),
        "disk_free_gb": round(disk.free / 1e9, 2),
        "queries": query_metrics,
    }
    RESULTS_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results


def main() -> int:
    if not BENCHMARK_PARQUET.exists():
        print(f"Generating {BENCHMARK_ROWS:,} synthetic benchmark rows -> {BENCHMARK_PARQUET} ...")
        gen_s = generate_benchmark_parquet()
        print(f"Generated in {gen_s:.2f}s ({BENCHMARK_PARQUET.stat().st_size / (1024**2):.2f} MiB)")
    else:
        print(f"Using existing benchmark file: {BENCHMARK_PARQUET}")

    res = run_benchmark()
    print(
        f"DuckDB {res['duckdb_version']} | {res['num_rows']:,} rows | "
        f"{res['parquet_size_bytes'] / (1024**2):.2f} MiB | ClickHouse available={res['clickhouse_available']}"
    )
    for q in res["queries"]:
        print(
            f"  {q['key']}: cold={q['cold_ms']:.2f}ms | warm_median={q['warm_median_ms']:.2f}ms "
            f"(min={q['warm_min_ms']:.2f}, max={q['warm_max_ms']:.2f})"
        )
    print(f"Results written to: {RESULTS_JSON}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
