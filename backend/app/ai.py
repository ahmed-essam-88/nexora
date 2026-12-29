"""AI layer.

Order of preference:
1. the provider configured in Admin > AI providers (a local Ollama or any OpenAI-compatible server);
2. any free hosted provider whose key is in the environment (GEMINI_API_KEY, GROQ_API_KEY);
3. the free hosted AI gateway that Ahmed's other sites use (Ollama-compatible, no key).
A local Ollama is used whenever one is reachable, so self-hosting keeps working; on the deployed
site, where nothing local can run, the hosted providers answer instead.
If no model answers, it raises AIUnavailable. It never fabricates a reply."""
import json
import os
import time
from typing import Iterator
from urllib.parse import urlparse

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


# Free hosted AI gateway (Ollama-compatible, no API key, free tier). Same one Ahmed's other sites use.
GATEWAY_URL = (os.getenv("AI_PROXY_URL") or "https://ahmed-essam-portfolio-tau.vercel.app").rstrip("/")
# A local model server can only exist where the app runs on your own machine.
_ON_SERVERLESS = bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME") or os.getenv("NETLIFY"))
_LOCAL_HOSTS = {"", "localhost", "127.0.0.1", "0.0.0.0", "::1", "host.docker.internal"}
_RETRY_STATUS = {402, 408, 409, 425, 429, 500, 502, 503, 504}
_BUSY = "The free assistant is busy right now (free-tier limit reached). Please try again in about a minute."


def _host(url: str) -> str:
    try:
        return (urlparse(url).hostname or "").lower()
    except ValueError:
        return ""


def _effective(p: AIProvider) -> tuple[str, str]:
    """(base_url, kind) of the configured provider.

    A provider pointed at localhost only works where the app runs on your own machine; on the
    deployed site it is served by the free hosted gateway instead, which speaks the Ollama API."""
    url = (p.base_url or "").strip().rstrip("/")
    if url and not (_ON_SERVERLESS and _host(url) in _LOCAL_HOSTS):
        return url, p.kind
    return GATEWAY_URL, "ollama"


def _base(p: AIProvider) -> str:
    return _effective(p)[0]


def get_provider(db: Session, provider_id: int | None = None) -> AIProvider:
    q = db.query(AIProvider).filter_by(enabled=True)
    p = db.get(AIProvider, provider_id) if provider_id else (q.filter_by(is_default=True).first() or q.first())
    if not p or not p.enabled:
        raise AIUnavailable("No AI provider is enabled. An administrator can configure one in Admin > AI providers.")
    return p


def _headers(p: AIProvider, base: str) -> dict:
    if base == GATEWAY_URL:  # the free gateway needs no key
        return {}
    key = os.getenv(p.api_key_env, "") if p.api_key_env else ""
    return {"Authorization": f"Bearer {key}"} if key else {}


GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-3.5-flash"]


def _free_providers() -> list[dict]:
    """Free hosted providers enabled by an API key in the environment. No paid service is used."""
    out = []
    if os.getenv("GEMINI_API_KEY"):
        wanted = [os.getenv("GEMINI_MODEL", "")] + GEMINI_MODELS
        seen = []
        for m in wanted:
            if not m or m in seen:
                continue
            seen.append(m)
            out.append({"base": "https://generativelanguage.googleapis.com/v1beta/openai", "kind": "openai_compatible",
                        "model": m, "headers": {"Authorization": f"Bearer {os.getenv('GEMINI_API_KEY')}"},
                        "label": f"gemini:{m}"})
    if os.getenv("GROQ_API_KEY"):
        out.append({"base": "https://api.groq.com/openai/v1", "kind": "openai_compatible",
                    "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
                    "headers": {"Authorization": f"Bearer {os.getenv('GROQ_API_KEY')}"}, "label": "groq"})
    return out


def _chain(p: AIProvider, model: str = "") -> list[dict]:
    """Every endpoint worth trying, best first."""
    base, kind = _effective(p)
    configured = {"base": base, "kind": kind, "model": model or p.default_model or settings.default_model,
                  "headers": _headers(p, base), "label": "gateway" if base == GATEWAY_URL else "configured"}
    free = [f for f in _free_providers() if f["base"] != base]
    if _ON_SERVERLESS:
        return free + [configured]
    return [configured] + free


def _body(kind: str, p: AIProvider, model: str, messages: list[dict], stream: bool):
    if kind == "ollama":
        return "/api/chat", {"model": model, "messages": messages, "stream": stream,
                             "options": {"temperature": p.temperature, "num_predict": p.max_tokens}}
    return "/v1/chat/completions", {"model": model, "messages": messages, "stream": stream,
                                    "temperature": p.temperature, "max_tokens": p.max_tokens}


def _busy_message(status: int, text: str) -> str:
    if status in (402, 429) or "all providers failed" in text or "FREE_LIMIT" in text:
        return _BUSY
    return f"AI server error {status}: {text[:200]}"


def _one_status(step: dict) -> dict:
    """Availability of a single endpoint."""
    base, kind = step["base"], step["kind"]
    if kind == "ollama":
        r = httpx.get(base + "/api/tags", headers=step["headers"], timeout=8)
        r.raise_for_status()
        models = [{"name": m["name"], "size_bytes": m.get("size", 0)} for m in r.json().get("models", [])]
    else:
        r = httpx.get(base + "/v1/models", headers=step["headers"], timeout=8)
        r.raise_for_status()
        models = [{"name": str(m["id"]).split("/")[-1], "size_bytes": 0} for m in r.json().get("data", [])]
    return {"models": models}


def status(p: AIProvider) -> dict:
    """Live availability check with the list of installed models."""
    chain = _chain(p)
    errors = []
    for step in chain:
        base, kind = step["base"], step["kind"]
        try:
            models = _one_status(step)["models"]
        except Exception as e:  # noqa
            errors.append(f"{step['label']}: {type(e).__name__}")
            continue
        want = step["model"]
        ok_model = (not want) or any(m["name"] == want or m["name"].startswith(want + ":") for m in models)
        if not ok_model and kind != "ollama":
            ok_model = True  # hosted providers accept their own model names
        models.sort(key=lambda m: 0 if (m["name"] == want or m["name"].startswith(want + ":")) else 1)
        return {"provider": step["label"], "available": True, "hosted": base != _effective(p)[0] or base == GATEWAY_URL,
                "models": models, "default_model_installed": ok_model,
                "message": "Ready" if ok_model else f"Server is running but model '{want}' is not installed. Run: ollama pull {want}"}
    return {"provider": p.name, "available": False, "hosted": False, "models": [], "default_model_installed": False,
            "message": "No AI endpoint answered (" + "; ".join(errors) + "). If you self-host, install and start Ollama (see docs/LOCAL_AI.md)."}


def _parse_ollama(j: dict) -> str:
    return (j.get("message") or {}).get("content", "") or ""


def _parse_openai(j: dict) -> str:
    try:
        return j["choices"][0]["message"]["content"] or ""
    except (KeyError, IndexError, TypeError):
        return ""


def chat(p: AIProvider, model: str, messages: list[dict]) -> dict:
    errors = []
    for step in _chain(p, model):
        path, body = _body(step["kind"], p, step["model"], messages, False)
        for attempt in range(2):
            t = time.time()
            try:
                r = httpx.post(step["base"] + path, json=body, headers=step["headers"], timeout=120)
            except httpx.HTTPError as e:
                errors.append(f"{step['label']}: {type(e).__name__}")
                break
            if r.status_code != 200:
                errors.append(f"{step['label']}: {_busy_message(r.status_code, r.text)}")
                if r.status_code in _RETRY_STATUS and attempt == 0:
                    time.sleep(2)
                    continue
                break
            j = r.json()
            ms = int((time.time() - t) * 1000)
            if step["kind"] == "ollama":
                return {"text": _parse_ollama(j), "model": step["model"], "tokens_in": j.get("prompt_eval_count", 0),
                        "tokens_out": j.get("eval_count", 0), "ms": ms}
            u = j.get("usage") or {}
            return {"text": _parse_openai(j), "model": step["model"], "tokens_in": u.get("prompt_tokens", 0),
                    "tokens_out": u.get("completion_tokens", 0), "ms": ms}
    busy = any("free-tier" in e for e in errors)
    raise AIUnavailable(_BUSY if busy else "The assistant could not answer (" + "; ".join(errors[-2:]) + ").")


def _stream_one(step: dict, p: AIProvider, messages: list[dict], budget: dict) -> Iterator[dict]:
    path, body = _body(step["kind"], p, step["model"], messages, True)
    t = time.time()
    tin = tout = 0
    produced = False
    with httpx.stream("POST", step["base"] + path, json=body, headers=step["headers"], timeout=120) as r:
        if r.status_code != 200:
            r.read()
            raise _Retryable(_busy_message(r.status_code, r.text))
        for line in r.iter_lines():
            if not line:
                continue
            if step["kind"] == "ollama":
                try:
                    j = json.loads(line)
                except ValueError:
                    continue
                c = _parse_ollama(j)
                if c:
                    produced = True
                    yield {"delta": c}
                if j.get("done"):
                    tin, tout = j.get("prompt_eval_count", 0), j.get("eval_count", 0)
            else:
                if not line.startswith("data:"):
                    continue
                d = line[5:].strip()
                if d == "[DONE]":
                    break
                try:
                    j = json.loads(d)
                except ValueError:
                    continue
                try:
                    c = j["choices"][0].get("delta", {}).get("content")
                except (KeyError, IndexError):
                    c = None
                if c:
                    produced = True
                    yield {"delta": c}
    if not produced:
        raise _Retryable("empty stream")
    budget["ms"] = int((time.time() - t) * 1000)
    budget["tokens_in"], budget["tokens_out"] = tin, tout


class _Retryable(Exception):
    """Internal: this endpoint did not answer, try the next one."""


def chat_stream(p: AIProvider, model: str, messages: list[dict]) -> Iterator[dict]:
    """Yields {'delta': str} chunks, then {'done': True, tokens...}.

    Walks the same chain as chat(). An endpoint that cannot stream is skipped, so the reply
    still arrives."""
    budget: dict = {}
    errors = []
    for step in _chain(p, model):
        try:
            for ev in _stream_one(step, p, messages, budget):
                yield ev
            yield {"done": True, "model": step["model"], "tokens_in": budget.get("tokens_in", 0),
                   "tokens_out": budget.get("tokens_out", 0), "ms": budget.get("ms", 0)}
            return
        except (_Retryable, httpx.HTTPError) as e:
            errors.append(f"{step['label']}: {e if isinstance(e, _Retryable) else type(e).__name__}")
            continue
    busy = any("free-tier" in e for e in errors)
    raise AIUnavailable(_BUSY if busy else "The assistant could not answer (" + "; ".join(errors[-2:]) + ").")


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
