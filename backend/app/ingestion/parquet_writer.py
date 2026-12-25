"""Streaming CSV-to-Parquet converter built on PyArrow."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import pyarrow as pa
import pyarrow.csv as pa_csv
import pyarrow.parquet as pq

from app.ingestion.inspector import DEFAULT_BLOCK_SIZE, DEFAULT_NULL_VALUES


@dataclass
class ConversionSummary:
    """Metadata emitted after converting one or more CSV files to Parquet."""

    input_files: list[Path]
    output_path: Path
    input_row_count: int = 0
    columns: list[dict[str, str]] = field(default_factory=list)
    used_string_fallback: bool = False
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def _open_csv_stream(
    csv_path: Path,
    block_size: int,
    column_types: dict[str, pa.DataType] | None = None,
) -> pa_csv.CSVStreamingReader:
    return pa_csv.open_csv(
        csv_path,
        read_options=pa_csv.ReadOptions(block_size=block_size),
        parse_options=pa_csv.ParseOptions(),
        convert_options=pa_csv.ConvertOptions(
            null_values=DEFAULT_NULL_VALUES,
            strings_can_be_null=True,
            column_types=column_types or None,
        ),
    )


def _peek_schema(csv_path: Path, block_size: int) -> pa.Schema:
    reader = _open_csv_stream(csv_path, block_size=block_size)
    return reader.schema


def _align_batch_to_schema(batch: pa.RecordBatch, target_schema: pa.Schema) -> pa.RecordBatch:
    """Align a record batch to ``target_schema`` by casting and filling missing cols."""
    arrays: list[pa.Array] = []
    for target_field in target_schema:
        idx = batch.schema.get_field_index(target_field.name)
        if idx == -1:
            arrays.append(pa.nulls(batch.num_rows, type=target_field.type))
        else:
            col = batch.column(idx)
            if col.type != target_field.type:
                col = col.cast(target_field.type, safe=False)
            arrays.append(col)
    return pa.RecordBatch.from_arrays(arrays, schema=target_schema)


def _write_stream(
    csv_files: list[Path],
    output_path: Path,
    target_schema: pa.Schema,
    block_size: int,
    compression: str,
    column_types_map: dict[str, pa.DataType] | None = None,
) -> int:
    """Stream all CSV files sequentially into a single Parquet file."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = output_path.with_suffix(".parquet.tmp")
    total_rows = 0

    writer = pq.ParquetWriter(tmp_path, target_schema, compression=compression)
    try:
        for csv_path in csv_files:
            file_col_types = None
            if column_types_map is not None:
                header_schema = _peek_schema(csv_path, block_size=min(block_size, 1024 * 1024))
                file_col_types = {
                    name: column_types_map[name]
                    for name in header_schema.names
                    if name in column_types_map
                }

            reader = _open_csv_stream(
                csv_path,
                block_size=block_size,
                column_types=file_col_types,
            )
            for batch in reader:
                aligned = _align_batch_to_schema(batch, target_schema)
                writer.write_batch(aligned)
                total_rows += aligned.num_rows
    except Exception:
        writer.close()
        if tmp_path.exists():
            tmp_path.unlink()
        raise
    else:
        writer.close()
        tmp_path.replace(output_path)

    return total_rows


def convert_csvs_to_parquet(
    csv_files: list[Path],
    output_path: Path,
    block_size: int = DEFAULT_BLOCK_SIZE,
    compression: str = "snappy",
) -> ConversionSummary:
    """Convert raw CSV file(s) to a single Parquet file in streaming chunks.

    Preserves all original column names and values without any hardcoded schema
    assumptions. If PyArrow detects conflicting inferred types across blocks or
    files, the converter retries using ``pa.string()`` for safe lossless storage
    and records a warning in the returned summary.
    """
    summary = ConversionSummary(input_files=list(csv_files), output_path=output_path)
    if not csv_files:
        summary.errors.append("No CSV files provided for conversion.")
        return summary

    schemas: list[pa.Schema] = []
    try:
        for csv_path in csv_files:
            schemas.append(_peek_schema(csv_path, block_size=block_size))
        unified_schema = pa.unify_schemas(schemas, promote_options="permissive")
    except Exception as exc:
        summary.warnings.append(
            f"Could not unify inferred schemas ({exc}); using string schema for all columns."
        )
        all_names: list[str] = []
        seen: set[str] = set()
        for csv_path in csv_files:
            header_schema = _peek_schema(csv_path, block_size=min(block_size, 1024 * 1024))
            for name in header_schema.names:
                if name not in seen:
                    seen.add(name)
                    all_names.append(name)
        unified_schema = pa.schema([(name, pa.string()) for name in all_names])
        string_map = {name: pa.string() for name in all_names}
        summary.used_string_fallback = True
        summary.input_row_count = _write_stream(
            csv_files,
            output_path,
            unified_schema,
            block_size=block_size,
            compression=compression,
            column_types_map=string_map,
        )
        summary.columns = [
            {"name": f.name, "dtype": str(f.type)} for f in unified_schema
        ]
        return summary

    try:
        summary.input_row_count = _write_stream(
            csv_files,
            output_path,
            unified_schema,
            block_size=block_size,
            compression=compression,
        )
        summary.columns = [
            {"name": f.name, "dtype": str(f.type)} for f in unified_schema
        ]
    except pa.ArrowInvalid as exc:
        summary.warnings.append(
            f"Streaming type conversion mismatch ({exc}); retried with string fallback."
        )
        string_map = {name: pa.string() for name in unified_schema.names}
        fallback_schema = pa.schema([(name, pa.string()) for name in unified_schema.names])
        summary.used_string_fallback = True
        summary.input_row_count = _write_stream(
            csv_files,
            output_path,
            fallback_schema,
            block_size=block_size,
            compression=compression,
            column_types_map=string_map,
        )
        summary.columns = [
            {"name": f.name, "dtype": str(f.type)} for f in fallback_schema
        ]

    return summary
