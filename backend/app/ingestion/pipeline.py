"""Orchestration entrypoint for the FinOpsFlow CSV-to-Parquet ingestion engine."""

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
from pathlib import Path

from app.config import settings
from app.ingestion.inspector import (
    DEFAULT_BLOCK_SIZE,
    ProviderInspection,
    inspect_provider_directory,
)
from app.ingestion.parquet_writer import ConversionSummary, convert_csvs_to_parquet
from app.ingestion.report import write_ingestion_report
from app.ingestion.validator import ValidationResult, validate_parquet_file


@dataclass
class ProviderIngestionResult:
    """End-to-end ingestion outcome for one cloud provider."""

    provider: str
    raw_dir: Path
    output_path: Path
    status: str  # "completed" | "skipped_no_files" | "failed"
    inspection: ProviderInspection
    conversion: ConversionSummary | None = None
    validation: ValidationResult | None = None
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def run_provider_ingestion(
    provider: str,
    raw_dir: Path,
    output_path: Path,
    block_size: int = DEFAULT_BLOCK_SIZE,
    compression: str = "snappy",
) -> ProviderIngestionResult:
    """Inspect, convert, and validate all raw CSV files for a single provider."""
    inspection = inspect_provider_directory(provider, raw_dir, block_size=block_size)

    if inspection.total_files == 0:
        return ProviderIngestionResult(
            provider=provider,
            raw_dir=raw_dir,
            output_path=output_path,
            status="skipped_no_files",
            inspection=inspection,
            warnings=[f"No CSV files found in {raw_dir}."],
        )

    csv_files = [fi.path for fi in inspection.files]
    conversion = convert_csvs_to_parquet(
        csv_files=csv_files,
        output_path=output_path,
        block_size=block_size,
        compression=compression,
    )
    validation = validate_parquet_file(
        output_path=output_path,
        expected_row_count=conversion.input_row_count,
        expected_columns=conversion.columns,
    )

    warnings = list(conversion.warnings)
    errors = list(conversion.errors) + list(validation.errors)
    status = "completed" if validation.is_valid and not errors else "failed"

    return ProviderIngestionResult(
        provider=provider,
        raw_dir=raw_dir,
        output_path=output_path,
        status=status,
        inspection=inspection,
        conversion=conversion,
        validation=validation,
        warnings=warnings,
        errors=errors,
    )


def run_ingestion_pipeline(
    providers: list[str] | None = None,
    data_dir: Path | None = None,
    report_path: Path | None = None,
    block_size: int = DEFAULT_BLOCK_SIZE,
    compression: str = "snappy",
) -> list[ProviderIngestionResult]:
    """Run ingestion for the requested providers and optionally write report."""
    selected = providers or ["aws", "azure"]
    base_data = data_dir or settings.data_dir
    results: list[ProviderIngestionResult] = []

    for provider in selected:
        raw_dir = base_data / "raw" / provider
        output_path = base_data / "processed" / provider / "billing.parquet"
        results.append(
            run_provider_ingestion(
                provider=provider,
                raw_dir=raw_dir,
                output_path=output_path,
                block_size=block_size,
                compression=compression,
            )
        )

    if report_path is not None:
        write_ingestion_report(results, report_path)

    return results


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="FinOpsFlow Step 2: Convert raw AWS/Azure billing CSVs to Parquet."
    )
    parser.add_argument(
        "--provider",
        choices=["all", "aws", "azure"],
        default="all",
        help="Cloud provider to ingest (default: all).",
    )
    parser.add_argument(
        "--compression",
        choices=["snappy", "zstd", "gzip", "none"],
        default="snappy",
        help="Parquet compression codec (default: snappy).",
    )
    parser.add_argument(
        "--report",
        action="store_true",
        help="Generate/update docs/ingestion_report.md after running.",
    )
    return parser


def main() -> int:
    args = _build_arg_parser().parse_args()
    providers = ["aws", "azure"] if args.provider == "all" else [args.provider]
    report_path = settings.base_dir / "docs" / "ingestion_report.md" if args.report else None

    results = run_ingestion_pipeline(
        providers=providers,
        compression=args.compression,
        report_path=report_path,
    )

    has_failure = False
    for res in results:
        print(f"[{res.provider.upper()}] status={res.status} files={res.inspection.total_files}")
        if res.validation:
            print(
                f"  output={res.output_path} rows={res.validation.output_row_count:,} "
                f"valid={res.validation.is_valid}"
            )
        for warning in res.warnings:
            print(f"  WARN: {warning}")
        for error in res.errors:
            print(f"  ERROR: {error}")
        if res.status == "failed":
            has_failure = True

    if report_path is not None:
        print(f"Report written to: {report_path}")

    return 1 if has_failure else 0


if __name__ == "__main__":
    raise SystemExit(main())
