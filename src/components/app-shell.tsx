"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Compass, Gamepad2, LogIn, MessageCircle, Send, Swords, Trophy, UserRound, Zap } from "lucide-react";
import { api } from "@/trpc/react";
import { signOut, useSession } from "next-auth/react";

const links = [
  { href: "/", label: "Feed", icon: Zap },
  { href: "/top", label: "Top", icon: Trophy },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/teams", label: "Teams", icon: Swords },
  { href: "/discords", label: "Discords", icon: MessageCircle },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data: session } = useSession();

  return (
    <div className="app-background min-h-screen text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-white/[.07] bg-[#09090f]/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="Emberly home" className="group flex items-center gap-2.5">
            <span className="brand-mark grid size-9 place-items-center rounded-xl text-white shadow-lg shadow-violet-950/50 transition-transform group-hover:rotate-[-5deg] group-hover:scale-105">
              <Gamepad2 size={19} strokeWidth={2.2} />
            </span>
            <span className="text-[19px] font-black tracking-tight">emberly<span className="text-violet-400">.</span></span>
          </Link>

          <nav aria-label="Main navigation" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-2xl border border-white/[.06] bg-white/[.025] p-1 md:flex">
            {links.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? path === "/" : path.startsWith(href);
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold transition-colors ${active ? "bg-white/[.09] text-white shadow-sm" : "text-zinc-500 hover:bg-white/[.05] hover:text-zinc-200"}`}>
                <Icon size={15} className={active ? "text-violet-300" : ""} />{label}
              </Link>;
            })}
          </nav>

          <div className="flex items-center gap-2">
            {session?.user ? <>
              <Inbox />
              <Link href={`/profile/${session.user.id}`} className="flex items-center gap-2 rounded-xl p-1.5 pr-2.5 transition hover:bg-white/[.06]">
                <img src={session.user.image ?? `https://api.dicebear.com/9.x/avataaars/svg?seed=${session.user.name}`} alt="" className="size-8 rounded-full bg-zinc-800 ring-1 ring-white/10" />
                <span className="hidden max-w-28 truncate text-sm font-semibold sm:block">{session.user.name ?? "Player"}</span>
              </Link>
              <button onClick={() => signOut()} className="hidden rounded-lg px-2 py-2 text-xs font-medium text-zinc-500 transition hover:bg-white/[.05] hover:text-zinc-200 sm:block">Sign out</button>
            </> : <Link href="/login" className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-violet-100">
              <LogIn size={15} /> Sign in
            </Link>}
          </div>
        </div>
      </header>

      <main className="relative mx-auto min-h-[calc(100vh-68px)] max-w-7xl px-4 pb-28 pt-8 sm:px-6 md:pb-12 md:pt-10">
        <div className="pointer-events-none absolute -top-20 left-1/2 -z-0 h-72 w-[min(60vw,680px)] -translate-x-1/2 rounded-full bg-violet-800/[.08] blur-[100px]" />
        <div className="relative">{children}</div>
      </main>

      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-white/[.08] bg-[#0b0b12]/90 px-2 pb-[env(safe-area-inset-bottom)] pt-2 backdrop-blur-2xl md:hidden">
        {links.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition ${active ? "text-violet-300" : "text-zinc-500"}`}>
            <Icon size={19} strokeWidth={active ? 2.4 : 1.8} />{label}
          </Link>;
        })}
        <Link href={session?.user ? `/profile/${session.user.id}` : "/login"} aria-current={path.startsWith("/profile") ? "page" : undefined} className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition ${path.startsWith("/profile") ? "text-violet-300" : "text-zinc-500"}`}>
          <UserRound size={19} />Profile
        </Link>
      </nav>
    </div>
  );
}

/** Messages and notifications icons with unread badges (polled; no realtime service). */
function Inbox() {
  const path = usePathname();
  const poll = { refetchInterval: 15_000, refetchOnWindowFocus: true };
  const messages = api.chat.unreadCount.useQuery(undefined, poll);
  const notifications = api.notification.unreadCount.useQuery(undefined, poll);
  const item = (href: string, label: string, Icon: typeof Bell, count = 0) =>
    <Link href={href} aria-label={count ? `${label} (${count} unread)` : label} aria-current={path.startsWith(href) ? "page" : undefined} className={`relative grid size-10 place-items-center rounded-xl transition hover:bg-white/[.06] ${path.startsWith(href) ? "text-violet-300" : "text-zinc-400"}`}>
      <Icon size={19} />
      {count > 0 && <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black leading-4 text-white">{count > 99 ? "99+" : count}</span>}
    </Link>;
  return <>{item("/notifications", "Notifications", Bell, notifications.data)}{item("/messages", "Messages", Send, messages.data)}</>;
}
