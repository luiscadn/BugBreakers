from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuración por variables de entorno (en Render) o backend/.env (local). Ver .env.example."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Local: SQLite en archivo. Producción: postgresql+psycopg://... de Supabase o Neon.
    database_url: str = "sqlite:///./alerta_dengue.db"
    jwt_secret: str = "cambiar-en-produccion"
    # Dominios de la app y del panel, separados por coma.
    cors_origins: str = "http://localhost:5173,http://localhost:5174"
    version: str = "0.1.0"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
