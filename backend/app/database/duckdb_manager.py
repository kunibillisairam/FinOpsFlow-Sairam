"""Local DuckDB OLAP connection and direct-Parquet view manager."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import duckdb

from app.config import settings


class DuckDBManagerError(RuntimeError):
    """Raised when DuckDB connection, view registration, or querying fails."""


def _escape_sql_path(path: Path) -> str:
    """Format a filesystem path safely for DuckDB SQL string literals."""
    return path.resolve().as_posix().replace("'", "''")


class DuckDBManager:
    """Manages a local DuckDB database querying Parquet files directly via views."""

    def __init__(
        self,
        db_path: Path | None = None,
        data_dir: Path | None = None,
    ) -> None:
        self.db_path = db_path or settings.duckdb_path
        self.data_dir = data_dir or settings.data_dir
        self._conn: duckdb.DuckDBPyConnection | None = None
        self.registered_views: dict[str, Path] = {}

    @property
    def is_connected(self) -> bool:
        return self._conn is not None

    def parquet_path_for(self, provider: str) -> Path:
        return self.data_dir / "processed" / provider / "billing.parquet"

    def view_name_for(self, provider: str) -> str:
        return f"{provider.lower()}_billing"

    def connect(self) -> duckdb.DuckDBPyConnection:
        """Open (or reuse) the local DuckDB database connection."""
        if self._conn is not None:
            return self._conn

        try:
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
            self._conn = duckdb.connect(str(self.db_path))
            return self._conn
        except duckdb.Error as exc:
            raise DuckDBManagerError(f"Failed to connect to DuckDB at {self.db_path}: {exc}") from exc

    def close(self) -> None:
        """Close the active DuckDB connection safely."""
        if self._conn is not None:
            try:
                self._conn.close()
            finally:
                self._conn = None
                self.registered_views.clear()

    def __enter__(self) -> DuckDBManager:
        self.connect()
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        self.close()

    def _require_connection(self) -> duckdb.DuckDBPyConnection:
        if self._conn is None:
            raise DuckDBManagerError("DuckDB connection is not open. Call connect() first.")
        return self._conn

    def register_parquet_views(
        self,
        providers: tuple[str, ...] = ("azure", "aws"),
    ) -> dict[str, Path]:
        """Register read-only DuckDB views directly over available Parquet files.

        Uses ``read_parquet(...)`` views so no billing data is duplicated into
        the DuckDB file itself.
        """
        conn = self._require_connection()
        registered: dict[str, Path] = {}

        for provider in providers:
            pq_path = self.parquet_path_for(provider)
            if not pq_path.exists():
                continue
            view_name = self.view_name_for(provider)
            escaped = _escape_sql_path(pq_path)
            try:
                conn.execute(
                    f"CREATE OR REPLACE VIEW {view_name} AS "
                    f"SELECT * FROM read_parquet('{escaped}')"
                )
                registered[provider] = pq_path
            except duckdb.Error as exc:
                raise DuckDBManagerError(
                    f"Failed to register view '{view_name}' for {pq_path}: {exc}"
                ) from exc

        self.registered_views = registered
        return dict(registered)

    def has_provider(self, provider: str) -> bool:
        return provider in self.registered_views

    def get_view_columns(self, view_name: str) -> list[str]:
        """Return actual column names exposed by a DuckDB view."""
        conn = self._require_connection()
        try:
            rows = conn.execute(f"DESCRIBE {view_name}").fetchall()
            return [row[0] for row in rows]
        except duckdb.Error as exc:
            raise DuckDBManagerError(f"Failed to inspect columns for view '{view_name}': {exc}") from exc

    def execute_query(self, sql: str) -> tuple[list[str], list[tuple[Any, ...]]]:
        """Execute a SQL query and return ``(column_names, rows)``."""
        conn = self._require_connection()
        try:
            cursor = conn.execute(sql)
            columns = [desc[0] for desc in cursor.description] if cursor.description else []
            rows = cursor.fetchall()
            return columns, rows
        except duckdb.Error as exc:
            raise DuckDBManagerError(f"DuckDB query failed: {exc}") from exc
