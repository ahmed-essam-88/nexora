"""Open-source document processing: PDF (pypdf), DOCX (python-docx), CSV/XLSX (pandas/openpyxl)."""
import io
import math
import re
from pathlib import Path

ALLOWED = {".pdf": "pdf", ".docx": "docx", ".csv": "csv", ".xlsx": "xlsx", ".txt": "txt", ".md": "txt"}


def kind_of(filename: str) -> str | None:
    return ALLOWED.get(Path(filename).suffix.lower())


def _df(path: str, kind: str):
    import pandas as pd
    return pd.read_csv(path) if kind == "csv" else pd.read_excel(path)


def extract_text(path: str, kind: str) -> str:
    if kind == "pdf":
        from pypdf import PdfReader
        r = PdfReader(path)
        return "\n\n".join((pg.extract_text() or "") for pg in r.pages).strip()
    if kind == "docx":
        import docx
        d = docx.Document(path)
        parts = [p.text for p in d.paragraphs if p.text.strip()]
        for t in d.tables:
            for row in t.rows:
                parts.append(" | ".join(c.text for c in row.cells))
        return "\n".join(parts)
    if kind in ("csv", "xlsx"):
        df = _df(path, kind)
        return profile_text(df)
    return Path(path).read_text(errors="replace")


def profile(df) -> dict:
    cols = []
    for c in df.columns:
        s = df[c]
        info = {"name": str(c), "dtype": str(s.dtype), "missing": int(s.isna().sum()), "unique": int(s.nunique())}
        if s.dtype.kind in "if":
            d = s.describe()
            info.update({k: (None if math.isnan(float(d[k])) else round(float(d[k]), 4)) for k in ("mean", "std", "min", "max")})
        else:
            info["top"] = [{"value": str(k), "count": int(v)} for k, v in s.value_counts().head(5).items()]
        cols.append(info)
    return {"rows": int(len(df)), "columns": cols}


def profile_text(df) -> str:
    p = profile(df)
    lines = [f"Table with {p['rows']} rows and {len(p['columns'])} columns."]
    for c in p["columns"]:
        extra = f"mean={c.get('mean')}, min={c.get('min')}, max={c.get('max')}" if "mean" in c else "top=" + ", ".join(f"{t['value']}({t['count']})" for t in c.get("top", []))
        lines.append(f"- {c['name']} ({c['dtype']}), missing={c['missing']}, unique={c['unique']}, {extra}")
    lines.append("\nFirst 20 rows (CSV):\n" + df.head(20).to_csv(index=False))
    return "\n".join(lines)


def suggest_charts(path: str, kind: str, limit: int = 6) -> list[dict]:
    """Deterministic chart data computed from the real file. No AI is needed or used."""
    import pandas as pd
    df = _df(path, kind)
    charts = []
    num = [c for c in df.columns if df[c].dtype.kind in "if"]
    cat = [c for c in df.columns if df[c].dtype.kind in "Ob" and 1 < df[c].nunique() <= 30]
    for c in cat[:2]:
        vc = df[c].value_counts().head(12)
        charts.append({"type": "bar", "title": f"Count by {c}", "x": str(c), "y": "count",
                       "data": [{"label": str(k), "value": int(v)} for k, v in vc.items()]})
        for n in num[:1]:
            g = df.groupby(c)[n].mean().sort_values(ascending=False).head(12)
            charts.append({"type": "bar", "title": f"Average {n} by {c}", "x": str(c), "y": f"mean {n}",
                           "data": [{"label": str(k), "value": round(float(v), 4)} for k, v in g.items()]})
    for n in num[:2]:
        s = df[n].dropna()
        if len(s) > 1 and s.nunique() > 1:
            bins = pd.cut(s, bins=min(10, s.nunique()))
            h = bins.value_counts().sort_index()
            charts.append({"type": "histogram", "title": f"Distribution of {n}", "x": str(n), "y": "count",
                           "data": [{"label": f"{iv.left:.4g} to {iv.right:.4g}", "value": int(v)} for iv, v in h.items()]})
    dates = [c for c in df.columns if "date" in str(c).lower() or "time" in str(c).lower()]
    for dcol in dates[:1]:
        try:
            dd = pd.to_datetime(df[dcol], errors="coerce")
            for n in num[:1]:
                g = df.assign(_m=dd.dt.to_period("M").astype(str)).groupby("_m")[n].sum()
                charts.append({"type": "line", "title": f"{n} per month", "x": "month", "y": f"sum {n}",
                               "data": [{"label": str(k), "value": round(float(v), 4)} for k, v in g.items()]})
        except Exception:  # noqa
            pass
    return charts[:limit]


def chunk_text(text: str, size: int = 900) -> list[str]:
    paras = re.split(r"\n{2,}", text)
    chunks, cur = [], ""
    for p in paras:
        if len(cur) + len(p) > size and cur:
            chunks.append(cur)
            cur = ""
        cur += p + "\n\n"
        while len(cur) > size * 2:
            chunks.append(cur[:size])
            cur = cur[size:]
    if cur.strip():
        chunks.append(cur)
    return chunks


def top_chunks(text: str, question: str, k: int = 4) -> list[str]:
    """Keyword-overlap retrieval. Simple, local, no embeddings service needed."""
    words = {w for w in re.findall(r"\w{3,}", question.lower())}
    scored = []
    for i, c in enumerate(chunk_text(text)):
        cw = re.findall(r"\w{3,}", c.lower())
        score = sum(1 for w in cw if w in words)
        scored.append((score, -i, c))
    scored.sort(reverse=True)
    best = [c for s, _, c in scored[:k] if s > 0] or [c for _, _, c in scored[:2]]
    return best
