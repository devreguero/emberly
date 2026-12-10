"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Gamepad2, Mail, Sparkles } from "lucide-react";

const copy = {
  login: { title: "Welcome back", subtitle: "Sign in to get back to your people.", google: "Continue with Google", footer: "New around here?", link: "/register", linkText: "Create an account" },
  register: { title: "Find your people.", subtitle: "One account. Every game you love.", google: "Sign up with Google", footer: "Already have an account?", link: "/login", linkText: "Sign in" },
};

export function LoginForm({ mode, googleEnabled, emailEnabled }: { mode: keyof typeof copy; googleEnabled: boolean; emailEnabled: boolean }) {
  const text = copy[mode];
  const next = useSearchParams().get("callbackUrl");
  const callbackUrl = next?.startsWith("/") && !next.startsWith("//") ? next : "/";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const hasProvider = googleEnabled || emailEnabled;

  async function sendSignInLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);

    try {
      const result = await signIn("resend", { email, redirect: false, callbackUrl });
      if (result?.error || result?.ok === false) {
        setError("Could not send your sign-in link. Check your email and try again.");
      } else {
        setSent(true);
      }
    } catch {
      setError("Could not send your sign-in link right now. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <div className="mx-auto flex min-h-[72vh] max-w-md items-center justify-center"><div className="w-full rounded-3xl border border-white/[.08] bg-[#11111a] p-6 shadow-2xl shadow-black/30 sm:p-8">
    <div className="mb-7 text-center"><span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500"><Gamepad2 size={23}/></span><h1 className="text-2xl font-black">{text.title}</h1><p className="mt-2 text-sm text-zinc-500">{text.subtitle}</p></div>
    {sent ? <div role="status" className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[.06] p-4 text-center text-sm text-emerald-200">Check your inbox for a sign-in link.</div> : <>
      {googleEnabled && <button type="button" onClick={() => signIn("google", { callbackUrl })} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.03] text-sm font-bold hover:bg-white/[.07]"><span className="text-base font-black">G</span> {text.google}</button>}
      {googleEnabled && emailEnabled && <div className="my-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-zinc-600"><span className="h-px flex-1 bg-white/[.08]"/>or with email<span className="h-px flex-1 bg-white/[.08]"/></div>}
      {emailEnabled && <form onSubmit={sendSignInLink} className="space-y-3">
        {!googleEnabled && <p className="text-center text-xs text-zinc-500">Sign in with a secure email link.</p>}
        <label htmlFor="login-email" className="block text-xs font-semibold text-zinc-400">Email address</label>
        <input id="login-email" required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-400/50"/>
        <button disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-500 text-sm font-bold hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60"><Mail size={16}/>{pending ? "Sending link…" : "Email me a sign-in link"}</button>
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      </form>}
      {!hasProvider && <p role="status" className="rounded-xl border border-amber-300/15 bg-amber-300/[.05] p-4 text-center text-sm text-zinc-300">Sign-in is not configured yet. Ask the administrator to configure Google OAuth or Resend.</p>}
    </>}
    <p className="mt-6 text-center text-xs text-zinc-500">{text.footer} <Link href={text.link} className="font-bold text-violet-300 hover:text-violet-200">{text.linkText}</Link></p>
    <div className="mt-5 flex items-center justify-center gap-1 text-[10px] text-zinc-600"><Sparkles size={12}/> Built for the love of the game</div>
  </div></div>;
}
