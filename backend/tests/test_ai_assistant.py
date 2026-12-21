"""Focused tests for the authenticated AI assistant API."""

import base64
import zlib

import httpx
from fastapi.testclient import TestClient

from backend.app.core.config import Settings
from backend.app.modules.ai import router as ai_router


def _authenticated_headers(client: TestClient) -> dict[str, str]:
    registration = client.post(
        "/api/v1/auth/register",
        json={
            "email": "ai-student@example.com",
            "password": "secure-password",
            "full_name": "AI Student",
        },
    )
    assert registration.status_code == 201

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "ai-student@example.com", "password": "secure-password"},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_ai_endpoints_require_authentication(client: TestClient) -> None:
    assert client.get("/api/v1/ai/status").status_code == 401
    response = client.post(
        "/api/v1/ai/chat",
        json={"messages": [{"role": "user", "content": "Help me prepare."}]},
    )
    assert response.status_code == 401


def test_ai_status_and_chat_degrade_when_unconfigured(
    client: TestClient,
    monkeypatch,
) -> None:
    monkeypatch.setattr(
        ai_router,
        "get_settings",
        lambda: Settings(ai_api_key="", ai_base_url="", ai_model=""),
    )
    headers = _authenticated_headers(client)

    status_response = client.get("/api/v1/ai/status", headers=headers)
    assert status_response.status_code == 200
    assert status_response.json()["enabled"] is False
    assert status_response.json()["model"] is None

    chat_response = client.post(
        "/api/v1/ai/chat",
        headers=headers,
        json={"messages": [{"role": "user", "content": "Help me prepare."}]},
    )
    assert chat_response.status_code == 503
    assert chat_response.json()["detail"] == "AI assistant is not configured."


def test_ai_chat_returns_provider_reply(
    client: TestClient,
    monkeypatch,
) -> None:
    monkeypatch.setattr(
        ai_router,
        "get_settings",
        lambda: Settings(
            ai_api_key="test-api-key",
            ai_base_url="https://provider.example/v1",
            ai_model="test-model",
        ),
    )
    headers = _authenticated_headers(client)
    provider_request: dict[str, object] = {}

    async def fake_post(
        _self: httpx.AsyncClient,
        url: str,
        *,
        headers: dict[str, str],
        json: dict[str, object],
    ) -> httpx.Response:
        provider_request.update({"url": url, "headers": headers, "json": json})
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": "Start with a concise summary."}}]},
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    response = client.post(
        "/api/v1/ai/chat",
        headers=headers,
        json={
            "messages": [{"role": "user", "content": "How can I improve my CV?"}],
            "context": "I am applying for software internships.",
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "reply": "Start with a concise summary.",
        "model": "test-model",
    }
    assert provider_request["url"] == "https://provider.example/v1/chat/completions"
    forwarded = provider_request["json"]
    assert isinstance(forwarded, dict)
    assert forwarded["model"] == "test-model"
    forwarded_messages = forwarded["messages"]
    assert isinstance(forwarded_messages, list)
    assert forwarded_messages[0]["role"] == "system"
    assert "STUDENT" in forwarded_messages[0]["content"]
    assert "software internships" in forwarded_messages[0]["content"]


def test_ai_chat_includes_workspace_context_and_extracted_pdf(
    client: TestClient,
    monkeypatch,
) -> None:
    monkeypatch.setattr(
        ai_router,
        "get_settings",
        lambda: Settings(
            ai_api_key="test-api-key",
            ai_base_url="https://provider.example/v1",
            ai_model="",
        ),
    )
    headers = _authenticated_headers(client)
    provider_request: dict[str, object] = {}

    async def fake_post(
        _self: httpx.AsyncClient,
        _url: str,
        *,
        headers: dict[str, str],
        json: dict[str, object],
    ) -> httpx.Response:
        provider_request.update({"headers": headers, "json": json})
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": "Your resume highlights experience."}}]},
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    pdf_stream = zlib.compress(b"BT (Extracted CV experience) Tj ET")
    pdf = (
        b"%PDF-1.4\n1 0 obj\n<< /Length "
        + str(len(pdf_stream)).encode("ascii")
        + b" /Filter /FlateDecode >>\nstream\n"
        + pdf_stream
        + b"\nendstream\nendobj\n%%EOF"
    )
    attachment = (
        "data:application/pdf;base64,"
        f"{base64.b64encode(pdf).decode('ascii')}"
    )
    response = client.post(
        "/api/v1/ai/chat",
        headers=headers,
        json={
            "messages": [{"role": "user", "content": "Review my attached resume."}],
            "context": '{"student_profile":{"skills":["Python"]}}',
            "attachment_name": "Profile.pdf",
            "attachment_content": attachment,
        },
    )

    assert response.status_code == 200
    forwarded = provider_request["json"]
    assert isinstance(forwarded, dict)
    assert forwarded["model"] == "gemini-3.5-flash-lite"
    forwarded_messages = forwarded["messages"]
    assert isinstance(forwarded_messages, list)
    system_prompt = forwarded_messages[0]["content"]
    assert "student_profile" in system_prompt
    assert "Profile.pdf" in system_prompt
    assert "Extracted CV experience" in system_prompt
