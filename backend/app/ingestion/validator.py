"""Post-conversion Parquet validation checks."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pyarrow.parquet as pq


@dataclass
class ValidationResult:
    """Validation report produced after reading back a generated Parquet file."""

    output_path: Path
    exists: bool = False
    readable: bool = False
    output_size_bytes: int = 0
    input_row_count: int = 0
    output_row_count: int = 0
    row_count_match: bool = False
    schema_match: bool = False
    num_row_groups: int = 0
    columns: list[dict[str, Any]] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    @property
    def is_valid(self) -> bool:
        return (
            self.exists
            and self.readable
            and self.row_count_match
            and self.schema_match
            and not self.errors
        )


def validate_parquet_file(
    output_path: Path,
    expected_row_count: int,
    expected_columns: list[dict[str, str]],
) -> ValidationResult:
    """Verify readability, row count parity, column schema, and null statistics."""
    result = ValidationResult(
        output_path=output_path,
        input_row_count=expected_row_count,
    )

    if not output_path.exists():
        result.errors.append(f"Parquet output not found: {output_path}")
        return result

    result.exists = True
    result.output_size_bytes = output_path.stat().st_size

    try:
        parquet_file = pq.ParquetFile(output_path)
        arrow_schema = parquet_file.schema_arrow
        metadata = parquet_file.metadata

        result.readable = True
        result.output_row_count = metadata.num_rows
        result.num_row_groups = metadata.num_row_groups
        result.row_count_match = result.output_row_count == expected_row_count

        actual_cols = [{"name": f.name, "dtype": str(f.type)} for f in arrow_schema]
        result.schema_match = actual_cols == expected_columns

        # Collect null counts from Parquet metadata without loading all rows into RAM.
        null_counts: dict[str, int] = {f.name: 0 for f in arrow_schema}
        for rg_idx in range(metadata.num_row_groups):
            rg = metadata.row_group(rg_idx)
            for col_idx in range(rg.num_columns):
                col_meta = rg.column(col_idx)
                stats = col_meta.statistics
                if stats is not None and stats.has_null_count:
                    name = arrow_schema.field(col_idx).name
                    null_counts[name] += stats.null_count

        result.columns = [
            {
                "name": f.name,
                "dtype": str(f.type),
                "null_count": null_counts.get(f.name, 0),
            }
            for f in arrow_schema
        ]

        # Smoke-read the first row group slice to confirm data pages decode cleanly.
        if metadata.num_row_groups > 0:
            _ = parquet_file.read_row_group(0)

        if not result.row_count_match:
            result.errors.append(
                f"Row count mismatch: input={expected_row_count}, output={result.output_row_count}"
            )
        if not result.schema_match:
            result.errors.append("Output Parquet schema does not match expected columns/dtypes.")
    except Exception as exc:
        result.readable = False
        result.errors.append(f"Failed to read/validate Parquet file: {exc}")

    return result
