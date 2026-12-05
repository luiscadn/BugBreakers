from collections.abc import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import get_settings

_url = get_settings().database_url
engine = create_engine(
    _url,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if _url.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def crear_tablas() -> None:
    """Crea las tablas que falten. En PostgreSQL (Supabase) activa RLS sin políticas en todas:
    la API de datos de Supabase (anon/authenticated) no ve nada, y el backend entra como
    `postgres`, que se salta RLS."""
    from . import models  # noqa: F401  registra las tablas

    Base.metadata.create_all(engine)
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            for tabla in Base.metadata.sorted_tables:
                conn.execute(text(f'ALTER TABLE "{tabla.name}" ENABLE ROW LEVEL SECURITY'))
            # create_all no cambia tablas que ya existen: ajustes de columnas (idempotentes)
            conn.execute(text('ALTER TABLE test_sintomas ALTER COLUMN rango_edad DROP NOT NULL'))


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
