"""Application configuration for the FinOpsFlow backend."""

from dataclasses import dataclass, field
import os
from pathlib import Path


def _parse_cors_origins() -> list[str]:
    """Return allowed CORS origins from env or local Vite defaults."""
    raw = os.getenv("CORS_ORIGINS", "")
    if raw.strip():
        return [origin.strip() for origin in raw.split(",") if origin.strip()]
    return [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]


@dataclass(frozen=True)
class Settings:
    """Central settings for the FinOpsFlow FastAPI service."""

    project_name: str = "FinOpsFlow"
    api_version: str = "0.1.0"
    cors_origins: list[str] = field(default_factory=_parse_cors_origins)
    base_dir: Path = Path(__file__).resolve().parents[2]
    data_dir: Path = base_dir / "data"
    raw_aws_dir: Path = data_dir / "raw" / "aws"
    raw_azure_dir: Path = data_dir / "raw" / "azure"
    processed_dir: Path = data_dir / "processed"
    duckdb_path: Path = data_dir / "processed" / "finopsflow.duckdb"


settings = Settings()
