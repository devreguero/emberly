"use client";

import { useState } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import { ClipCard } from "@/components/clip-card";
import { FeedTabs, GameStories } from "@/components/ui";
import { api } from "@/trpc/react";

const field = "h-12 rounded-full border border-line bg-raised px-5 text-sm outline-none transition placeholder:text-faint focus:border-brand";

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
  const gameName = games.data?.find(g => g.slug === game)?.name;

  return <div className="mx-auto max-w-[620px]">
    <div className="mb-5 flex items-center justify-between gap-3">
      <FeedTabs active="latest" />
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-bold text-brand-fg transition hover:bg-brand-hover press btn-primary">
        {open ? <X size={17} /> : <Plus size={17} />}{open ? "Close" : "Share a clip"}
      </button>
    </div>

    {games.isLoading ? <div className="mb-6 h-24 animate-pulse rounded-[28px] bg-surface" />
      : games.isError ? <p role="alert" className="mb-6 text-sm text-danger">Could not load games. <button onClick={() => games.refetch()} className="font-bold underline">Try again</button></p>
      : <GameStories games={games.data ?? []} value={game} onChange={setGame} />}

    {open && <form onSubmit={e => { e.preventDefault(); create.mutate({ title, url, game: clipGame }); }} className="mb-6 grid gap-3 rounded-[28px] bg-surface p-5">
      <h2 className="text-lg font-extrabold tracking-tight">Share a clip</h2>
      <input required minLength={3} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder="What happened in the clip?" className={field} />
      <input required type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="YouTube, Twitch or Kick link" className={field} />
      <select required value={clipGame} onChange={e => setClipGame(e.target.value)} className={field}>
        <option value="">Choose a game</option>{games.data?.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}
      </select>
      <button disabled={create.isPending || !clipGame} className="h-12 rounded-full bg-brand text-sm font-bold text-brand-fg transition hover:bg-brand-hover disabled:opacity-50 press btn-primary">{create.isPending ? "Sharing…" : "Share clip"}</button>
      {create.error && <p role="alert" className="text-sm text-danger">{create.error.message}</p>}
    </form>}

    {gameName && <div className="mb-4 flex items-center gap-2 text-sm text-muted">
      Showing <button onClick={() => setGame("")} aria-label={`Clear filter: ${gameName}`} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand/10 pl-3 pr-2 font-bold text-brand-text">{gameName}<X size={14} /></button>
    </div>}

    <div className="grid gap-4 sm:gap-6">
      {feed.isLoading ? <div role="status" aria-label="Loading clips" className="h-96 animate-pulse bg-surface rounded-[28px]" />
        : feed.isError ? <div role="alert" className="bg-surface px-6 py-12 text-center text-sm rounded-[28px]">Could not load clips. <button onClick={() => feed.refetch()} className="font-bold text-brand-text underline">Try again</button></div>
        : feed.data?.length ? feed.data.map(clip => <ClipCard key={clip.id} clip={clip} />)
        : <div className="bg-surface px-6 py-16 text-center rounded-[28px]">
            <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-brand/10 text-brand-text"><Sparkles size={24} /></div>
            <h2 className="text-xl font-extrabold tracking-tight">No clips yet</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{game ? "Nobody has shared a clip of this game yet." : "Share a favorite play to start the feed."}</p>
            <button onClick={() => setOpen(true)} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border-2 border-brand px-5 text-sm font-bold text-brand-text transition press btn-outline"><Plus size={16} /> Share the first clip</button>
          </div>}
    </div>
  </div>;
}
