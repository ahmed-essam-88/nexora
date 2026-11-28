"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ErrorBox, Spinner, Success } from "@/components/ui";
import { api } from "@/lib/api";

function Verify() {
  const token = useSearchParams().get("token") || "";
  const [state, setState] = useState<"busy" | "ok" | string>("busy");
  useEffect(() => { api("/auth/verify-email", { body: { token } }).then(() => setState("ok")).catch((e) => setState(e.message)); }, [token]);
  return (
    <div className="card w-full max-w-sm space-y-4 text-center">
      <h1 className="text-xl font-bold">Email verification</h1>
      {state === "busy" ? <Spinner label="Verifying" /> : state === "ok" ? <Success text="Your email is verified." /> : <ErrorBox error={state} />}
      <Link href="/app" className="btn-primary">Continue</Link>
    </div>
  );
}
export default function Page() { return <main id="main" className="flex min-h-screen items-center justify-center px-4"><Suspense><Verify /></Suspense></main>; }
