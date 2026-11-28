export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

async function parse(res: Response) {
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const d = data && typeof data === "object" ? data.detail : data;
    const msg = Array.isArray(d) ? d.map((x: any) => x.msg).join("; ") : (d || res.statusText);
    throw new ApiError(res.status, String(msg));
  }
  return data;
}

export async function api<T = any>(path: string, opts: { method?: string; body?: any; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = { "X-Nexora-CSRF": "1" };
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(opts.body); }
  const res = await fetch("/api" + path, { method: opts.method || (body ? "POST" : "GET"), headers, body, credentials: "same-origin" });
  return parse(res);
}

export async function streamChat(id: number, content: string, file_ids: number[], onDelta: (t: string) => void): Promise<{ title?: string }> {
  const res = await fetch(`/api/conversations/${id}/stream`, {
    method: "POST", credentials: "same-origin",
    headers: { "X-Nexora-CSRF": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ content, file_ids }),
  });
  if (!res.ok) await parse(res);
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "", title: string | undefined;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      const ev = JSON.parse(line);
      if (ev.error) throw new ApiError(503, ev.error);
      if (ev.delta) onDelta(ev.delta);
      if (ev.done) title = ev.title;
    }
  }
  return { title };
}

export const fmtBytes = (n: number) => n > 1e9 ? (n / 1e9).toFixed(1) + " GB" : n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : n > 1e3 ? (n / 1e3).toFixed(0) + " KB" : n + " B";
export const fmtDate = (s: string) => new Date(s.endsWith("Z") || s.includes("+") ? s : s + "Z").toLocaleString();
