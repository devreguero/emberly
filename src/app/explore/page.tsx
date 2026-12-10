"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Compass, Plus, Search, Users, X } from "lucide-react";
import { api } from "@/trpc/react";
import { Avatar, GameTag, PageTitle, ProfileBanner } from "@/components/ui";
import { GameSelect } from "@/components/game-select";

export default function ExplorePage() {
  const [game, setGame] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  // Wait for a short pause in typing before asking the server.
  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 250); return () => clearTimeout(t); }, [search]);

  const games = api.game.all.useQuery();
  const users = api.user.explore.useQuery({ game: game || undefined, q: q || undefined }, { placeholderData: prev => prev });
  const utils = api.useUtils();
  const follow = api.user.follow.useMutation({ onSuccess: () => Promise.all([utils.user.explore.invalidate(), utils.user.suggested.invalidate()]) });
  const filtering = Boolean(q || game);

  return <>
    <PageTitle title="Meet your squad" description="Find players who are into the same games as you." />

    <div className="mb-8 flex flex-col gap-3 sm:flex-row">
      <label className="relative flex-1">
        <span className="sr-only">Search players by name</span>
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input type="search" value={search} onChange={e => setSearch(e.target.value)} maxLength={40} placeholder="Search players by name"
          className="h-11 w-full rounded-full border border-line bg-surface pl-11 pr-11 text-sm outline-none transition placeholder:text-faint focus:border-brand [&::-webkit-search-cancel-button]:hidden" />
        {search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="btn-icon press absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted"><X size={16} /></button>}
      </label>
      <GameSelect games={games.data ?? []} value={game} onChange={setGame} align="right" />
    </div>

    {!filtering && <ForYou />}

    {filtering && users.data && <p role="status" className="mb-4 text-sm text-muted">{users.data.length === 1 ? "1 player" : `${users.data.length} players`}{q && <> matching “<b className="text-fg">{q}</b>”</>}</p>}

    {users.isLoading ? <div role="status" aria-label="Loading players" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className="h-52 animate-pulse rounded-[28px] bg-surface" />)}</div>
      : users.isError ? <div role="alert" className="rounded-[28px] bg-surface px-6 py-12 text-center text-sm">Could not load players. <button onClick={() => users.refetch()} className="font-bold text-brand-text underline">Try again</button></div>
      : users.data?.length ? <div className={`grid grid-cols-2 gap-3 transition-opacity md:grid-cols-3 lg:grid-cols-4 ${users.isFetching ? "opacity-60" : ""}`}>
          {users.data.map(u => {
            const following = Boolean(u.followers?.length);
            return <article key={u.id} className="card-hover relative overflow-hidden rounded-[24px] border border-line bg-surface">
              {/* The player's banner fills the card and fades into it, so text stays readable. */}
              <ProfileBanner name={u.name} image={u.image} game={u.games[0]?.game.slug} className="absolute inset-0 opacity-55" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent from-15% via-surface/55 via-45% to-surface to-75%" />
              <FollowButton following={following} name={u.name ?? "player"} onToggle={() => follow.mutateAsync({ userId: u.id })} />
              <div className="relative p-3.5 pt-12 sm:p-4 sm:pt-12">
                <Link href={`/profile/${u.id}`} className="inline-block rounded-full border-[3px] border-surface"><Avatar name={u.name} image={u.image} size="size-12" /></Link>
                <Link href={`/profile/${u.id}`} className="mt-2 block truncate text-[15px] font-bold tracking-tight hover:text-brand-text font-name">{u.name ?? "Player"}</Link>
                <div className="flex items-center gap-1 text-[11px] text-muted"><Users size={12} />{u._count.followers} {u._count.followers === 1 ? "follower" : "followers"}</div>
                <p className="mt-2 line-clamp-2 min-h-8 text-xs leading-4 text-muted">{u.bio || "Here to play, meet new people and share some highlights."}</p>
                {u.games.length > 0 && <div className="mt-3 flex flex-wrap gap-1">{u.games.slice(0, 2).map(({ game: g }) => <GameTag key={g.slug} slug={g.slug}>{g.name}</GameTag>)}{u.games.length > 2 && <GameTag>+{u.games.length - 2}</GameTag>}</div>}
              </div>
            </article>;
          })}
        </div>
      : <div className="rounded-[28px] bg-surface px-6 py-16 text-center">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-brand/10 text-brand-text">{q ? <Search size={24} /> : <Compass size={24} />}</div>
          <h2 className="text-lg font-extrabold">{q ? `No players called “${q}”` : game ? "No players for this game yet" : "Your squad is out there"}</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{q ? "Check the spelling or try part of the name." : game ? "Try another game, or add it to your profile so others can find you." : "Player profiles will show up here as the community joins."}</p>
          {filtering && <button onClick={() => { setSearch(""); setGame(""); }} className="press btn-outline mt-5 h-10 rounded-full border-2 border-brand px-5 text-sm font-bold text-brand-text">Show all players</button>}
        </div>}
  </>;
}

function ForYou() {
  const suggested = api.user.suggested.useQuery();
  const utils = api.useUtils();
  const follow = api.user.follow.useMutation({ onSuccess: () => Promise.all([utils.user.suggested.invalidate(), utils.user.explore.invalidate()]) });
  const box = "mb-8 rounded-[28px] bg-surface p-5";
  if (suggested.isLoading) return <div role="status" aria-label="Loading suggestions" className={`${box} h-40 animate-pulse`} />;
  if (suggested.isError) return <div role="alert" className={`${box} text-sm`}>Could not load suggestions. <button onClick={() => suggested.refetch()} className="font-bold text-brand-text underline">Try again</button></div>;
  const data = suggested.data;
  if (!data || data.reason === "signed-out") return <div className={`${box} text-sm`}><Link href="/login?callbackUrl=/explore" className="font-bold text-brand-text underline">Sign in</Link> to see players who like the same games as you.</div>;
  if (data.reason === "no-games") return <div className={`${box} text-sm`}>Add the games you play to <Link href="/settings?tab=profile" className="font-bold text-brand-text underline">your profile</Link> to get suggestions.</div>;
  return <section aria-labelledby="for-you" className={box}>
    <h2 id="for-you" className="mb-4 text-lg font-extrabold tracking-tight">For you</h2>
    {!data.users.length ? <p className="text-sm text-muted">No one else plays your games yet. Check back soon.</p> :
      <ul className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">{data.users.map(u => <li key={u.id} className="w-40 shrink-0 rounded-[22px] bg-raised p-4 text-center">
        <Link href={`/profile/${u.id}`} className="block"><Avatar name={u.name} image={u.image} size="mx-auto size-14" /><div className="mt-2 truncate text-sm font-bold font-name">{u.name ?? "Player"}</div></Link>
        <div className="mt-0.5 text-xs text-muted">{u.sharedGames} game{u.sharedGames === 1 ? "" : "s"} in common</div>
        <button onClick={() => follow.mutate({ userId: u.id })} disabled={follow.isPending} className="press btn-primary mt-3 h-9 w-full rounded-full bg-brand text-xs font-bold text-brand-fg hover:bg-brand-hover disabled:opacity-60">Follow</button>
      </li>)}</ul>}
  </section>;
}

/** Round frosted "+" over the banner. Flips at once (optimistic): the + spins away into a tick. Reverts if the request fails. */
function FollowButton({ following, name, onToggle }: { following: boolean; name: string; onToggle: () => Promise<unknown> }) {
  const [on, setOn] = useState(following);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(false); // animate only when the user taps, not on load
  useEffect(() => setOn(following), [following]);
  const toggle = async () => {
    if (busy) return;
    setPop(!on); setOn(!on); setBusy(true);
    try { await onToggle(); } catch { setOn(on); } finally { setBusy(false); }
  };
  return <button onClick={toggle} aria-pressed={on} aria-label={on ? `Unfollow ${name}` : `Follow ${name}`} title={on ? "Following" : "Follow"}
    className={`${pop ? "follow-pop" : ""} press absolute right-2.5 top-2.5 z-10 grid size-9 place-items-center rounded-full ring-1 backdrop-blur-md transition-colors duration-300 ${on ? "bg-brand text-brand-fg ring-brand" : "bg-black/45 text-white ring-white/25 hover:bg-black/65"}`}>
    <Plus size={18} strokeWidth={3} className={`absolute transition-all duration-300 ${on ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"}`} />
    <Check size={18} strokeWidth={3} className={`absolute transition-all duration-300 ${on ? `${pop ? "follow-tick" : ""} scale-100 opacity-100` : "-rotate-90 scale-0 opacity-0"}`} />
  </button>;
}
