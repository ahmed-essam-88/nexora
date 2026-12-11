"use client";
import { Footer, PublicNav } from "@/components/PublicNav";
import { useLang } from "@/lib/lang";

const S = ({ id, t, children }: { id: string; t: string; children: React.ReactNode }) => (
  <section id={id} className="mb-10 scroll-mt-24"><h2 className="mb-3 text-2xl font-bold">{t}</h2><div className="space-y-3 text-slate-300">{children}</div></section>
);
const C = ({ children }: { children: string }) => <pre className="overflow-x-auto rounded-xl bg-black/40 p-4 text-xs text-slate-200">{children}</pre>;

export default function Docs() {
  const { t } = useLang();
  return (
    <>
      <PublicNav />
      <main id="main" className="mx-auto grid max-w-5xl gap-10 px-4 py-14 md:grid-cols-[200px_1fr]">
        <nav aria-label="Docs" className="space-y-2 text-sm md:sticky md:top-24 md:self-start">
          {[["start", t("Getting started", "البداية")], ["ai", t("Local models", "موديلات محلية")], ["modes", t("Assistant modes", "أوضاع المساعد")], ["files", t("Files and charts", "الملفات والرسوم")], ["share", t("Sharing", "المشاركة")], ["billing", t("Billing", "الفوترة")], ["api", "API"]].map(([i, lab]) => <a key={i} href={"#" + i} className="block text-slate-400 hover:text-white">{lab}</a>)}
        </nav>
        <article>
          <h1 className="mb-8 text-4xl font-bold">{t("Documentation", "الدليل")}</h1>
          <S id="start" t={t("Getting started", "البداية")}><p>{t("Create an account, then open the workspace. Start a chat, or upload a file on the Files page and ask questions about it.", "اعمل حساب وافتح مساحة العمل. ابدأ محادثة، أو ارفع ملف من صفحة الملفات واسأل عنه.")}</p></S>
          <S id="ai" t={t("Local models (no API keys)", "موديلات محلية (من غير مفاتيح)")}><p>{t("NEXORA talks to", "نيكسورا بتتكلم مع")} <b>Ollama</b> {t("running on your machine. Install it from ollama.com, then download a model. The status badge in the chat page shows whether the model is ready.", "اللي شغال على جهازك. نزّله من ollama.com وبعدها حمّل موديل. شارة الحالة في صفحة المحادثة بتقولك الموديل جاهز ولا لأ.")}</p>
            <C>{`ollama pull qwen2.5:1.5b   # about 1 GB, works on CPU
ollama pull qwen2.5:7b     # better answers, needs about 8 GB RAM`}</C>
            <p>{t("Administrators can add or switch providers in the admin console. Any OpenAI-compatible local server (llama.cpp, LM Studio, vLLM) also works. If no model is reachable you get a clear error, never a fake answer.", "الإدارة تقدر تضيف أو تغيّر المزوّد من لوحة الإدارة. وأي سيرفر محلي متوافق مع OpenAI (llama.cpp أو LM Studio أو vLLM) بيشتغل. ولو مفيش موديل متاح هيطلعلك خطأ واضح، مش إجابة مزيفة.")}</p></S>
          <S id="modes" t={t("Assistant modes", "أوضاع المساعد")}><p>{t("General, Coding, Writing, Research and Data analyst. Each mode sets a different system prompt. Change the mode per conversation.", "عام، برمجة، كتابة، بحث، ومحلل بيانات. كل وضع بيدي تعليمات مختلفة للمساعد، وتقدر تغيّره لكل محادثة.")}</p></S>
          <S id="files" t={t("Files and charts", "الملفات والرسوم")}><p>{t("Supported: PDF, DOCX, CSV, XLSX, TXT. Questions are answered from the most relevant passages, which are shown as sources. For CSV and XLSX the charts and statistics are computed from the data directly.", "المدعوم: PDF و DOCX و CSV و XLSX و TXT. الإجابات بتتاخد من أقرب الفقرات وبتتعرض كمصادر. وفي CSV و XLSX الرسوم والإحصاءات بتتحسب من البيانات مباشرة.")}</p></S>
          <S id="share" t={t("Sharing", "المشاركة")}><p>{t("Open a conversation, choose Share, and pick view-only or comment access with an optional expiry. You can revoke the link at any time.", "افتح محادثة واختار مشاركة، وحدد مشاهدة أو تعليق بتاريخ انتهاء اختياري. وتقدر تلغي اللينك في أي وقت.")}</p></S>
          <S id="billing" t={t("Billing", "الفوترة")}><p>{t("Choose a plan on the Billing page. Bank transfer: pay, then submit your transfer reference. Cash: the owner confirms. An administrator verifies the payment and your plan is activated. Invoices are available as PDF.", "اختار خطة من صفحة الفوترة. تحويل بنكي: حوّل وبعدها ابعت رقم التحويل. كاش: المالك هو اللي يأكد. الإدارة بتراجع الدفع وخطتك بتتفعّل، والفاتورة متاحة PDF.")}</p></S>
          <S id="api" t={t("API", "الـ API")}><p>{t("The REST API is documented interactively at", "توثيق الـ REST API موجود تفاعليًا على")} <code>/docs</code> {t("on the backend server (OpenAPI). Authentication uses an HTTP-only session cookie. State-changing requests must send the header", "على سيرفر الباك اند (OpenAPI). المصادقة بكوكي جلسة HTTP-only، وأي طلب بيغيّر بيانات لازم يبعت الهيدر")} <code>X-Nexora-CSRF: 1</code>.</p>
            <C>{`curl -c jar -H 'X-Nexora-CSRF: 1' -H 'Content-Type: application/json' \\
  -d '{"email":"you@example.com","password":"..."}' http://localhost:8000/api/auth/login
curl -b jar http://localhost:8000/api/conversations`}</C></S>
        </article>
      </main>
      <Footer />
    </>
  );
}
