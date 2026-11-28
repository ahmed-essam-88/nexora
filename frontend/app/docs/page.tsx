import { Footer, PublicNav } from "@/components/PublicNav";

const S = ({ id, t, children }: { id: string; t: string; children: React.ReactNode }) => (
  <section id={id} className="mb-10 scroll-mt-24"><h2 className="mb-3 text-2xl font-bold">{t}</h2><div className="space-y-3 text-slate-300">{children}</div></section>
);
const C = ({ children }: { children: string }) => <pre className="overflow-x-auto rounded-xl bg-black/40 p-4 text-xs text-slate-200">{children}</pre>;

export default function Docs() {
  return (
    <>
      <PublicNav />
      <main id="main" className="mx-auto grid max-w-5xl gap-10 px-4 py-14 md:grid-cols-[200px_1fr]">
        <nav aria-label="Docs" className="space-y-2 text-sm md:sticky md:top-24 md:self-start">
          {[["start", "Getting started"], ["ai", "Local AI"], ["modes", "Assistant modes"], ["files", "Files and charts"], ["share", "Sharing"], ["billing", "Billing"], ["api", "API"]].map(([i, t]) => <a key={i} href={"#" + i} className="block text-slate-400 hover:text-white">{t}</a>)}
        </nav>
        <article>
          <h1 className="mb-8 text-4xl font-bold">Documentation</h1>
          <S id="start" t="Getting started"><p>Create an account, then open the workspace. Start a chat, or upload a file on the Files page and ask questions about it.</p></S>
          <S id="ai" t="Local AI (no API keys)"><p>NEXORA talks to <b>Ollama</b> running on your machine. Install it from ollama.com, then download a model. The status badge in the chat page shows whether the model is ready.</p>
            <C>{`ollama pull qwen2.5:1.5b   # about 1 GB, works on CPU
ollama pull qwen2.5:7b     # better answers, needs about 8 GB RAM`}</C>
            <p>Administrators can add or switch providers in the admin console. Any OpenAI-compatible local server (llama.cpp, LM Studio, vLLM) also works. If no model is reachable you get a clear error, never a fake answer.</p></S>
          <S id="modes" t="Assistant modes"><p>General, Coding, Writing, Research and Data analyst. Each mode sets a different system prompt. Change the mode per conversation.</p></S>
          <S id="files" t="Files and charts"><p>Supported: PDF, DOCX, CSV, XLSX, TXT. Questions are answered from the most relevant passages, which are shown as sources. For CSV and XLSX the charts and statistics are computed from the data directly.</p></S>
          <S id="share" t="Sharing"><p>Open a conversation, choose Share, and pick view-only or comment access with an optional expiry. You can revoke the link at any time.</p></S>
          <S id="billing" t="Billing"><p>Choose a plan on the Billing page. Bank transfer: pay, then submit your transfer reference. Cash: the owner confirms. An administrator verifies the payment and your plan is activated. Invoices are available as PDF.</p></S>
          <S id="api" t="API"><p>The REST API is documented interactively at <code>/docs</code> on the backend server (OpenAPI). Authentication uses an HTTP-only session cookie. State-changing requests must send the header <code>X-Nexora-CSRF: 1</code>.</p>
            <C>{`curl -c jar -H 'X-Nexora-CSRF: 1' -H 'Content-Type: application/json' \\
  -d '{"email":"you@example.com","password":"..."}' http://localhost:8000/api/auth/login
curl -b jar http://localhost:8000/api/conversations`}</C></S>
        </article>
      </main>
      <Footer />
    </>
  );
}
