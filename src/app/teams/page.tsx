"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Plus, Swords, Users } from "lucide-react";
import { api } from "@/trpc/react";
import { Avatar, GameTag, PageTitle, SelectGame } from "@/components/ui";
import { PLATFORMS, REGIONS } from "@/team-options";

type Platform = (typeof PLATFORMS)[number];
type Region = (typeof REGIONS)[number];
const field = "h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm outline-none focus:border-violet-400/50";
const select = `${field} bg-[#12121b]`;

export default function TeamsPage() {
  const router = useRouter();
  const signedIn = useSession().status === "authenticated";
  const [game, setGame] = useState("");
  const [platform, setPlatform] = useState<Platform | "">("");
  const [region, setRegion] = useState<Region | "">("");
  const [creating, setCreating] = useState(false);
  const games = api.game.all.useQuery();
  const posts = api.team.list.useQuery({ game: game || undefined, platform: platform || undefined, region: region || undefined });

  return <>
    <PageTitle eyebrow="Looking for group" title="Find your team." description="Post what you’re looking for or join a squad for the game you want to play.">
      <button onClick={() => signedIn ? setCreating(!creating) : router.push("/login?callbackUrl=/teams")} aria-expanded={creating} className="flex h-11 items-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-bold text-white hover:bg-violet-400"><Plus size={16} /> Post</button>
    </PageTitle>

    {creating && <CreatePost games={games.data ?? []} onDone={id => router.push(`/teams/${id}`)} />}

    <div role="group" aria-label="Filters" className="mb-5 grid gap-2 sm:grid-cols-3">
      <SelectGame games={games.data ?? []} value={game} onChange={setGame} />
      <select aria-label="Filter by platform" value={platform} onChange={e => setPlatform(e.target.value as Platform | "")} className={select}><option value="">All platforms</option>{PLATFORMS.map(p => <option key={p}>{p}</option>)}</select>
      <select aria-label="Filter by region" value={region} onChange={e => setRegion(e.target.value as Region | "")} className={select}><option value="">All regions</option>{REGIONS.map(r => <option key={r}>{r}</option>)}</select>
    </div>

    {posts.isLoading ? <div role="status" aria-label="Loading teams" className="h-40 animate-pulse rounded-2xl bg-white/[.03]" />
      : posts.isError ? <div role="alert" className="rounded-2xl border border-rose-400/20 bg-rose-400/[.04] px-6 py-12 text-center text-sm text-zinc-300">Could not load teams. <button onClick={() => posts.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>
      : !posts.data?.length ? <div className="rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center"><Swords className="mx-auto mb-4 text-violet-300" /><h2 className="font-bold">No open teams{game || platform || region ? " for these filters" : " yet"}</h2><p className="mt-2 text-sm text-zinc-500">Be the first: post what you’re looking for.</p></div>
      : <ul className="grid gap-3 sm:grid-cols-2">{posts.data.map(p => <li key={p.id}><Link href={`/teams/${p.id}`} className="block h-full rounded-2xl border border-white/[.08] bg-[#11111a] p-4 transition hover:border-violet-400/25">
          <div className="flex items-start justify-between gap-3"><h2 className="font-bold leading-tight">{p.title}</h2><GameTag>{p.game.name}</GameTag></div>
          {p.description && <p className="mt-2 line-clamp-2 text-sm text-zinc-400">{p.description}</p>}
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-500">{[p.platform, p.region, p.rank].filter(Boolean).map(t => <span key={t}>{t}</span>)}</div>
          <div className="mt-3 flex items-center justify-between border-t border-white/[.06] pt-3 text-xs">
            <span className="flex items-center gap-2"><Avatar name={p.author.name} image={p.author.image} size="size-6" /><span className="text-zinc-400">{p.author.name ?? "Player"}</span></span>
            <span className={`flex items-center gap-1 font-bold ${p.freeSlots > 0 ? "text-emerald-300" : "text-zinc-500"}`}><Users size={13} />{p.freeSlots > 0 ? `${p.freeSlots} of ${p.slots} free` : "Full"}</span>
          </div>
          {p.myStatus && <p className="mt-2 text-[11px] font-semibold text-violet-300">{p.myStatus === "pending" ? "Request sent" : p.myStatus === "accepted" ? "You’re in this team" : "Request declined"}</p>}
        </Link></li>)}</ul>}
  </>;
}

function CreatePost({ games, onDone }: { games: { slug: string; name: string }[]; onDone: (id: string) => void }) {
  const [form, setForm] = useState({ game: "", title: "", description: "", platform: "" as Platform | "", region: "" as Region | "", rank: "", slots: 3 });
  const set = (patch: Partial<typeof form>) => setForm(f => ({ ...f, ...patch }));
  const create = api.team.create.useMutation({ onSuccess: ({ id }) => onDone(id) });
  return <form onSubmit={e => { e.preventDefault(); create.mutate({ ...form, platform: form.platform || undefined, region: form.region || undefined, description: form.description || undefined, rank: form.rank || undefined }); }} className="mb-6 grid gap-3 rounded-2xl border border-violet-400/20 bg-violet-500/[.05] p-4 sm:grid-cols-2">
    <select aria-label="Game" required value={form.game} onChange={e => set({ game: e.target.value })} className={select}><option value="">Choose a game</option>{games.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}</select>
    <input aria-label="Title" required minLength={3} maxLength={80} value={form.title} onChange={e => set({ title: e.target.value })} placeholder="e.g. Ranked duo, Gold–Plat, evenings" className={field} />
    <textarea aria-label="Description (optional)" maxLength={500} rows={2} value={form.description} onChange={e => set({ description: e.target.value })} placeholder="What are you looking for? Mic, schedule, roles…" className={`${field} h-auto py-2.5 sm:col-span-2`} />
    <select aria-label="Platform" value={form.platform} onChange={e => set({ platform: e.target.value as Platform | "" })} className={select}><option value="">Any platform</option>{PLATFORMS.map(p => <option key={p}>{p}</option>)}</select>
    <select aria-label="Region" value={form.region} onChange={e => set({ region: e.target.value as Region | "" })} className={select}><option value="">Any region</option>{REGIONS.map(r => <option key={r}>{r}</option>)}</select>
    <input aria-label="Rank or level (optional)" maxLength={30} value={form.rank} onChange={e => set({ rank: e.target.value })} placeholder="Rank or level (optional)" className={field} />
    <label className="flex items-center gap-3 text-sm text-zinc-400">Players needed
      <input type="number" min={1} max={9} required value={form.slots} onChange={e => set({ slots: Number(e.target.value) })} className={`${field} w-20`} />
    </label>
    {create.error && <p role="alert" className="text-xs text-rose-300 sm:col-span-2">{create.error.message}</p>}
    <button disabled={create.isPending} className="h-11 rounded-xl bg-white text-sm font-bold text-zinc-950 disabled:opacity-50 sm:col-span-2">{create.isPending ? "Posting…" : "Post — visible for 7 days"}</button>
  </form>;
}
