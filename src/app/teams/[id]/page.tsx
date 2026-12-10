"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Check, Users, X } from "lucide-react";
import { api } from "@/trpc/react";
import { Avatar, GameTag } from "@/components/ui";

export default function TeamPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const signedIn = useSession().status === "authenticated";
  const post = api.team.get.useQuery({ id }, { retry: false });
  const utils = api.useUtils();
  const refresh = () => Promise.all([post.refetch(), utils.team.list.invalidate()]);
  const join = api.team.request.useMutation({ onSuccess: ({ conversationId }) => router.push(`/messages/${conversationId}`) });
  const respond = api.team.respond.useMutation({ onSuccess: refresh });
  const close = api.team.close.useMutation({ onSuccess: refresh });

  if (post.isLoading) return <div role="status" aria-label="Loading team" className="mx-auto h-64 max-w-2xl animate-pulse rounded-2xl bg-white/[.03]" />;
  if (post.error?.data?.code === "NOT_FOUND") return <div className="py-24 text-center"><h1 className="text-xl font-bold">Team not found</h1><Link href="/teams" className="mt-3 inline-block text-sm text-violet-300">Back to teams</Link></div>;
  if (!post.data) return <div role="alert" className="py-24 text-center text-sm text-zinc-300">Could not load this team. <button onClick={() => post.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>;

  const p = post.data;
  const accepted = p.members.filter(m => m.status === "accepted");
  const pending = p.members.filter(m => m.status === "pending");
  const error = join.error ?? respond.error ?? close.error;

  return <div className="mx-auto max-w-2xl">
    <Link href="/teams" className="mb-5 inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-white"><ArrowLeft size={14} /> All teams</Link>
    <article className="rounded-2xl border border-white/[.08] bg-[#11111a] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3"><h1 className="text-2xl font-black leading-tight">{p.title}</h1><GameTag>{p.game.name}</GameTag></div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">{p.platform && <span>Platform: <b>{p.platform}</b></span>}{p.region && <span>Region: <b>{p.region}</b></span>}{p.rank && <span>Rank: <b>{p.rank}</b></span>}</div>
      {p.description && <p className="mt-4 whitespace-pre-line text-sm leading-6 text-zinc-300">{p.description}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[.06] pt-4 text-sm">
        <Link href={`/profile/${p.author.id}`} className="flex items-center gap-2"><Avatar name={p.author.name} image={p.author.image} size="size-8" /><span className="font-semibold">{p.author.name ?? "Player"}</span></Link>
        <span className={`flex items-center gap-1 font-bold ${p.freeSlots > 0 && p.isOpen ? "text-emerald-300" : "text-zinc-500"}`}><Users size={15} />{!p.isOpen ? "Closed" : p.freeSlots > 0 ? `${p.freeSlots} of ${p.slots} spots free` : "Full"}</span>
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">{p.isOpen ? `Open until ${new Date(p.expiresAt).toLocaleDateString()}` : "This post is no longer accepting players."}</p>

      {!p.isAuthor && <div className="mt-5">
        {p.myStatus === "accepted" ? <p role="status" className="rounded-xl bg-emerald-400/10 p-3 text-sm text-emerald-200">You’re in this team! 🎮</p>
          : p.myStatus === "declined" ? <p role="status" className="rounded-xl bg-white/[.04] p-3 text-sm text-zinc-400">The author declined your request.</p>
          : p.isOpen && p.freeSlots > 0 && <button onClick={() => signedIn ? join.mutate({ id }) : router.push(`/login?callbackUrl=/teams/${id}`)} disabled={join.isPending} className="h-12 w-full rounded-xl bg-violet-500 text-sm font-bold hover:bg-violet-400 disabled:opacity-60">{join.isPending ? "Sending…" : p.myStatus === "pending" ? "Request sent — open chat" : "I want to join"}</button>}
      </div>}
      {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error.message}</p>}
    </article>

    <section aria-labelledby="team-members" className="mt-6">
      <h2 id="team-members" className="mb-3 text-sm font-black uppercase tracking-widest text-zinc-500">Team ({accepted.length + 1}/{p.slots + 1})</h2>
      <ul className="space-y-2">
        <li className="flex items-center gap-3 rounded-xl border border-white/[.06] p-3"><Avatar name={p.author.name} image={p.author.image} size="size-8" /><span className="flex-1 text-sm font-semibold">{p.author.name ?? "Player"}</span><span className="text-[11px] text-zinc-500">Host</span></li>
        {accepted.map(m => <li key={m.user.id}><Link href={`/profile/${m.user.id}`} className="flex items-center gap-3 rounded-xl border border-white/[.06] p-3 hover:bg-white/[.03]"><Avatar name={m.user.name} image={m.user.image} size="size-8" /><span className="text-sm font-semibold">{m.user.name ?? "Player"}</span></Link></li>)}
      </ul>
    </section>

    {p.isAuthor && <section aria-labelledby="team-requests" className="mt-6">
      <h2 id="team-requests" className="mb-3 text-sm font-black uppercase tracking-widest text-zinc-500">Requests ({pending.length})</h2>
      {!pending.length ? <p className="text-sm text-zinc-500">No pending requests. Players who ask to join will show up here and message you.</p>
        : <ul className="space-y-2">{pending.map(m => <li key={m.user.id} className="flex items-center gap-3 rounded-xl border border-violet-400/20 bg-violet-500/[.04] p-3">
            <Link href={`/profile/${m.user.id}`} className="flex flex-1 items-center gap-3"><Avatar name={m.user.name} image={m.user.image} size="size-8" /><span className="text-sm font-semibold">{m.user.name ?? "Player"}</span></Link>
            <button onClick={() => respond.mutate({ id, userId: m.user.id, accept: true })} disabled={respond.isPending || p.freeSlots <= 0} aria-label={`Accept ${m.user.name ?? "player"}`} className="grid size-9 place-items-center rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-40"><Check size={16} /></button>
            <button onClick={() => respond.mutate({ id, userId: m.user.id, accept: false })} disabled={respond.isPending} aria-label={`Decline ${m.user.name ?? "player"}`} className="grid size-9 place-items-center rounded-lg bg-white/[.06] text-zinc-400 hover:text-rose-300"><X size={16} /></button>
          </li>)}</ul>}
      {p.isOpen && <button onClick={() => { if (confirm("Close this post? It will stop accepting players.")) close.mutate({ id }); }} disabled={close.isPending} className="mt-5 text-xs font-semibold text-zinc-500 underline hover:text-rose-300">Close post</button>}
    </section>}
  </div>;
}
