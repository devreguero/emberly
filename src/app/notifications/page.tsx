"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Bell, Check, Heart, MessageCircle, Swords, Trophy, UserPlus } from "lucide-react";
import { useSession } from "next-auth/react";
import { api } from "@/trpc/react";
import { Avatar, PageTitle } from "@/components/ui";

const icons = { follow: UserPlus, like: Heart, comment: MessageCircle, top: Trophy, team_request: Swords, team_accepted: Check } as const;

export default function NotificationsPage() {
  const { status } = useSession();
  const list = api.notification.list.useQuery(undefined, { enabled: status === "authenticated" });
  const utils = api.useUtils();
  const readAll = api.notification.readAll.useMutation({ onSuccess: () => utils.notification.unreadCount.invalidate() });
  const hasUnread = list.data?.some(n => !n.readAt);
  // Opening the page marks everything as read (the list keeps showing which ones were new).
  useEffect(() => { if (hasUnread) readAll.mutate(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [hasUnread]);

  if (status === "unauthenticated") return <div className="py-24 text-center text-sm text-zinc-300"><Link href="/login?callbackUrl=/notifications" className="font-bold text-violet-300 underline">Sign in</Link> to see your notifications.</div>;

  return <>
    <PageTitle eyebrow="Activity" title="Notifications" description="Follows, likes, comments, Top entries and team requests." />
    <div className="mx-auto max-w-2xl">
      {status === "loading" || list.isLoading ? <div role="status" aria-label="Loading notifications" className="h-48 animate-pulse rounded-2xl bg-white/[.03]" />
        : list.isError ? <div role="alert" className="py-12 text-center text-sm text-zinc-300">Could not load notifications. <button onClick={() => list.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>
        : !list.data?.length ? <div className="rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center"><Bell className="mx-auto mb-4 text-violet-300" /><h2 className="font-bold">Nothing here yet</h2><p className="mt-2 text-sm text-zinc-500">Share clips and follow players to get things going.</p></div>
        : <ul className="divide-y divide-white/[.06] overflow-hidden rounded-2xl border border-white/[.08] bg-[#11111a]">{list.data.map(n => {
            const Icon = icons[n.type as keyof typeof icons] ?? Bell;
            const who = n.actor?.name ?? "Someone";
            const clip = n.clip ? `“${n.clip.title}”` : "your clip";
            const text = n.type === "follow" ? `${who} started following you`
              : n.type === "like" ? `${who} liked ${clip}`
              : n.type === "comment" ? `${who} commented on ${clip}`
              : n.type === "team_request" ? `${who} wants to join “${n.teamPost?.title ?? "your team"}”`
              : n.type === "team_accepted" ? `${who} accepted you into “${n.teamPost?.title ?? "their team"}” 🎮`
              : `${clip} is in this week’s Top 5 for ${n.clip?.game.name ?? "its game"}! 🏆`;
            const href = n.type === "follow" && n.actor ? `/profile/${n.actor.id}` : n.type === "top" ? "/top" : n.teamPost ? `/teams/${n.teamPost.id}` : "/";
            return <li key={n.id}><Link href={href} className={`flex items-center gap-3 p-4 hover:bg-white/[.03] ${n.readAt ? "" : "bg-violet-500/[.06]"}`}>
              {n.actor ? <Avatar name={n.actor.name} image={n.actor.image} size="size-10" /> : <span className="grid size-10 place-items-center rounded-full bg-violet-500/20 text-violet-300"><Icon size={18} /></span>}
              <div className="min-w-0 flex-1"><p className="text-sm">{text}</p><p className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-500"><Icon size={11} />{new Date(n.createdAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}</p></div>
              {!n.readAt && <span aria-label="New" className="size-2 rounded-full bg-violet-400" />}
            </Link></li>;
          })}</ul>}
    </div>
  </>;
}
