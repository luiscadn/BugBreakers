from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuración por variables de entorno (en Render) o backend/.env (local). Ver .env.example."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Local: SQLite en archivo. Producción: postgresql+psycopg://... de Supabase o Neon.
    database_url: str = "sqlite:///./alerta_dengue.db"
    jwt_secret: str = "solo-local-cambiar-en-produccion-con-32-o-mas-caracteres"
    # Dominios de la app y del panel, separados por coma.
    cors_origins: str = "http://localhost:5173,http://localhost:5174"
    # La app y el panel desplegados en Render, sin depender de CORS_ORIGINS. El token va en Authorization, no en cookies.
    cors_origin_regex: str = r"https://alerta-dengue-[a-z0-9-]+\.onrender\.com"
    version: str = "0.1.0"
    jwt_horas: int = 12
    # ONNX + JSON de Carol (ml/export). Sin archivos, la API usa un modelo falso que da 0,5.
    modelos_dir: Path = Path(__file__).resolve().parents[2] / "ml" / "export"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
