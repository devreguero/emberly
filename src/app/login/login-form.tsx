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
const input = "h-12 w-full rounded-full border border-line bg-raised px-4 text-sm outline-none placeholder:text-faint focus:border-brand";
const label = "mb-1.5 block text-xs font-semibold text-muted";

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

  return <div className="mx-auto flex min-h-[72vh] max-w-md items-center justify-center"><div className="w-full rounded-[28px] border border-line bg-surface p-6 sm:p-8">
    <div className="mb-7 text-center"><span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-brand text-brand-fg"><Gamepad2 size={23} /></span><h1 className="text-2xl font-black">{text.title}</h1><p className="mt-2 text-sm text-muted">{text.subtitle}</p></div>

    {linkSent ? <div role="status" className="rounded-2xl border border-line bg-raised p-4 text-center text-sm text-success">Check your inbox for a sign-in link.</div> : <>
      {googleEnabled && <>
        <button type="button" onClick={() => signIn("google", { callbackUrl })} className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line bg-raised text-sm font-bold hover:bg-raised press"><span className="text-base font-black">G</span> {text.google}</button>
        <div className="my-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest text-faint"><span className="h-px flex-1 bg-raised" />or with email<span className="h-px flex-1 bg-raised" /></div>
      </>}

      <form onSubmit={submit} className="space-y-4">
        {mode === "register" && <div><label htmlFor="auth-name" className={label}>Name</label><input id="auth-name" required minLength={2} maxLength={40} autoComplete="nickname" value={name} onChange={e => setName(e.target.value)} placeholder="How should people call you?" className={input} /></div>}
        <div><label htmlFor="auth-email" className={label}>Email address</label><input id="auth-email" required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className={input} /></div>
        <div>
          <label htmlFor="auth-password" className={label}>Password</label>
          <input id="auth-password" required type="password" minLength={mode === "register" ? PASSWORD_MIN : 1} maxLength={128} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} aria-describedby={mode === "register" ? "password-hint" : undefined} className={input} />
          {mode === "register" && <p id="password-hint" className="mt-1.5 text-[11px] text-muted">At least {PASSWORD_MIN} characters.</p>}
        </div>
        <button disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-brand-fg text-sm font-bold hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60 press btn-primary">{mode === "register" ? <UserPlus size={16} /> : <LogIn size={16} />}{pending ? text.pending : text.submit}</button>
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      </form>

      {emailEnabled && mode === "login" && <button type="button" onClick={sendLink} className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full text-xs font-semibold text-muted hover:bg-raised hover:text-fg press"><Mail size={14} /> Email me a sign-in link instead</button>}
    </>}

    <p className="mt-6 text-center text-xs text-muted">{text.footer} <Link href={`${text.link}${next ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`} className="font-bold text-brand-text hover:text-brand-text">{text.linkText}</Link></p>
    <div className="mt-5 flex items-center justify-center gap-1 text-[10px] text-faint"><Sparkles size={12} /> Built for the love of the game</div>
  </div></div>;
}
