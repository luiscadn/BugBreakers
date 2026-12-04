from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Auditoria, UsuarioEntidad
from ...seguridad import crear_token, limiter, usuario_actual, verificar_clave

router = APIRouter(prefix="/v1/auth", tags=["auth"])


class Login(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(max_length=160)
    clave: str = Field(max_length=128)


@router.post("/login")
@limiter.limit("10/minute")
def login(request: Request, datos: Login, db: Session = Depends(get_db)) -> dict:
    """Devuelve un JWT para el panel. Va en `Authorization: Bearer <token>`."""
    u = db.scalar(select(UsuarioEntidad).where(UsuarioEntidad.email == datos.email.strip().lower()))
    if u is None or not u.activo or not verificar_clave(datos.clave, u.clave_hash):
        raise HTTPException(401, "correo o clave incorrectos")
    token, expira = crear_token(u.id, u.rol, u.municipios)
    db.add(Auditoria(usuario_id=u.id, accion="login"))
    db.commit()
    return {"token": token, "rol": u.rol, "municipios": u.municipios, "expira_en": expira.isoformat()}


@router.get("/yo")
def yo(u: dict = Depends(usuario_actual)) -> dict:
    """Datos del token actual; sirve al panel para comprobar la sesión."""
    return {"usuario_id": int(u["sub"]), "rol": u["rol"], "municipios": u["municipios"]}
