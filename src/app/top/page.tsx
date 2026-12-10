"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import { ClipCard } from "@/components/clip-card";
import { FeedTabs, GameIcon, PageTitle } from "@/components/ui";
import { GameSelect } from "@/components/game-select";
import { api } from "@/trpc/react";

export default function TopPage() {
  const [game, setGame] = useState("");
  const [week, setWeek] = useState<"current" | "previous">("current");
  const games = api.game.all.useQuery();
  const top = api.clip.top.useQuery({ game: game || undefined, week });
  const range = top.data && `${new Date(top.data.start).toLocaleDateString()} – ${new Date(top.data.end.getTime() - 1).toLocaleDateString()}`;

  return <div className="mx-auto max-w-[620px]">
    <div className="mb-5"><FeedTabs active="top" /></div>
    <PageTitle title="Best plays of the week" description="The 5 most liked clips of each game, posted this week." />
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <GameSelect games={games.data ?? []} value={game} onChange={setGame} />
      <div role="group" aria-label="Week" className="flex rounded-full bg-surface p-1">
        {(["current", "previous"] as const).map(w => <button key={w} onClick={() => setWeek(w)} aria-pressed={week === w} className={`h-9 rounded-full px-4 text-sm font-bold transition ${week === w ? "bg-fg text-bg" : "text-muted hover:text-fg"} press`}>{w === "current" ? "This week" : "Last week"}</button>)}
      </div>
      {range && <span className="text-xs text-muted">{range}</span>}
    </div>

    <div className="grid gap-10">
      {top.isLoading ? <div role="status" aria-label="Loading top clips" className="h-72 animate-pulse rounded-[28px] bg-raised" />
        : top.isError ? <div role="alert" className="rounded-[28px] border border-line bg-raised px-6 py-12 text-center text-sm text-fg">Could not load the Top. <button onClick={() => top.refetch()} className="font-bold text-brand-text underline">Try again</button></div>
        : !top.data?.groups.length ? <div className="rounded-[28px] bg-surface px-6 py-16 text-center">
            <Trophy className="mx-auto mb-4 text-brand-text" />
            <h2 className="text-lg font-bold">No Top clips {week === "current" ? "yet this week" : "last week"}</h2>
            <p className="mt-2 text-sm text-muted">Clips posted this week enter the Top as soon as they get likes.</p>
          </div>
        : top.data.groups.map(({ game: g, clips }) => <section key={g.slug} aria-labelledby={`top-${g.slug}`}>
            <h2 id={`top-${g.slug}`} className="mb-3 flex items-center gap-3 text-lg font-extrabold"><GameIcon slug={g.slug} name={g.name} className="size-9 rounded-[12px]" />{g.name}</h2>
            <ol className="grid gap-5">{clips.map((clip, i) => <li key={clip.id}><div className="mb-2 text-sm font-extrabold text-brand-text">#{i + 1}</div><ClipCard clip={clip} /></li>)}</ol>
          </section>)}
    </div>
  </div>;
}
