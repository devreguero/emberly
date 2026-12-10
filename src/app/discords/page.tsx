"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { ExternalLink, Plus, Search, Trash2, Users } from "lucide-react";
import { api } from "@/trpc/react";
import { GameTag, PageTitle } from "@/components/ui";
import { GameSelect } from "@/components/game-select";

const field = "h-11 rounded-full border border-line bg-raised px-3 text-sm outline-none focus:border-brand";

export default function DiscordsPage() {
  const me = useSession().data?.user?.id;
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [game, setGame] = useState("");
  const games = api.game.all.useQuery();
  const servers = api.discord.all.useQuery({ game: filter || undefined });
  const utils = api.useUtils();
  const submit = api.discord.submit.useMutation({ onSuccess: () => { setName(""); setUrl(""); setGame(""); setOpen(false); return utils.discord.all.invalidate(); } });
  const remove = api.discord.remove.useMutation({ onSuccess: () => utils.discord.all.invalidate() });

  return <>
    <PageTitle title="Your next server." description="Discover Discord communities for your favorite games.">
      <GameSelect games={games.data ?? []} value={filter} onChange={setFilter} />
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-11 items-center gap-2 rounded-full bg-brand text-brand-fg px-4 text-sm font-bold hover:bg-brand-hover press btn-primary"><Plus size={16} /><span className="hidden sm:inline">Submit server</span></button>
    </PageTitle>

    {open && <form onSubmit={e => { e.preventDefault(); submit.mutate({ name, url, game }); }} className="mb-5 grid gap-3 rounded-2xl border border-brand/40 bg-brand/10 p-4 sm:grid-cols-[1fr_1.5fr_1fr_auto]">
      <input aria-label="Server name" required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Server name" className={field} />
      <input aria-label="Invite link" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://discord.gg/…" className={field} />
      <select aria-label="Game" required value={game} onChange={e => setGame(e.target.value)} className={`${field} bg-surface`}><option value="">Choose a game</option>{games.data?.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}</select>
      <button disabled={submit.isPending || !game} className="h-11 rounded-full bg-brand text-brand-fg hover:bg-brand-hover px-4 text-sm font-bold disabled:opacity-50 press btn-primary">{submit.isPending ? "Submitting…" : "Submit"}</button>
      {submit.error && <p role="alert" className="text-xs text-danger sm:col-span-4">{submit.error.data?.code === "UNAUTHORIZED" ? "Sign in to submit a server." : submit.error.message}</p>}
      <p className="text-[11px] text-muted sm:col-span-4">Only Discord invite links (discord.gg or discord.com/invite) are accepted.</p>
    </form>}

    {servers.isLoading ? <div role="status" aria-label="Loading servers" className="h-40 animate-pulse rounded-2xl bg-raised" />
      : servers.isError ? <div role="alert" className="rounded-2xl border border-line bg-raised px-6 py-12 text-center text-sm text-fg">Could not load servers. <button onClick={() => servers.refetch()} className="font-bold text-brand-text underline">Try again</button></div>
      : !servers.data?.length ? <div className="rounded-2xl bg-surface px-6 py-16 text-center"><Search className="mx-auto mb-4 text-brand-text" /><h2 className="font-bold">No servers found</h2><p className="mt-2 text-sm text-muted">{filter ? "Try another game, or submit the first server for this one." : "Submit the first community server."}</p></div>
      : <ul className="grid gap-3">{servers.data.map(s => <li key={s.id} className="card-hover flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <div aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand-text text-lg font-black text-brand-text">{s.name.slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0 flex-1"><h2 className="truncate font-bold">{s.name}</h2><div className="mt-2 flex items-center gap-2"><GameTag slug={s.game.slug}>{s.game.name}</GameTag>{s.members != null && <span className="flex items-center gap-1 text-[11px] text-muted"><Users size={12} />{s.members.toLocaleString()}</span>}</div></div>
          {s.submittedById && s.submittedById === me && <button onClick={() => { if (confirm(`Remove ${s.name} from the directory?`)) remove.mutate({ id: s.id }); }} disabled={remove.isPending} aria-label={`Remove ${s.name}`} className="grid size-10 shrink-0 place-items-center rounded-xl text-muted hover:bg-raised hover:text-danger"><Trash2 size={15} /></button>}
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-xs font-bold hover:border-brand/40 hover:text-brand-text">Join <ExternalLink size={14} /></a>
        </li>)}</ul>}
  </>;
}
