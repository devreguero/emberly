"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Check, Clapperboard, Flame, MessageCircle, MoreHorizontal, Pencil, Plus, Settings, Share2, UserPlus, Users } from "lucide-react";
import { SafetyActions } from "@/components/safety-actions";
import { api } from "@/trpc/react";
import { Avatar, GameTag } from "@/components/ui";
import { ClipCard } from "@/components/clip-card";

type List = "followers" | "following";

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const me = useSession().data?.user?.id;
  const [list, setList] = useState<List | null>(null);
  const [safety, setSafety] = useState(false);
  const [copied, setCopied] = useState(false);
  const share = () => navigator.clipboard.writeText(window.location.href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {});
  const profile = api.user.profile.useQuery({ id }, { retry: false });
  const people = api.user.follows.useQuery({ id, list: list ?? "followers" }, { enabled: list !== null });
  const utils = api.useUtils();
  const follow = api.user.follow.useMutation({ onSuccess: () => Promise.all([profile.refetch(), utils.user.follows.invalidate()]) });
  const router = useRouter();
  const openChat = api.chat.open.useMutation({ onSuccess: ({ id: chatId }) => router.push(`/messages/${chatId}`) });

  if (profile.isLoading) return <div role="status" aria-label="Loading profile" className="mx-auto max-w-[620px]"><div className="h-52 animate-pulse rounded-[36px] bg-surface" /></div>;
  if (profile.error?.data?.code !== "NOT_FOUND" && profile.isError) return <div role="alert" className="py-24 text-center text-sm text-fg">Could not load this profile. <button onClick={() => profile.refetch()} className="font-bold text-brand-text underline">Try again</button></div>;
  if (!profile.data) return <div className="py-24 text-center"><h1 className="text-xl font-bold">Player not found</h1><Link href="/explore" className="mt-3 inline-block text-sm text-brand-text">Back to explore</Link></div>;

  const p = profile.data;
  const isMe = me === p.id;
  const following = Boolean(p.followers?.length);
  const flames = p.clips.reduce((n, c) => n + c.likes, 0);
  const stat = (Icon: typeof Flame, value: number, label: string, key?: List) => {
    const body = <><Icon size={19} className="mx-auto mb-1.5 text-muted" /><b className="block text-xl font-extrabold leading-tight">{compact(value)}</b><span className="text-xs text-muted">{label}</span></>;
    return key
      ? <button onClick={() => setList(list === key ? null : key)} aria-expanded={list === key} className={`py-1 transition hover:text-brand-text ${list === key ? "text-brand-text" : ""}`}>{body}</button>
      : <div className="py-1">{body}</div>;
  };
  const circle = "grid size-12 place-items-center rounded-full border border-line bg-surface text-fg transition hover:bg-raised";

  return <div className="mx-auto max-w-[620px]">
    <section className="text-center">
      {/* Cover: the player's own avatar, blurred and tinted purple. */}
      <div className="relative -mx-4 -mt-2 h-44 overflow-hidden rounded-b-[36px] bg-brand sm:mx-0 sm:mt-0 sm:h-52 sm:rounded-[36px]">
        <img src={p.image ?? `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(p.name ?? "player")}`} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-60 blur-2xl" />
        <div className="absolute inset-0 bg-brand/45 mix-blend-multiply" />
      </div>

      <div className="relative -mt-12 flex items-end justify-center gap-6">
        <button onClick={share} aria-label="Copy profile link" title="Copy profile link" className={`${circle} mb-1`}>{copied ? <Check size={19} className="text-success" /> : <Share2 size={19} />}</button>
        <div className="rounded-full border-[5px] border-bg"><Avatar name={p.name} image={p.image} size="size-24" /></div>
        {isMe
          ? <Link href="/profile/edit" aria-label="Edit profile" title="Edit profile" className={`${circle} mb-1`}><Settings size={19} /></Link>
          : <button onClick={() => me ? setSafety(!safety) : router.push(`/login?callbackUrl=/profile/${p.id}`)} aria-expanded={safety} aria-label="Block or report" title="Block or report" className={`${circle} mb-1`}><MoreHorizontal size={19} /></button>}
      </div>

      {p.games.length > 0 && <div className="mt-4 flex flex-wrap justify-center gap-2">{p.games.slice(0, 3).map(({ game }) => <GameTag key={game.slug} slug={game.slug}>{game.name}</GameTag>)}{p.games.length > 3 && <GameTag>+{p.games.length - 3}</GameTag>}</div>}
      <p className="mt-3 text-sm text-muted">Member since {new Date(p.createdAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</p>
      <h1 className="mt-1 text-[1.9rem] font-extrabold leading-tight tracking-[-.03em]">{p.name ?? "Player"}</h1>
      <p className="mx-auto mt-1.5 max-w-md whitespace-pre-line text-sm text-muted">{p.bio || (isMe ? "Add a bio so people know what you play." : "No bio yet. Just here to play.")}</p>

      <div className="mt-6 grid grid-cols-4 divide-x divide-line">
        {stat(Clapperboard, p.clips.length, "Clips")}
        {stat(Users, p._count.followers, "Followers", "followers")}
        {stat(UserPlus, p._count.following, "Following", "following")}
        {stat(Flame, flames, "Flames")}
      </div>

      {list && <div className="mt-4 rounded-[28px] bg-surface p-4 text-left">
        <h2 className="mb-2 font-extrabold">{list === "followers" ? "Followers" : "Following"}</h2>
        {people.isLoading ? <p role="status" className="text-sm text-muted">Loading…</p>
          : people.isError ? <p role="alert" className="text-sm text-danger">Could not load this list. <button onClick={() => people.refetch()} className="font-bold underline">Try again</button></p>
          : !people.data?.length ? <p className="text-sm text-muted">{list === "followers" ? "No followers yet." : "Not following anyone yet."}</p>
          : <ul className="grid gap-1 sm:grid-cols-2">{people.data.map(u => <li key={u.id}><Link href={`/profile/${u.id}`} onClick={() => setList(null)} className="flex items-center gap-2.5 rounded-full p-1.5 pr-3 hover:bg-raised press"><Avatar name={u.name} image={u.image} size="size-9" /><span className="truncate text-sm font-semibold">{u.name ?? "Player"}</span></Link></li>)}</ul>}
      </div>}

      {!isMe && !p.blockedByMe && <div className="mt-6 grid grid-cols-2 gap-3">
        <button onClick={() => follow.mutate({ userId: p.id })} disabled={follow.isPending} aria-pressed={following} className={`flex h-12 items-center justify-center gap-2 rounded-full text-sm font-bold transition disabled:opacity-60 ${following ? "bg-raised text-fg" : "bg-brand text-brand-fg hover:bg-brand-hover"} press btn-primary`}>{following ? <><Check size={17} /> Following</> : <>Follow <Plus size={17} /></>}</button>
        <button onClick={() => me ? openChat.mutate({ userId: p.id }) : router.push(`/login?callbackUrl=/profile/${p.id}`)} disabled={openChat.isPending} className="flex h-12 items-center justify-center gap-2 rounded-full border-2 border-brand text-sm font-bold text-brand-text transition press btn-outline">Chat <MessageCircle size={17} /></button>
      </div>}
      {isMe && <Link href="/profile/edit" className="mt-6 flex h-12 items-center justify-center gap-2 rounded-full border-2 border-brand text-sm font-bold text-brand-text transition press btn-outline"><Pencil size={16} /> Edit profile</Link>}
      {(follow.error ?? openChat.error) && <p role="alert" className="mt-3 text-sm text-danger">{(follow.error ?? openChat.error)?.message}</p>}
      {me && !isMe && (safety || p.blockedByMe) && <div className="mt-4 flex flex-col items-center">{p.blockedByMe && <p className="mb-1 text-sm text-muted">You blocked this player.</p>}<SafetyActions userId={p.id} name={p.name ?? "this player"} blocked={p.blockedByMe} onChange={() => profile.refetch()} /></div>}
    </section>

    <h2 className="mb-4 mt-10 text-xl font-extrabold tracking-tight">All clips</h2>
    {p.clips.length
      ? <div className="grid gap-5">{p.clips.map(clip => <ClipCard key={clip.id} clip={{ ...clip, user: { id: p.id, name: p.name, image: p.image } }} />)}</div>
      : <div className="rounded-[28px] bg-surface py-14 text-center text-sm text-muted">{isMe ? <>You haven’t shared any clips yet. <Link href="/" className="font-bold text-brand-text">Share one from the feed</Link></> : "No clips shared yet."}</div>}
  </div>;
}

const compact = (n: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
