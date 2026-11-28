# Self-hosted AI

## Install
1. Install Ollama from ollama.com (Windows, macOS, Linux).
2. Download a model:
```bash
ollama pull qwen2.5:1.5b   # ~1 GB download, ~2 GB RAM, usable on CPU
ollama pull qwen2.5:3b     # ~2 GB, ~4 GB RAM
ollama pull qwen2.5:7b     # ~4.7 GB, ~8 GB RAM, much better quality
```
3. In NEXORA open Admin > AI providers. The status shows online/offline and the installed models. Set the default model name to the one you pulled.

## Resource guide
| Model | RAM | CPU speed (typical laptop) | GPU |
|---|---|---|---|
| qwen2.5:1.5b | 2 GB | a few words per second | fast |
| qwen2.5:7b | 8 GB | slow but works | recommended |

## CPU fallback and GPU
Ollama uses the GPU automatically when one is available and falls back to CPU otherwise. In Docker, uncomment the GPU block in `docker-compose.yml`.

## Other local servers
Add a provider of kind "OpenAI-compatible (local)" with the server's base URL (llama.cpp server, LM Studio, vLLM). If the server needs a key, put the key in an environment variable and enter only the variable NAME. Keys are never stored in the database or sent to the browser.

## Images
Run AUTOMATIC1111 Stable Diffusion WebUI with `--api` and set `SD_WEBUI_URL=http://localhost:7860`. Without it, the Generate button returns a clear "not configured" error.

## Availability and errors
`GET /api/ai/status` reports availability and whether the default model is installed. When the AI server is down, requests return HTTP 503 with an actionable message and nothing is saved as a reply.
