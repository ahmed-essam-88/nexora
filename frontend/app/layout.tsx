import "./globals.css";
import type { Metadata } from "next";
import { AuthProvider } from "@/lib/auth";
import { LangProvider } from "@/lib/lang";

export const metadata: Metadata = {
  title: "NEXORA | documents, data and chat",
  description: "Chat with your assistant, analyze documents and data, and manage projects in one self-hosted workspace.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2 focus:text-black">Skip to content</a>
        <LangProvider><AuthProvider>{children}</AuthProvider></LangProvider><footer style={{textAlign:"center",padding:"14px 16px",fontSize:13,opacity:0.75}}><span dir="rtl" lang="ar">© احمد عصام محمد توفيق حسن</span></footer></body>
    </html>
  );
}
