"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { ArrowLeft, Check, ChevronRight, Eye, EyeOff, KeyRound, LogOut, Monitor, Moon, Palette, ShieldCheck, Sun, Trash2, UserRound } from "lucide-react";
import { api } from "@/trpc/react";
import { Avatar, GameIcon } from "@/components/ui";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/password-rules";

const SECTIONS = [
  { id: "profile", label: "Edit profile", hint: "Name, bio and the games you play", icon: UserRound },
  { id: "account", label: "Account and password", hint: "Email, password and sign out", icon: KeyRound },
  { id: "appearance", label: "Appearance", hint: "Light, dark or match your device", icon: Palette },
  { id: "privacy", label: "Privacy and safety", hint: "Blocked accounts", icon: ShieldCheck },
  { id: "delete", label: "Delete account", hint: "Remove your account for good", icon: Trash2, danger: true },
] as const;
type Section = (typeof SECTIONS)[number]["id"];

const field = "h-12 w-full rounded-full border border-line bg-raised px-5 text-sm outline-none transition placeholder:text-faint focus:border-brand";
const label = "mb-1.5 block px-1 text-sm font-semibold";
const primary = "press btn-primary h-12 rounded-full bg-brand px-6 text-sm font-bold text-brand-fg transition hover:bg-brand-hover disabled:opacity-50";

export default function SettingsPage() {
  return <Suspense fallback={<Skeleton />}><Settings /></Suspense>;
}

function Skeleton() { return <div role="status" aria-label="Loading settings" className="mx-auto h-96 max-w-5xl animate-pulse rounded-[28px] bg-surface" />; }

function Settings() {
  const router = useRouter();
  const params = useSearchParams();
  const { data: session, status } = useSession();
  const tab = SECTIONS.find(s => s.id === params.get("tab"))?.id ?? null;
  const me = api.user.me.useQuery(undefined, { enabled: status === "authenticated" });

  useEffect(() => { if (status === "unauthenticated") router.replace("/login?callbackUrl=/settings"); }, [status, router]);
  if (status !== "authenticated" || !session.user) return <Skeleton />;
  const user = session.user;
  const go = (id: Section) => router.push(`/settings?tab=${id}`, { scroll: false });

  const menu = (selected: Section | null) => <nav aria-label="Settings" className="grid gap-1">
    {SECTIONS.map(s => {
      const active = selected === s.id;
      return <button key={s.id} onClick={() => go(s.id)} aria-current={active ? "page" : undefined}
        className={`press group flex items-center gap-3 rounded-[20px] p-3 text-left transition ${active ? "bg-brand/10" : "hover:bg-raised"}`}>
        <span className={`grid size-10 shrink-0 place-items-center rounded-[14px] ${"danger" in s ? "bg-danger/10 text-danger" : active ? "bg-brand text-brand-fg" : "bg-raised text-fg"}`}><s.icon size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className={`block text-sm font-bold ${"danger" in s ? "text-danger" : active ? "text-brand-text" : ""}`}>{s.label}</span>
          <span className="block truncate text-xs text-muted">{s.hint}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-faint transition group-hover:translate-x-0.5 md:hidden" />
      </button>;
    })}
  </nav>;

  const header = <Link href={`/profile/${user.id}`} className="press mb-3 flex items-center gap-3 rounded-[20px] p-3 transition hover:bg-raised">
    <Avatar name={user.name} image={user.image} size="size-12" />
    <span className="min-w-0"><span className="block truncate font-bold font-name">{user.name ?? "Player"}</span><span className="block truncate text-xs text-muted">{me.data?.email ?? "View your profile"}</span></span>
  </Link>;

  const content = tab === "profile" ? <ProfileSection userId={user.id ?? ""} />
    : tab === "account" ? <AccountSection email={me.data?.email} createdAt={me.data?.createdAt} hasPassword={me.data?.hasPassword ?? true} />
    : tab === "appearance" ? <AppearanceSection />
    : tab === "privacy" ? <PrivacySection />
    : tab === "delete" ? <DeleteSection hasPassword={me.data?.hasPassword ?? true} />
    : null;
  const current = SECTIONS.find(s => s.id === tab);

  return <div className="mx-auto max-w-5xl">
    {/* Mobile: list first, then one section at a time. */}
    <div className="md:hidden">
      {content ? <>
        <button onClick={() => router.push("/settings", { scroll: false })} className="press mb-4 flex h-10 items-center gap-2 rounded-full bg-surface pl-3 pr-4 text-sm font-bold"><ArrowLeft size={17} /> Settings</button>
        <h1 className="mb-5 text-[1.9rem] font-extrabold tracking-[-.035em]">{current?.label}</h1>
        <div className="rounded-[28px] bg-surface p-5">{content}</div>
      </> : <>
        <h1 className="mb-5 text-[1.9rem] font-extrabold tracking-[-.035em]">Settings</h1>
        <div className="rounded-[28px] bg-surface p-2">{header}{menu(null)}</div>
      </>}
    </div>

    {/* Desktop: sidebar + section. */}
    <div className="hidden gap-6 md:grid md:grid-cols-[300px_1fr]">
      <aside className="self-start rounded-[28px] bg-surface p-2 md:sticky md:top-24">{header}{menu(tab ?? "profile")}</aside>
      <section className="rounded-[28px] bg-surface p-8">
        <h1 className="mb-6 text-[1.9rem] font-extrabold tracking-[-.035em]">{current?.label ?? "Edit profile"}</h1>
        {content ?? <ProfileSection userId={user.id ?? ""} />}
      </section>
    </div>
  </div>;
}

function Saved({ show, children = "Saved" }: { show: boolean; children?: React.ReactNode }) {
  return show ? <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-success"><Check size={16} />{children}</p> : null;
}

/* ---------- Edit profile ---------- */
type GameChoice = { platform: string; level: string };
const PLATFORMS = ["PC", "PlayStation", "Xbox", "Switch", "Mobile"];

function ProfileSection({ userId }: { userId: string }) {
  const profile = api.user.profile.useQuery({ id: userId });
  const games = api.game.all.useQuery();
  const utils = api.useUtils();
  const { update } = useSession();
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [chosen, setChosen] = useState<Record<string, GameChoice>>({});
  const [saved, setSaved] = useState(false);
  const save = api.user.updateProfile.useMutation({
    onSuccess: async () => { setSaved(true); await Promise.all([utils.user.invalidate(), update()]); },
  });

  const loaded = profile.data;
  useEffect(() => {
    if (!loaded) return;
    setName(loaded.name ?? "");
    setBio(loaded.bio ?? "");
    setChosen(Object.fromEntries(loaded.games.map(g => [g.gameId, { platform: g.platform ?? "", level: g.level ?? "" }])));
  }, [loaded]);
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 2500); return () => clearTimeout(t); }, [saved]);

  if (profile.isLoading || games.isLoading) return <div role="status" aria-label="Loading" className="h-64 animate-pulse rounded-[20px] bg-raised" />;
  if (profile.isError || games.isError) return <p role="alert" className="text-sm text-danger">Could not load your profile. <button onClick={() => { profile.refetch(); games.refetch(); }} className="font-bold underline">Try again</button></p>;

  const toggle = (gameId: string) => setChosen(({ [gameId]: current, ...rest }) => current ? rest : { ...rest, [gameId]: { platform: "", level: "" } });
  const patch = (gameId: string, p: Partial<GameChoice>) => setChosen(c => ({ ...c, [gameId]: { ...c[gameId], ...p } }));

  return <form onSubmit={e => { e.preventDefault(); save.mutate({ name, bio, games: Object.entries(chosen).map(([gameId, g]) => ({ gameId, platform: g.platform || undefined, level: g.level || undefined })) }); }} className="space-y-6">
    <div className="flex items-center gap-4 rounded-[20px] bg-raised p-4">
      <Avatar name={name} image={loaded?.image} size="size-16" />
      <div className="min-w-0"><div className="truncate font-name font-bold">{name || "Player"}</div><p className="text-xs text-muted">Profile photos are coming soon. For now we make one from your name.</p></div>
    </div>
    <div>
      <label htmlFor="name" className={label}>Name</label>
      <input id="name" required minLength={2} maxLength={40} value={name} onChange={e => setName(e.target.value)} className={field} />
    </div>
    <div>
      <label htmlFor="bio" className={`${label} flex justify-between`}>Bio <span className="font-normal text-faint">{bio.length}/160</span></label>
      <textarea id="bio" maxLength={160} rows={3} value={bio} onChange={e => setBio(e.target.value)} placeholder="What do you play? When are you online?" className={`${field} h-auto resize-none rounded-[22px] py-3`} />
    </div>
    <fieldset>
      <legend className={label}>Your games</legend>
      <p className="mb-3 px-1 text-xs text-muted">We use them to suggest players like you.</p>
      <ul className="grid gap-2">{games.data?.map(g => {
        const choice = chosen[g.id];
        return <li key={g.id} className={`rounded-[20px] border p-3 transition ${choice ? "border-brand/40 bg-brand/5" : "border-line"}`}>
          <div className="flex items-center gap-3">
            <GameIcon slug={g.slug} name={g.name} className="size-10 rounded-[12px]" />
            <span className="flex-1 text-sm font-bold">{g.name}</span>
            <Switch checked={Boolean(choice)} onChange={() => toggle(g.id)} label={`I play ${g.name}`} />
          </div>
          {choice && <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <select aria-label={`${g.name} platform`} value={choice.platform} onChange={e => patch(g.id, { platform: e.target.value })} className={`${field} h-11 bg-surface`}><option value="">Platform</option>{PLATFORMS.map(p => <option key={p}>{p}</option>)}</select>
            <input aria-label={`${g.name} rank or level`} maxLength={30} value={choice.level} onChange={e => patch(g.id, { level: e.target.value })} placeholder="Rank or level (e.g. Diamond)" className={`${field} h-11 bg-surface`} />
          </div>}
        </li>;
      })}</ul>
    </fieldset>
    {save.error && <p role="alert" className="text-sm text-danger">{save.error.message}</p>}
    <div className="sticky bottom-20 -mx-5 flex items-center gap-4 rounded-b-[28px] bg-surface/90 px-5 py-3 backdrop-blur md:bottom-0 md:-mx-8 md:px-8">
      <button disabled={save.isPending} className={primary}>{save.isPending ? "Saving…" : "Save changes"}</button>
      <Saved show={saved}>Profile saved</Saved>
    </div>
  </form>;
}

function Switch({ checked, onChange, label: name }: { checked: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={name} onClick={onChange}
    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-brand" : "bg-line"}`}>
    <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${checked ? "left-6" : "left-1"}`} />
  </button>;
}

/* ---------- Account ---------- */
function PasswordInput({ id, value, onChange, placeholder, autoComplete }: { id: string; value: string; onChange: (v: string) => void; placeholder: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return <div className="relative">
    <input id={id} type={show ? "text" : "password"} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} maxLength={PASSWORD_MAX} className={`${field} pr-12`} />
    <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="btn-icon press absolute right-1 top-1 grid size-10 place-items-center rounded-full text-muted">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
  </div>;
}

function AccountSection({ email, createdAt, hasPassword }: { email?: string | null; createdAt?: Date; hasPassword: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const change = api.user.changePassword.useMutation({ onSuccess: () => { setCurrent(""); setNext(""); setRepeat(""); } });
  const mismatch = repeat.length > 0 && next !== repeat;
  const tooShort = next.length > 0 && next.length < PASSWORD_MIN;

  return <div className="space-y-8">
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-[20px] bg-raised p-4"><div className="text-xs text-muted">Email</div><div className="mt-0.5 truncate font-bold">{email ?? "—"}</div></div>
      <div className="rounded-[20px] bg-raised p-4"><div className="text-xs text-muted">Member since</div><div className="mt-0.5 font-bold">{createdAt ? new Date(createdAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "—"}</div></div>
    </div>

    <form onSubmit={e => { e.preventDefault(); if (!mismatch && !tooShort) change.mutate({ current: hasPassword ? current : undefined, next }); }} className="space-y-4">
      <div><h2 className="text-lg font-extrabold">{hasPassword ? "Change password" : "Set a password"}</h2><p className="text-sm text-muted">Use at least {PASSWORD_MIN} characters. A phrase is easier to remember.</p></div>
      {hasPassword && <div><label htmlFor="current" className={label}>Current password</label><PasswordInput id="current" value={current} onChange={setCurrent} placeholder="Your current password" autoComplete="current-password" /></div>}
      <div><label htmlFor="next" className={label}>New password</label><PasswordInput id="next" value={next} onChange={setNext} placeholder={`At least ${PASSWORD_MIN} characters`} autoComplete="new-password" />{tooShort && <p className="mt-1.5 px-1 text-xs text-danger">Use at least {PASSWORD_MIN} characters.</p>}</div>
      <div><label htmlFor="repeat" className={label}>Repeat new password</label><PasswordInput id="repeat" value={repeat} onChange={setRepeat} placeholder="Type it again" autoComplete="new-password" />{mismatch && <p className="mt-1.5 px-1 text-xs text-danger">The passwords don’t match.</p>}</div>
      {change.error && <p role="alert" className="text-sm text-danger">{change.error.message}</p>}
      <div className="flex items-center gap-4">
        <button disabled={change.isPending || !next || mismatch || tooShort || (hasPassword && !current)} className={primary}>{change.isPending ? "Updating…" : hasPassword ? "Change password" : "Set password"}</button>
        <Saved show={change.isSuccess}>Password updated</Saved>
      </div>
    </form>

    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line p-4">
      <div><div className="font-bold">Sign out</div><p className="text-sm text-muted">You can sign back in any time.</p></div>
      <button onClick={() => signOut({ callbackUrl: "/" })} className="press btn-outline flex h-11 items-center gap-2 rounded-full border-2 border-brand px-5 text-sm font-bold text-brand-text"><LogOut size={16} /> Sign out</button>
    </div>
  </div>;
}

/* ---------- Appearance ---------- */
function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), []);
  const options = [
    { id: "light", label: "Light", icon: Sun, bg: "#f1eff6", card: "#ffffff", line: "#e3ddf0" },
    { id: "dark", label: "Dark", icon: Moon, bg: "#000000", card: "#110d18", line: "#2b2338" },
    { id: "system", label: "Device", icon: Monitor, bg: "linear-gradient(90deg,#f1eff6 50%,#000000 50%)", card: "transparent", line: "#8b84a0" },
  ] as const;
  return <div>
    <p className="mb-5 text-sm text-muted">Choose how Emberly looks. Device follows your phone or computer setting.</p>
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3">
      {options.map(o => {
        const active = mounted && theme === o.id;
        return <button key={o.id} role="radio" aria-checked={active} onClick={() => setTheme(o.id)}
          className={`press rounded-[22px] border-2 p-2 text-left transition ${active ? "border-brand" : "border-line hover:border-brand/40"}`}>
          <span aria-hidden className="block h-24 overflow-hidden rounded-[16px] p-2.5" style={{ background: o.bg }}>
            <span className="block h-full rounded-[10px] border p-2" style={{ background: o.card, borderColor: o.line }}>
              <span className="mb-1.5 block h-2 w-10 rounded-full bg-[#8b2cf5]" />
              <span className="mb-1 block h-1.5 w-full rounded-full" style={{ background: o.line }} />
              <span className="block h-1.5 w-2/3 rounded-full" style={{ background: o.line }} />
            </span>
          </span>
          <span className="mt-2 flex items-center justify-between px-1.5 pb-1 text-sm font-bold"><span className="flex items-center gap-1.5"><o.icon size={15} />{o.label}</span>{active && <Check size={16} className="text-brand-text" />}</span>
        </button>;
      })}
    </div>
  </div>;
}

/* ---------- Privacy ---------- */
function PrivacySection() {
  const blocked = api.safety.blocked.useQuery();
  const block = api.safety.block.useMutation({ onSuccess: () => blocked.refetch() });
  return <div className="space-y-6">
    <div className="rounded-[20px] bg-raised p-4 text-sm text-muted">Blocked players can’t message you, follow you or see you in suggestions. They aren’t told that you blocked them. To report someone, open their profile and tap ⋯.</div>
    <div>
      <h2 className="mb-3 text-lg font-extrabold">Blocked accounts</h2>
      {blocked.isLoading ? <div role="status" aria-label="Loading" className="h-16 animate-pulse rounded-[20px] bg-raised" />
        : blocked.isError ? <p role="alert" className="text-sm text-danger">Could not load blocked accounts. <button onClick={() => blocked.refetch()} className="font-bold underline">Try again</button></p>
        : !blocked.data?.length ? <p className="rounded-[20px] border border-line p-6 text-center text-sm text-muted">You haven’t blocked anyone.</p>
        : <ul className="grid gap-2">{blocked.data.map(u => <li key={u.id} className="flex items-center gap-3 rounded-[20px] border border-line p-3">
            <Link href={`/profile/${u.id}`} className="flex min-w-0 flex-1 items-center gap-3"><Avatar name={u.name} image={u.image} size="size-10" /><span className="truncate text-sm font-bold font-name">{u.name ?? "Player"}</span></Link>
            <button onClick={() => block.mutate({ userId: u.id })} disabled={block.isPending} className="press btn-outline h-10 rounded-full border-2 border-brand px-4 text-sm font-bold text-brand-text disabled:opacity-50">Unblock</button>
          </li>)}</ul>}
    </div>
  </div>;
}

/* ---------- Delete account ---------- */
function DeleteSection({ hasPassword }: { hasPassword: boolean }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const del = api.user.deleteAccount.useMutation({ onSuccess: () => signOut({ callbackUrl: "/" }) });
  const ready = confirm === "DELETE" && (!hasPassword || password.length > 0);
  return <form onSubmit={e => { e.preventDefault(); if (ready) del.mutate({ password: hasPassword ? password : undefined, confirm: "DELETE" }); }} className="space-y-5">
    <div className="rounded-[20px] border border-danger/40 bg-danger/5 p-4 text-sm">
      <p className="font-bold text-danger">This can’t be undone.</p>
      <p className="mt-1 text-muted">Your profile, clips, comments, flames, chats, team posts and followers are deleted right away. Discord servers you shared stay listed without your name.</p>
    </div>
    {hasPassword && <div><label htmlFor="del-password" className={label}>Your password</label><PasswordInput id="del-password" value={password} onChange={setPassword} placeholder="Confirm it’s you" autoComplete="current-password" /></div>}
    <div><label htmlFor="del-confirm" className={label}>Type DELETE to confirm</label><input id="del-confirm" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" placeholder="DELETE" className={field} /></div>
    {del.error && <p role="alert" className="text-sm text-danger">{del.error.message}</p>}
    <button disabled={!ready || del.isPending} className="press h-12 rounded-full bg-danger px-6 text-sm font-bold text-bg transition hover:opacity-90 disabled:opacity-40">{del.isPending ? "Deleting…" : "Delete my account"}</button>
  </form>;
}
