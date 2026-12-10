"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, CalendarDays, Gamepad2, MessageCircle, Pencil } from "lucide-react";
import { SafetyActions } from "@/components/safety-actions";
import { api } from "@/trpc/react";
import { Avatar, GameTag } from "@/components/ui";
import { ClipCard } from "@/components/clip-card";

type List = "followers" | "following";

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const me = useSession().data?.user?.id;
  const [list, setList] = useState<List | null>(null);
  const profile = api.user.profile.useQuery({ id }, { retry: false });
  const people = api.user.follows.useQuery({ id, list: list ?? "followers" }, { enabled: list !== null });
  const utils = api.useUtils();
  const follow = api.user.follow.useMutation({ onSuccess: () => Promise.all([profile.refetch(), utils.user.follows.invalidate()]) });
  const router = useRouter();
  const openChat = api.chat.open.useMutation({ onSuccess: ({ id: chatId }) => router.push(`/messages/${chatId}`) });

  if (profile.isLoading) return <div role="status" aria-label="Loading profile" className="mx-auto max-w-3xl"><div className="h-44 animate-pulse rounded-3xl bg-white/[.04]" /></div>;
  if (profile.error?.data?.code !== "NOT_FOUND" && profile.isError) return <div role="alert" className="py-24 text-center text-sm text-zinc-300">Could not load this profile. <button onClick={() => profile.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>;
  if (!profile.data) return <div className="py-24 text-center"><h1 className="text-xl font-bold">Player not found</h1><Link href="/explore" className="mt-3 inline-block text-sm text-violet-300">Back to explore</Link></div>;

  const p = profile.data;
  const isMe = me === p.id;
  const following = Boolean(p.followers?.length);
  const counter = (key: List, value: number, label: string) =>
    <button onClick={() => setList(list === key ? null : key)} aria-expanded={list === key} className="hover:text-zinc-200"><b className="text-zinc-300">{value}</b> {label}</button>;

  return <div className="mx-auto max-w-4xl">
    <Link href="/explore" className="mb-5 inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-white"><ArrowLeft size={14} /> Explore players</Link>

    <section className="overflow-hidden rounded-3xl border border-white/[.08] bg-[#11111a]">
      <div className="h-28 bg-gradient-to-r from-violet-950 via-indigo-950 to-blue-950" />
      <div className="px-5 pb-6 sm:px-8">
        <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
          <Avatar name={p.name} image={p.image} size="size-20" />
          {isMe
            ? <Link href="/profile/edit" className="flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-bold hover:bg-white/[.06]"><Pencil size={14} /> Edit profile</Link>
            : !p.blockedByMe && <div className="flex gap-2">
                <button onClick={() => follow.mutate({ userId: p.id })} disabled={follow.isPending} aria-pressed={following} className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-zinc-950 hover:bg-violet-100">{following ? "Following" : "Follow"}</button>
                <button onClick={() => openChat.mutate({ userId: p.id })} disabled={openChat.isPending} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-bold hover:bg-white/[.06]"><MessageCircle size={15} /> Message</button>
              </div>}
        </div>
        <h1 className="mt-4 text-2xl font-black">{p.name ?? "Player"}</h1>
        <p className="mt-2 max-w-2xl whitespace-pre-line text-sm leading-6 text-zinc-400">{p.bio || (isMe ? "Add a bio so people know what you play." : "No bio yet. Just here to play.")}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-500">
          <span><b className="text-zinc-300">{p.clips.length}</b> clips</span>
          {counter("followers", p._count.followers, "followers")}
          {counter("following", p._count.following, "following")}
          <span className="flex items-center gap-1.5"><Gamepad2 size={14} /><b className="text-zinc-300">{p.games.length}</b> games</span>
          <span className="flex items-center gap-1.5"><CalendarDays size={14} /> Joined {new Date(p.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
        </div>
        {(follow.error ?? openChat.error) && <p role="alert" className="mt-3 text-xs text-rose-300">{(follow.error ?? openChat.error)?.message}</p>}
        {me && !isMe && <div className="mt-3">{p.blockedByMe && <p className="mb-1 text-xs text-zinc-500">You blocked this player.</p>}<SafetyActions userId={p.id} name={p.name ?? "this player"} blocked={p.blockedByMe} onChange={() => profile.refetch()} /></div>}
        <div className="mt-5 flex flex-wrap gap-2">{p.games.map(({ game, platform, level }) => <GameTag key={game.slug}>{[game.name, platform, level].filter(Boolean).join(" · ")}</GameTag>)}</div>

        {list && <div className="mt-5 border-t border-white/[.06] pt-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-zinc-500">{list === "followers" ? "Followers" : "Following"}</h2>
          {people.isLoading ? <p role="status" className="text-xs text-zinc-500">Loading…</p>
            : people.isError ? <p role="alert" className="text-xs text-rose-300">Could not load this list. <button onClick={() => people.refetch()} className="font-bold underline">Try again</button></p>
            : !people.data?.length ? <p className="text-xs text-zinc-500">{list === "followers" ? "No followers yet." : "Not following anyone yet."}</p>
            : <ul className="grid gap-2 sm:grid-cols-2">{people.data.map(u => <li key={u.id}><Link href={`/profile/${u.id}`} onClick={() => setList(null)} className="flex items-center gap-2 rounded-xl p-2 hover:bg-white/[.04]"><Avatar name={u.name} image={u.image} size="size-8" /><span className="truncate text-sm font-semibold">{u.name ?? "Player"}</span></Link></li>)}</ul>}
        </div>}
      </div>
    </section>

    <h2 className="mb-4 mt-8 text-xl font-black">Clips <span className="text-zinc-600">{p.clips.length}</span></h2>
    {p.clips.length
      ? <div className="grid gap-5 md:grid-cols-2">{p.clips.map(clip => <ClipCard key={clip.id} clip={{ ...clip, user: { id: p.id, name: p.name, image: p.image } }} />)}</div>
      : <div className="rounded-2xl border border-dashed border-white/10 py-14 text-center text-sm text-zinc-500">{isMe ? <>You haven’t shared any clips yet. <Link href="/" className="font-bold text-violet-300">Share one from the feed</Link></> : "No clips shared yet."}</div>}
  </div>;
}
