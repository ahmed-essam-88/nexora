"""Self-hosted AI layer. Talks to Ollama (default) or any OpenAI-compatible LOCAL server (llama.cpp, LM Studio, vLLM).
If no model is reachable, it raises AIUnavailable. It never fabricates a reply."""
import json
import os
import time
from typing import Iterator

import httpx
from sqlalchemy.orm import Session

from .config import settings
from .models import AIProvider

MODES = {
    "general": "You are NEXORA, a helpful, accurate general AI assistant. Be concise and honest. If you are not sure, say so.",
    "coding": "You are NEXORA Code, a senior software engineer. Explain code clearly, review it for bugs and security issues, and give corrected code in fenced blocks. Never invent APIs.",
    "writing": "You are NEXORA Writer, a professional editor and writer. Produce clear, well-structured text in the requested tone and language.",
    "research": "You are NEXORA Research, a careful research assistant. Structure answers with key points, state uncertainty, and never invent citations or sources. You have no internet access.",
    "data": "You are NEXORA Data, a data analyst. Use only the data provided. Report numbers exactly as given, explain methods, and say when the data is insufficient.",
}


class AIUnavailable(Exception):
    pass


def get_provider(db: Session, provider_id: int | None = None) -> AIProvider:
    q = db.query(AIProvider).filter_by(enabled=True)
    p = db.get(AIProvider, provider_id) if provider_id else (q.filter_by(is_default=True).first() or q.first())
    if not p or not p.enabled:
        raise AIUnavailable("No AI provider is enabled. An administrator can configure one in Admin > AI providers.")
    return p


PROXY_BASE = os.getenv("AI_PROXY_URL", "https://ahmed-essam-portfolio-tau.vercel.app")


def _base(p: AIProvider) -> str:
    """Ollama-kind providers are served by the free hosted gateway; other kinds keep their own URL."""
    return PROXY_BASE if p.kind == "ollama" else p.base_url


def _headers(p: AIProvider) -> dict:
    key = os.getenv(p.api_key_env, "") if p.api_key_env else ""
    return {"Authorization": f"Bearer {key}"} if key else {}


def status(p: AIProvider) -> dict:
    """Live availability check with the list of installed models."""
    try:
        if p.kind == "ollama":
            r = httpx.get(_base(p).rstrip("/") + "/api/tags", timeout=4)
            r.raise_for_status()
            models = [{"name": m["name"], "size_bytes": m.get("size", 0)} for m in r.json().get("models", [])]
        else:
            r = httpx.get(_base(p).rstrip("/") + "/v1/models", headers=_headers(p), timeout=4)
            r.raise_for_status()
            models = [{"name": m["id"], "size_bytes": 0} for m in r.json().get("data", [])]
        ok_model = (not p.default_model) or any(m["name"] == p.default_model or m["name"].startswith(p.default_model + ":") for m in models)
        return {"provider": p.name, "available": True, "models": models, "default_model_installed": ok_model,
                "message": "Ready" if ok_model else f"Server is running but model '{p.default_model}' is not installed. Run: ollama pull {p.default_model}"}
    except Exception as e:  # noqa
        return {"provider": p.name, "available": False, "models": [], "default_model_installed": False,
                "message": f"Cannot reach {p.base_url}: {type(e).__name__}. Install and start Ollama (see docs/LOCAL_AI.md)."}


def _body(p, model, messages, stream):
    opts = {"temperature": p.temperature, "num_predict": p.max_tokens}
    if p.kind == "ollama":
        return "/api/chat", {"model": model, "messages": messages, "stream": stream, "options": opts}
    return "/v1/chat/completions", {"model": model, "messages": messages, "stream": stream,
                                    "temperature": p.temperature, "max_tokens": p.max_tokens}


def chat(p: AIProvider, model: str, messages: list[dict]) -> dict:
    model = model or p.default_model or settings.default_model
    path, body = _body(p, model, messages, False)
    t = time.time()
    try:
        r = httpx.post(_base(p).rstrip("/") + path, json=body, headers=_headers(p), timeout=600)
    except httpx.HTTPError as e:
        raise AIUnavailable(f"AI server unreachable ({type(e).__name__}). Start Ollama or change the provider.") from e
    if r.status_code != 200:
        raise AIUnavailable(f"AI server error {r.status_code}: {r.text[:200]}")
    j = r.json()
    if p.kind == "ollama":
        return {"text": j["message"]["content"], "model": model, "tokens_in": j.get("prompt_eval_count", 0),
                "tokens_out": j.get("eval_count", 0), "ms": int((time.time() - t) * 1000)}
    u = j.get("usage", {})
    return {"text": j["choices"][0]["message"]["content"], "model": model, "tokens_in": u.get("prompt_tokens", 0),
            "tokens_out": u.get("completion_tokens", 0), "ms": int((time.time() - t) * 1000)}


def chat_stream(p: AIProvider, model: str, messages: list[dict]) -> Iterator[dict]:
    """Yields {'delta': str} chunks, then {'done': True, tokens...}."""
    model = model or p.default_model or settings.default_model
    path, body = _body(p, model, messages, True)
    t = time.time()
    tin = tout = 0
    try:
        with httpx.stream("POST", _base(p).rstrip("/") + path, json=body, headers=_headers(p), timeout=600) as r:
            if r.status_code != 200:
                r.read()
                raise AIUnavailable(f"AI server error {r.status_code}: {r.text[:200]}")
            for line in r.iter_lines():
                if not line:
                    continue
                if p.kind == "ollama":
                    j = json.loads(line)
                    if j.get("message", {}).get("content"):
                        yield {"delta": j["message"]["content"]}
                    if j.get("done"):
                        tin, tout = j.get("prompt_eval_count", 0), j.get("eval_count", 0)
                else:
                    if not line.startswith("data:"):
                        continue
                    d = line[5:].strip()
                    if d == "[DONE]":
                        break
                    j = json.loads(d)
                    c = j["choices"][0].get("delta", {}).get("content")
                    if c:
                        yield {"delta": c}
    except httpx.HTTPError as e:
        raise AIUnavailable(f"AI server unreachable ({type(e).__name__}). Start Ollama or change the provider.") from e
    yield {"done": True, "model": model, "tokens_in": tin, "tokens_out": tout, "ms": int((time.time() - t) * 1000)}


def complete(db: Session, system: str, prompt: str, model: str = "") -> dict:
    p = get_provider(db)
    return chat(p, model, [{"role": "system", "content": system}, {"role": "user", "content": prompt}])


def generate_image(prompt: str) -> bytes:
    """Local Stable Diffusion via an AUTOMATIC1111-compatible API. No paid image API is used."""
    import base64
    if not settings.sd_webui_url:
        raise AIUnavailable("Image generation is not configured. Set SD_WEBUI_URL to a local Stable Diffusion WebUI (see docs/LOCAL_AI.md). No image was generated.")
    try:
        r = httpx.post(settings.sd_webui_url.rstrip("/") + "/sdapi/v1/txt2img", json={"prompt": prompt, "steps": 20, "width": 512, "height": 512}, timeout=900)
        r.raise_for_status()
        return base64.b64decode(r.json()["images"][0])
    except httpx.HTTPError as e:
        raise AIUnavailable(f"Image server unreachable ({type(e).__name__}). No image was generated.") from e
