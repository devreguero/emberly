"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import { ClipCard } from "@/components/clip-card";
import { PageTitle, SelectGame } from "@/components/ui";
import { api } from "@/trpc/react";

export default function TopPage() {
  const [game, setGame] = useState("");
  const [week, setWeek] = useState<"current" | "previous">("current");
  const games = api.game.all.useQuery();
  const top = api.clip.top.useQuery({ game: game || undefined, week });
  const range = top.data && `${new Date(top.data.start).toLocaleDateString()} – ${new Date(top.data.end.getTime() - 1).toLocaleDateString()}`;

  return <>
    <PageTitle eyebrow="Weekly Top" title="Best plays of the week." description="The 5 most liked clips of each game, posted this week.">
      <SelectGame games={games.data ?? []} value={game} onChange={setGame} />
      <div role="group" aria-label="Week" className="flex h-11 rounded-xl border border-white/[.09] p-1">
        {(["current", "previous"] as const).map(w => <button key={w} onClick={() => setWeek(w)} aria-pressed={week === w} className={`rounded-lg px-3 text-xs font-bold ${week === w ? "bg-white/[.09] text-white" : "text-zinc-500 hover:text-zinc-200"}`}>{w === "current" ? "This week" : "Last week"}</button>)}
      </div>
    </PageTitle>

    {range && <p className="mx-auto mb-4 max-w-3xl text-xs text-zinc-500">{range}</p>}

    <div className="mx-auto grid max-w-3xl gap-10">
      {top.isLoading ? <div role="status" aria-label="Loading top clips" className="h-72 animate-pulse rounded-[22px] bg-white/[.025]" />
        : top.isError ? <div role="alert" className="rounded-[22px] border border-rose-400/20 bg-rose-400/[.04] px-6 py-12 text-center text-sm text-zinc-300">Could not load the Top. <button onClick={() => top.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>
        : !top.data?.groups.length ? <div className="rounded-[22px] border border-dashed border-white/[.11] px-6 py-16 text-center">
            <Trophy className="mx-auto mb-4 text-violet-300" />
            <h2 className="text-lg font-bold">No Top clips {week === "current" ? "yet this week" : "last week"}</h2>
            <p className="mt-2 text-sm text-zinc-500">Clips posted this week enter the Top as soon as they get likes.</p>
          </div>
        : top.data.groups.map(({ game: g, clips }) => <section key={g.slug} aria-labelledby={`top-${g.slug}`}>
            <h2 id={`top-${g.slug}`} className="mb-4 flex items-center gap-2 text-lg font-black"><Trophy size={18} className="text-violet-300" />{g.name}</h2>
            <ol className="grid gap-5">{clips.map((clip, i) => <li key={clip.id}><div className="mb-2 text-xs font-black text-zinc-500">#{i + 1}</div><ClipCard clip={clip} /></li>)}</ol>
          </section>)}
    </div>
  </>;
}
