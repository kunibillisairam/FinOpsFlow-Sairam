"""Read-only CSV dataset discovery and inspection utilities."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.csv as pa_csv

DEFAULT_BLOCK_SIZE = 16 * 1024 * 1024  # 16 MiB streaming chunks
DEFAULT_NULL_VALUES = ["", "NA", "N/A", "null", "NULL", "None", "nan", "NaN"]


@dataclass
class FileInspection:
    """Inspection summary for a single raw CSV file."""

    path: Path
    size_bytes: int
    row_count: int = 0
    columns: list[dict[str, Any]] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


@dataclass
class ProviderInspection:
    """Inspection summary for a cloud provider's raw data directory."""

    provider: str
    directory: Path
    files: list[FileInspection] = field(default_factory=list)

    @property
    def total_files(self) -> int:
        return len(self.files)

    @property
    def total_size_bytes(self) -> int:
        return sum(f.size_bytes for f in self.files)

    @property
    def total_rows(self) -> int:
        return sum(f.row_count for f in self.files)


def discover_csv_files(directory: Path) -> list[Path]:
    """Return sorted CSV files found directly inside ``directory``."""
    if not directory.exists():
        return []
    return sorted(
        p for p in directory.iterdir() if p.is_file() and p.suffix.lower() == ".csv"
    )


def _make_reader(
    csv_path: Path,
    block_size: int = DEFAULT_BLOCK_SIZE,
    column_types: dict[str, pa.DataType] | None = None,
) -> pa_csv.CSVStreamingReader:
    """Open a streaming PyArrow CSV reader without mutating the source file."""
    read_options = pa_csv.ReadOptions(block_size=block_size)
    parse_options = pa_csv.ParseOptions()
    convert_options = pa_csv.ConvertOptions(
        null_values=DEFAULT_NULL_VALUES,
        strings_can_be_null=True,
        column_types=column_types or None,
    )
    return pa_csv.open_csv(
        csv_path,
        read_options=read_options,
        parse_options=parse_options,
        convert_options=convert_options,
    )


def inspect_csv_file(
    csv_path: Path,
    block_size: int = DEFAULT_BLOCK_SIZE,
) -> FileInspection:
    """Stream through a CSV file to collect row count, schema, and null counts."""
    info = FileInspection(path=csv_path, size_bytes=csv_path.stat().st_size)

    def _scan(column_types: dict[str, pa.DataType] | None = None) -> None:
        reader = _make_reader(csv_path, block_size=block_size, column_types=column_types)
        null_counts: dict[str, int] = {name: 0 for name in reader.schema.names}
        total_rows = 0

        for batch in reader:
            total_rows += batch.num_rows
            for col_name in reader.schema.names:
                null_counts[col_name] += int(pc.count(batch.column(col_name), mode="only_null").as_py())

        info.row_count = total_rows
        info.columns = [
            {
                "name": field.name,
                "dtype": str(field.type),
                "null_count": null_counts.get(field.name, 0),
            }
            for field in reader.schema
        ]

    try:
        _scan()
    except pa.ArrowInvalid as exc:
        info.errors.append(
            f"Type inference mismatch during streaming scan ({exc}); retried with string fallback."
        )
        try:
            # Determine column names from header only, then scan all columns as strings.
            header_reader = pa_csv.open_csv(
                csv_path,
                read_options=pa_csv.ReadOptions(block_size=min(block_size, 1024 * 1024)),
                convert_options=pa_csv.ConvertOptions(
                    null_values=DEFAULT_NULL_VALUES,
                    strings_can_be_null=True,
                ),
            )
            string_types = {name: pa.string() for name in header_reader.schema.names}
            _scan(column_types=string_types)
        except Exception as fallback_exc:  # pragma: no cover - defensive
            info.errors.append(f"Fallback scan failed: {fallback_exc}")
    except Exception as exc:
        info.errors.append(f"Failed to inspect CSV file: {exc}")

    return info


def inspect_provider_directory(
    provider: str,
    directory: Path,
    block_size: int = DEFAULT_BLOCK_SIZE,
) -> ProviderInspection:
    """Inspect all raw CSV files available for a given cloud provider."""
    inspection = ProviderInspection(provider=provider, directory=directory)
    for csv_path in discover_csv_files(directory):
        inspection.files.append(inspect_csv_file(csv_path, block_size=block_size))
    return inspection
