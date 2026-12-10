"use client";

import { useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { ClipCard } from "@/components/clip-card";
import { PageTitle, SelectGame } from "@/components/ui";
import { api } from "@/trpc/react";

export default function FeedPage() {
  const [game, setGame] = useState("");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [clipGame, setClipGame] = useState("");
  const games = api.game.all.useQuery();
  const feed = api.clip.feed.useQuery({ game: game || undefined });
  const utils = api.useUtils();
  const create = api.clip.create.useMutation({
    onSuccess: () => {
      utils.clip.feed.invalidate();
      setOpen(false);
      setTitle("");
      setUrl("");
    },
  });

  return <>
    <PageTitle eyebrow="Your community feed" title="The good plays." description="Fresh highlights from the games you love.">
      <SelectGame games={games.data ?? []} value={game} onChange={setGame} />
      <button onClick={() => setOpen(!open)} className="flex h-11 items-center gap-2 rounded-xl bg-violet-500 px-3 text-sm font-bold text-white shadow-lg shadow-violet-950/25 transition hover:bg-violet-400 sm:px-4">
        <Plus size={16} /><span className="hidden sm:inline">Share a clip</span><span className="sm:hidden">Share</span>
      </button>
    </PageTitle>

    <section aria-label="Game catalog" className="mx-auto mb-6 max-w-3xl">
      {games.isLoading ? <div className="h-9 animate-pulse rounded-xl bg-white/[.03]" />
        : games.isError ? <p role="alert" className="text-xs text-rose-300">Could not load games. <button onClick={() => games.refetch()} className="font-bold underline">Try again</button></p>
        : !games.data?.length ? <p className="text-xs text-zinc-500">The game catalog is empty for now.</p>
        : <div className="flex gap-2 overflow-x-auto pb-1">{games.data.map(g => <button key={g.slug} onClick={() => setGame(game === g.slug ? "" : g.slug)} aria-pressed={game === g.slug} className={`h-9 shrink-0 rounded-xl border px-3.5 text-xs font-bold transition ${game === g.slug ? "border-violet-400/50 bg-violet-500/15 text-violet-200" : "border-white/[.08] bg-white/[.02] text-zinc-400 hover:text-zinc-200"}`}>{g.name}</button>)}</div>}
    </section>

    {open && <form onSubmit={e => { e.preventDefault(); create.mutate({ title, url, game: clipGame }); }} className="mx-auto mb-6 grid max-w-3xl gap-3 rounded-[22px] border border-violet-300/[.16] bg-[#12111b] p-4 shadow-xl shadow-black/20 sm:grid-cols-[1fr_1.5fr_1fr_auto] sm:p-5">
      <input required minLength={3} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder="Clip title" className="h-11 rounded-xl border border-white/[.08] bg-black/20 px-3 text-sm outline-none transition placeholder:text-zinc-600 focus:border-violet-400/50" />
      <input required type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="YouTube, Twitch, or Kick URL" className="h-11 rounded-xl border border-white/[.08] bg-black/20 px-3 text-sm outline-none transition placeholder:text-zinc-600 focus:border-violet-400/50" />
      <select required value={clipGame} onChange={e => setClipGame(e.target.value)} className="h-11 rounded-xl border border-white/[.08] bg-[#12121b] px-3 text-sm outline-none focus:border-violet-400/50">
        <option value="">Choose a game</option>{games.data?.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}
      </select>
      <button disabled={create.isPending || !clipGame} className="h-11 rounded-xl bg-white px-4 text-sm font-bold text-zinc-950 transition hover:bg-violet-100 disabled:opacity-50">{create.isPending ? "Sharing..." : "Share clip"}</button>
      {create.error && <p role="alert" className="text-xs text-rose-300 sm:col-span-4">{create.error.message}</p>}
    </form>}

    <div className="mx-auto grid max-w-3xl gap-5">
      {feed.isLoading ? <div role="status" aria-label="Loading clips" className="h-72 animate-pulse rounded-[22px] border border-white/[.04] bg-white/[.025]" />
        : feed.isError ? <div role="alert" className="rounded-[22px] border border-rose-400/20 bg-rose-400/[.04] px-6 py-12 text-center text-sm text-zinc-300">Could not load clips. <button onClick={() => feed.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>
        : feed.data?.length ? feed.data.map(clip => <ClipCard key={clip.id} clip={clip} />) :
        <div className="rounded-[22px] border border-dashed border-white/[.11] bg-white/[.015] px-6 py-16 text-center sm:py-20">
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl border border-violet-300/[.13] bg-violet-400/[.07] text-violet-300"><Sparkles size={21} /></div>
          <h2 className="text-lg font-bold tracking-tight">It is quiet out here</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-500">{game ? "No clips for this game yet." : "There are no clips yet. Share a favorite play to kick off the community feed."}</p>
          {!game && <button onClick={() => setOpen(true)} className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl border border-white/[.09] bg-white/[.04] px-4 text-xs font-bold text-zinc-200 transition hover:border-violet-300/30 hover:bg-violet-400/[.08]"><Plus size={14} /> Share the first clip</button>}
        </div>}
    </div>
  </>;
}
