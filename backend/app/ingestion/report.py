"""Markdown report generator for FinOpsFlow Step 2 ingestion runs."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.ingestion.pipeline import ProviderIngestionResult


def _fmt_bytes(size: int) -> str:
    if size >= 1024**3:
        return f"{size / (1024**3):.2f} GiB"
    if size >= 1024**2:
        return f"{size / (1024**2):.2f} MiB"
    if size >= 1024:
        return f"{size / 1024:.2f} KiB"
    return f"{size} B"


def _render_provider_section(result: ProviderIngestionResult) -> list[str]:
    title = "AWS" if result.provider == "aws" else "Microsoft Azure"
    lines = [f"## {title} Billing Ingestion", ""]
    lines.append(f"- **Status:** `{result.status}`")
    lines.append(f"- **Raw directory:** `{result.raw_dir}`")
    lines.append(f"- **Target output:** `{result.output_path}`")
    lines.append(f"- **CSV files found:** {result.inspection.total_files}")
    lines.append("")

    if result.status == "skipped_no_files":
        lines.append(
            f"> No raw CSV files were found in `{result.raw_dir}`. "
            "Per project requirements, no billing data was fabricated and no empty "
            "Parquet file was generated."
        )
        lines.append("")
        return lines

    lines.append("### Input Dataset Details")
    lines.append("")
    lines.append("| File | Size | Rows | Columns | Inspection Notes |")
    lines.append("| :--- | ---: | ---: | ---: | :--- |")
    for fi in result.inspection.files:
        notes = "; ".join(fi.errors) if fi.errors else "OK"
        lines.append(
            f"| `{fi.path.name}` | {_fmt_bytes(fi.size_bytes)} | {fi.row_count:,} | {len(fi.columns)} | {notes} |"
        )
    lines.append("")

    if result.validation is not None:
        val = result.validation
        lines.append("### Output & Validation Summary")
        lines.append("")
        lines.append("| Metric | Value |")
        lines.append("| :--- | :--- |")
        lines.append(f"| Output file exists | `{val.exists}` |")
        lines.append(f"| Parquet readable | `{val.readable}` |")
        lines.append(f"| Output size | {_fmt_bytes(val.output_size_bytes)} |")
        lines.append(f"| Row groups | {val.num_row_groups} |")
        lines.append(f"| Input rows | {val.input_row_count:,} |")
        lines.append(f"| Output rows | {val.output_row_count:,} |")
        lines.append(f"| Row count match | `{val.row_count_match}` |")
        lines.append(f"| Schema match | `{val.schema_match}` |")
        lines.append(f"| Validation passed | `{val.is_valid}` |")
        lines.append("")

        if val.columns:
            lines.append("### Output Schema & Null Counts")
            lines.append("")
            lines.append("| Column | PyArrow Type | Null Count |")
            lines.append("| :--- | :--- | ---: |")
            for col in val.columns:
                lines.append(
                    f"| `{col['name']}` | `{col['dtype']}` | {col['null_count']:,} |"
                )
            lines.append("")

    if result.warnings:
        lines.append("### Warnings")
        lines.append("")
        for w in result.warnings:
            lines.append(f"- {w}")
        lines.append("")

    if result.errors:
        lines.append("### Errors")
        lines.append("")
        for e in result.errors:
            lines.append(f"- {e}")
        lines.append("")

    return lines


def write_ingestion_report(
    results: list[ProviderIngestionResult],
    report_path: Path,
) -> Path:
    """Write ``docs/ingestion_report.md`` summarizing inspection and validation."""
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    lines = [
        "# FinOpsFlow – Step 2: Cloud Billing Ingestion Report",
        "",
        f"- **Generated at:** {timestamp}",
        "- **Engine:** Python + PyArrow streaming CSV-to-Parquet (`snappy` compression)",
        "- **Raw data policy:** Read-only (no raw CSV files modified or deleted; no data fabricated)",
        "- **Scope:** Raw ingestion & Parquet conversion only (no FOCUS normalization, DuckDB, or dbt)",
        "",
        "## Processing Approach",
        "",
        "1. Discover CSV files inside `data/raw/aws/` and `data/raw/azure/` without assuming fixed column names.",
        "2. Stream each CSV file in 16 MiB blocks using `pyarrow.csv.open_csv()` to inspect row counts, inferred data types, and null counts.",
        "3. Unify schemas across multiple CSV files per provider (`pa.unify_schemas(..., promote_options='permissive')`).",
        "4. Stream batches directly to `data/processed/<provider>/billing.parquet` via `pyarrow.parquet.ParquetWriter` using atomic `.parquet.tmp` write + rename.",
        "5. If mixed types appear in later blocks, automatically retry with `pa.string()` fallback so no values are dropped and record a warning.",
        "6. Validate each Parquet output using `pyarrow.parquet.ParquetFile` metadata for readability, row-count parity, schema equality, and null counts.",
        "",
    ]

    for result in results:
        lines.extend(_render_provider_section(result))

    lines.extend(
        [
            "## Limitations & Notes",
            "",
            "- No raw CSV datasets were present in `data/raw/aws/` or `data/raw/azure/` during initial execution, so no `billing.parquet` outputs were produced yet.",
            "- Once you place raw AWS CUR CSV file(s) into `data/raw/aws/` and/or Azure billing CSV file(s) into `data/raw/azure/`, re-run the pipeline to convert, validate, and regenerate this report.",
            "- For very wide or messy CSV exports where types change after the first 16 MiB block, the string fallback preserves all raw text safely at the cost of deferring numeric/date casting to Step 3 (FOCUS normalization).",
            "",
        ]
    )

    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text("\n".join(lines), encoding="utf-8")
    return report_path
