"""Claves (bcrypt), tokens JWT y límite de peticiones compartidos por los routers."""

from __future__ import annotations

import datetime as dt

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from slowapi import Limiter
from slowapi.util import get_remote_address

from .config import get_settings

limiter = Limiter(key_func=get_remote_address)
_bearer = HTTPBearer(auto_error=False)


def hash_clave(clave: str) -> str:
    return bcrypt.hashpw(clave.encode(), bcrypt.gensalt()).decode()


def verificar_clave(clave: str, hashed: str) -> bool:
    return bcrypt.checkpw(clave.encode(), hashed.encode())


def crear_token(usuario_id: int, rol: str, municipios: list[str]) -> tuple[str, dt.datetime]:
    s = get_settings()
    expira = dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=s.jwt_horas)
    token = jwt.encode({"sub": str(usuario_id), "rol": rol, "municipios": municipios, "exp": expira},
                       s.jwt_secret, algorithm="HS256")
    return token, expira


def usuario_actual(cred: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict:
    """Payload del JWT de `Authorization: Bearer`. 401 si falta, venció o es inválido."""
    if cred is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "falta el token")
    try:
        return jwt.decode(cred.credentials, get_settings().jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "token inválido o vencido")


def usuario_opcional(cred: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict | None:
    """Para endpoints públicos que muestran más o menos según quién pregunta: `None` sin token.
    Un token inválido o vencido da 401, para que el panel note que la sesión venció."""
    return usuario_actual(cred) if cred is not None else None


def requiere_rol(*roles: str):
    """Dependencia para el panel: `Depends(requiere_rol("admin"))`."""
    def _dep(u: dict = Depends(usuario_actual)) -> dict:
        if u["rol"] not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "rol sin permiso")
        return u
    return _dep
