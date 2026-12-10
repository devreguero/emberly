"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bell, Compass, Home, LogIn, LogOut, Moon, Send, Server, Sun, Swords, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import { signOut, useSession } from "next-auth/react";
import { api } from "@/trpc/react";
import { Avatar } from "@/components/ui";

// Top lives inside the feed as a tab, so "/top" also lights up Home.
const links = [
  { href: "/", label: "Feed", icon: Home, match: (p: string) => p === "/" || p.startsWith("/top") },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/teams", label: "Teams", icon: Swords },
  { href: "/discords", label: "Discords", icon: Server },
];
const isActive = (l: { href: string; match?: (p: string) => boolean }, path: string) => l.match ? l.match(path) : path.startsWith(l.href);

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data: session } = useSession();
  const me = session?.user;
  const profileHref = me ? `/profile/${me.id}` : "/login";

  return <div className="min-h-screen bg-bg text-fg">
    <header className="sticky top-0 z-30 bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:h-[72px]">
        <Link href="/" className="font-display text-[22px] font-extrabold tracking-tight">emberly</Link>

        {/* Desktop: centered pill navigation */}
        <SlidingNav label="Main navigation" path={path} items={links} className="absolute left-1/2 hidden -translate-x-1/2 gap-1 rounded-full bg-surface p-1.5 md:flex"
          item={(l, active) => ({ className: `nav-pill press flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold ${active ? "text-brand-fg" : "text-muted"}`, children: <><l.icon size={17} strokeWidth={active ? 2.4 : 2} />{l.label}</> })} />

        <div className="flex items-center gap-1">
          <ThemeToggle />
          {me ? <>
            <Inbox />
            <Link href={profileHref} aria-label="Your profile" className="press ml-1 hidden rounded-full ring-2 ring-transparent transition hover:ring-brand md:block"><Avatar name={me.name} image={me.image} size="size-10" /></Link>
            <button onClick={() => signOut()} aria-label="Sign out" title="Sign out" className="btn-icon press grid size-10 place-items-center rounded-full text-muted hover:text-fg"><LogOut size={19} /></button>
          </> : <Link href="/login" className="ml-1 flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-sm font-bold text-brand-fg transition hover:bg-brand-hover press btn-primary"><LogIn size={16} />Sign in</Link>}
        </div>
      </div>
    </header>

    <main className="mx-auto max-w-5xl px-4 pb-28 pt-2 sm:px-6 md:pb-12 md:pt-6">{children}</main>

    {/* Mobile: floating bottom tab bar */}
    <SlidingNav label="Mobile navigation" path={path} items={[...links, { href: profileHref, label: "Profile", icon: UserRound, match: (p: string) => p.startsWith("/profile") || p === "/login" }]}
      className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-5 rounded-full border border-line bg-surface/95 p-1.5 backdrop-blur-xl md:hidden" style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      item={(l, active) => ({ "aria-label": l.label, className: `nav-pill press grid h-11 place-items-center rounded-full ${active ? "text-brand-fg" : "text-muted"}`, children: <l.icon size={21} strokeWidth={active ? 2.4 : 1.9} /> })} />
  </div>;
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), []);
  const dark = !mounted || resolvedTheme !== "light";
  return <button onClick={() => setTheme(dark ? "light" : "dark")} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} title={dark ? "Light theme" : "Dark theme"}
    className="theme-toggle btn-icon press grid size-10 place-items-center rounded-full text-muted hover:text-fg">
    {dark ? <Sun size={19} /> : <Moon size={19} />}
  </button>;
}

/** Messages and notifications with unread badges (polled; no realtime service). */
function Inbox() {
  const path = usePathname();
  const poll = { refetchInterval: 15_000, refetchOnWindowFocus: true };
  const messages = api.chat.unreadCount.useQuery(undefined, poll);
  const notifications = api.notification.unreadCount.useQuery(undefined, poll);
  const badge = (count = 0) => count > 0 && <span className={`absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full border-2 bg-heart px-1 text-[10px] font-extrabold leading-[14px] text-white border-bg`}>{count > 99 ? "99+" : count}</span>;
  const item = (href: string, label: string, Icon: typeof Bell, count = 0) => {
    const name = count ? `${label} (${count} unread)` : label;
    return <Link key={href} href={href} aria-label={name} aria-current={path.startsWith(href) ? "page" : undefined} className={`inbox-icon ${href === "/notifications" ? "inbox-bell" : "inbox-send"} press relative grid size-10 place-items-center rounded-full ${path.startsWith(href) ? "text-brand-text" : "text-fg hover:text-brand-text"}`}><Icon size={21} />{badge(count)}</Link>;
  };
  return <>{item("/notifications", "Notifications", Bell, notifications.data)}{item("/messages", "Messages", Send, messages.data)}</>;
}

type NavLink = { href: string; label: string; icon: typeof Home; match?: (p: string) => boolean };

/** Nav whose purple pill slides to the tapped item. It moves on click, before the page finishes loading. */
function SlidingNav({ label, path, items, item, className, style }: {
  label: string; path: string; items: NavLink[]; className: string; style?: React.CSSProperties;
  item: (l: NavLink, active: boolean) => { className: string; children: React.ReactNode; "aria-label"?: string };
}) {
  const ref = useRef<HTMLElement>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [box, setBox] = useState<{ left: number; width: number; animate: boolean } | null>(null);
  useEffect(() => setPending(null), [path]);
  const activeHref = pending ?? items.find(l => isActive(l, path))?.href ?? null;

  useLayoutEffect(() => {
    const nav = ref.current; if (!nav) return;
    const measure = (animate: boolean) => {
      const el = nav.querySelector<HTMLElement>("[data-active=true]");
      setBox(prev => {
        if (!el) return null;
        const next = { left: el.offsetLeft, width: el.offsetWidth };
        if (prev && prev.left === next.left && prev.width === next.width) return prev; // keep a running slide
        return { ...next, animate: animate && !!prev };
      });
    };
    measure(true);
    const ro = new ResizeObserver(() => measure(false)); ro.observe(nav);
    return () => ro.disconnect();
  }, [activeHref]);

  return <nav ref={ref} aria-label={label} className={className} style={style}>
    <span aria-hidden className="absolute inset-y-1.5 rounded-full bg-brand" style={box
      ? { left: box.left, width: box.width, opacity: 1, transition: box.animate ? "left .42s cubic-bezier(.3,1.3,.5,1), width .42s cubic-bezier(.3,1.3,.5,1)" : "none" }
      : { opacity: 0 }} />
    {items.map(l => {
      const active = activeHref === l.href;
      const { children, ...rest } = item(l, active);
      return <Link key={l.label} href={l.href} onClick={() => setPending(l.href)} data-active={active} aria-current={isActive(l, path) ? "page" : undefined} {...rest} className={`relative z-10 transition-colors duration-300 ${rest.className}`}>{children}</Link>;
    })}
  </nav>;
}
