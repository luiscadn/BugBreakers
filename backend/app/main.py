import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from slowapi.errors import RateLimitExceeded
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import models  # noqa: F401  registra las tablas en Base.metadata
from .config import get_settings
from .db import crear_tablas
from .features.admin.router import router as admin
from .features.auth.router import router as auth
from .features.centros.router import router as centros
from .features.clima.router import router as clima
from .features.evaluacion.router import router as evaluacion
from .features.modelos.router import router as modelos
from .features.municipios.router import router as municipios
from .features.panel.backtest import sincronizar as sincronizar_backtest
from .features.panel.mapa import router as mapa
from .features.panel.router import router as panel
from .features.salud.router import router as salud
from .features.sync.router import router as sync
from .seguridad import limiter

settings = get_settings()
# shortcut: create_all en el arranque en vez de migraciones (Alembic); cambiar si las tablas cambian con datos reales.
crear_tablas()
try:  # cambio de modelo con solo desplegar: carga el backtest del conectado si es de otra versión
    _carga = sincronizar_backtest()
    if _carga:
        logging.getLogger("uvicorn.error").info("backtest del conectado cargado: %s", _carga)
except Exception as e:  # sin base o sin archivos, la API arranca igual y el mapa usa el modelo base
    logging.getLogger("uvicorn.error").warning("no se pudo sincronizar el backtest: %s", e)

app = FastAPI(
    title="Alerta Dengue API",
    version=settings.version,
    description="API de la app ciudadana y del panel de entidades. Contratos en docs/contratos.md.",
)
app.state.limiter = limiter
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_origin_regex=settings.cors_origin_regex,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Authorization", "Content-Type"],
)


# Errores con el formato del contrato 3: {"detalle": "texto"}.
@app.exception_handler(StarletteHTTPException)
def _http(_: Request, e: StarletteHTTPException):
    return JSONResponse({"detalle": e.detail}, status_code=e.status_code, headers=getattr(e, "headers", None))


@app.exception_handler(RequestValidationError)
def _validacion(_: Request, e: RequestValidationError):
    err = e.errors()[0]
    return JSONResponse({"detalle": f"{'.'.join(str(x) for x in err['loc'])}: {err['msg']}"}, status_code=422)


@app.exception_handler(RateLimitExceeded)
def _limite(_: Request, e: RateLimitExceeded):
    return JSONResponse({"detalle": "demasiadas peticiones; intenta en un minuto"}, status_code=429)


for r in (salud, municipios, centros, clima, modelos, evaluacion, sync, auth, admin, mapa, panel):
    app.include_router(r)


@app.get("/", include_in_schema=False)
def raiz() -> RedirectResponse:
    return RedirectResponse("/docs")  # quien abra la URL de la API ve la documentación, no un 404

if settings.modelos_dir.exists():
    app.mount("/static/modelos", StaticFiles(directory=settings.modelos_dir), name="modelos")
