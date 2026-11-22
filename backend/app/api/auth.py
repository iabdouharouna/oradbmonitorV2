"""Authentication API endpoints (MVP baseline)."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.core.config import Settings, get_settings
from app.db.duckdb import DatabaseManager, get_database_manager
from app.schemas.auth import AuthMessageResponse, AuthUser, LoginRequest, LoginResponse
from app.services.auth import AuthService, InactiveUserError, InvalidCredentialsError, UserNotFoundError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])


def get_auth_service(
    db_manager: DatabaseManager = Depends(get_database_manager),
    settings: Settings = Depends(get_settings),
) -> AuthService:
    return AuthService(db_manager=db_manager, settings=settings)


def _unauthorized(detail: str = "Could not validate credentials") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


@router.post("/login", response_model=LoginResponse, summary="Authenticate user and issue access token")
async def login(payload: LoginRequest, auth_service: AuthService = Depends(get_auth_service)) -> LoginResponse:
    try:
        access_token, user_summary, expires_in = auth_service.login(payload.username, payload.password)
        return LoginResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=expires_in,
            user=user_summary,
        )
    except InvalidCredentialsError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")
    except InactiveUserError:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive")
    except Exception:
        logger.exception("Login request failed")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Authentication failed")


async def get_current_user(
    authorization: str | None = Header(default=None),
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthUser:
    token = AuthService.extract_bearer_token(authorization)
    if not token:
        raise _unauthorized()
    try:
        user = auth_service.get_user_by_token_subject(token)
        return AuthUser(**user)
    except InvalidCredentialsError:
        raise _unauthorized()
    except InactiveUserError:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive")
    except UserNotFoundError:
        raise _unauthorized()
    except Exception:
        logger.exception("Authenticated user resolution failed")
        raise _unauthorized()


@router.get("/me", response_model=AuthUser, summary="Get current authenticated user")
async def me(current_user: AuthUser = Depends(get_current_user)) -> AuthUser:
    return current_user


@router.post("/logout", response_model=AuthMessageResponse, summary="Logout current session (stateless JWT baseline)")
async def logout(_: AuthUser = Depends(get_current_user)) -> AuthMessageResponse:
    # JWT baseline is stateless; client should discard token. Server-side revocation/blacklist
    # can be added in later phases if required.
    return AuthMessageResponse(message="Logged out")


@router.get("/protected/ping", response_model=AuthMessageResponse, summary="Protected auth baseline check")
async def protected_ping(_: AuthUser = Depends(get_current_user)) -> AuthMessageResponse:
    return AuthMessageResponse(message="Authenticated")
