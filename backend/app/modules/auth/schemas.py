"""Strict request and allowlist response schemas for authentication."""

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field

from backend.app.modules.users.models import UserRole


class RegistrationRole(str, Enum):
    """Roles available through public self-registration."""

    STUDENT = UserRole.STUDENT.value
    EMPLOYER = UserRole.EMPLOYER.value


class RegisterRequest(BaseModel):
    """Input accepted by the registration endpoint."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=200)
    role: RegistrationRole = RegistrationRole.STUDENT


class LoginRequest(BaseModel):
    """Input accepted by the login endpoint."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    """Public user representation; never includes password fields."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime


class TokenResponse(BaseModel):
    """Bearer access-token response."""

    access_token: str
    token_type: str = "bearer"
