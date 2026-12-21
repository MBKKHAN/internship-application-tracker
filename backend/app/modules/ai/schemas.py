"""Request and response schemas for the AI assistant."""

from typing import Literal

from pydantic import BaseModel, Field


class AiStatusResponse(BaseModel):
    """Public availability information for the configured AI provider."""

    enabled: bool
    model: str | None
    provider: str


class AiChatMessage(BaseModel):
    """One user or assistant message in a chat conversation."""

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class AiChatRequest(BaseModel):
    """Validated chat conversation and optional portal context."""

    messages: list[AiChatMessage] = Field(min_length=1, max_length=20)
    context: str | None = Field(default=None, max_length=4000)
    attachment_name: str | None = Field(default=None, max_length=255)
    attachment_content: str | None = Field(default=None, max_length=2_500_000)


class AiChatResponse(BaseModel):
    """Assistant reply and model used to generate it."""

    reply: str
    model: str
