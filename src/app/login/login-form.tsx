"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Gamepad2, LogIn, Mail, Sparkles, UserPlus } from "lucide-react";
import { TRPCClientError } from "@trpc/client";
import { api } from "@/trpc/react";
import { PASSWORD_MIN } from "@/password-rules";

const copy = {
  login: { title: "Welcome back", subtitle: "Sign in to get back to your people.", google: "Continue with Google", submit: "Sign in", pending: "Signing in…", footer: "New around here?", link: "/register", linkText: "Create an account" },
  register: { title: "Find your people.", subtitle: "One account. Every game you love.", google: "Sign up with Google", submit: "Create account", pending: "Creating account…", footer: "Already have an account?", link: "/login", linkText: "Sign in" },
};
const input = "h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 text-sm outline-none placeholder:text-zinc-600 focus:border-violet-400/50";
const label = "mb-1.5 block text-xs font-semibold text-zinc-400";

export function LoginForm({ mode, googleEnabled, emailEnabled }: { mode: keyof typeof copy; googleEnabled: boolean; emailEnabled: boolean }) {
  const text = copy[mode];
  const next = useSearchParams().get("callbackUrl");
  const callbackUrl = next?.startsWith("/") && !next.startsWith("//") ? next : "/";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const register = api.user.register.useMutation();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      if (mode === "register") await register.mutateAsync({ name, email, password });
      const result = await signIn("credentials", { email, password, redirect: false });
      if (result?.error) {
        setError(mode === "login" ? "Wrong email or password." : "Your account was created, but signing in failed. Try signing in.");
        return;
      }
      // Full navigation so every component picks up the new session.
      window.location.assign(callbackUrl);
    } catch (e) {
      const message = e instanceof TRPCClientError && e.data?.code === "CONFLICT" ? e.message : null;
      setError(message ?? (mode === "register" ? "Could not create your account. Check your details and try again." : "Could not sign in right now. Please try again."));
    } finally {
      setPending(false);
    }
  }

  async function sendLink() {
    setError("");
    if (!email) { setError("Enter your email first."); return; }
    const result = await signIn("resend", { email, redirect: false, callbackUrl }).catch(() => null);
    if (!result || result.error) setError("Could not send your sign-in link. Please try again.");
    else setLinkSent(true);
  }

  return <div className="mx-auto flex min-h-[72vh] max-w-md items-center justify-center"><div className="w-full rounded-3xl border border-white/[.08] bg-[#11111a] p-6 shadow-2xl shadow-black/30 sm:p-8">
    <div className="mb-7 text-center"><span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500"><Gamepad2 size={23} /></span><h1 className="text-2xl font-black">{text.title}</h1><p className="mt-2 text-sm text-zinc-500">{text.subtitle}</p></div>

    {linkSent ? <div role="status" className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[.06] p-4 text-center text-sm text-emerald-200">Check your inbox for a sign-in link.</div> : <>
      {googleEnabled && <>
        <button type="button" onClick={() => signIn("google", { callbackUrl })} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.03] text-sm font-bold hover:bg-white/[.07]"><span className="text-base font-black">G</span> {text.google}</button>
        <div className="my-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-zinc-600"><span className="h-px flex-1 bg-white/[.08]" />or with email<span className="h-px flex-1 bg-white/[.08]" /></div>
      </>}

      <form onSubmit={submit} className="space-y-4">
        {mode === "register" && <div><label htmlFor="auth-name" className={label}>Name</label><input id="auth-name" required minLength={2} maxLength={40} autoComplete="nickname" value={name} onChange={e => setName(e.target.value)} placeholder="How should people call you?" className={input} /></div>}
        <div><label htmlFor="auth-email" className={label}>Email address</label><input id="auth-email" required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className={input} /></div>
        <div>
          <label htmlFor="auth-password" className={label}>Password</label>
          <input id="auth-password" required type="password" minLength={mode === "register" ? PASSWORD_MIN : 1} maxLength={128} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} aria-describedby={mode === "register" ? "password-hint" : undefined} className={input} />
          {mode === "register" && <p id="password-hint" className="mt-1.5 text-[11px] text-zinc-500">At least {PASSWORD_MIN} characters.</p>}
        </div>
        <button disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-500 text-sm font-bold hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60">{mode === "register" ? <UserPlus size={16} /> : <LogIn size={16} />}{pending ? text.pending : text.submit}</button>
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      </form>

      {emailEnabled && mode === "login" && <button type="button" onClick={sendLink} className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-zinc-400 hover:bg-white/[.04] hover:text-zinc-200"><Mail size={14} /> Email me a sign-in link instead</button>}
    </>}

    <p className="mt-6 text-center text-xs text-zinc-500">{text.footer} <Link href={`${text.link}${next ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`} className="font-bold text-violet-300 hover:text-violet-200">{text.linkText}</Link></p>
    <div className="mt-5 flex items-center justify-center gap-1 text-[10px] text-zinc-600"><Sparkles size={12} /> Built for the love of the game</div>
  </div></div>;
}
