"use client";
import Link from "next/link";
import { useState } from "react";
import { Compass, Users, UserPlus, Check } from "lucide-react";
import { api } from "@/trpc/react";
import { Avatar, GameTag, PageTitle, SelectGame } from "@/components/ui";
export default function ExplorePage(){const [game,setGame]=useState("");const games=api.game.all.useQuery();const users=api.user.explore.useQuery({game:game||undefined});const utils=api.useUtils();const follow=api.user.follow.useMutation({onSuccess:()=>utils.user.explore.invalidate()});return <><PageTitle eyebrow="Find your people" title="Meet your squad." description="Find players who are into the same games as you."><SelectGame games={games.data??[]} value={game} onChange={setGame}/></PageTitle><ForYou/>{users.isLoading?<div role="status" aria-label="Loading players" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0,1,2].map(i=><div key={i} className="h-44 animate-pulse rounded-2xl bg-white/[.03]"/>)}</div>:users.isError?<div role="alert" className="rounded-2xl border border-rose-400/20 bg-rose-400/[.04] px-6 py-12 text-center text-sm text-zinc-300">Could not load players. <button onClick={()=>users.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>:users.data?.length?<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{users.data.map(u=><article key={u.id} className="rounded-2xl border border-white/[.08] bg-[#11111a] p-5 transition hover:border-violet-400/20"><div className="flex items-center gap-3"><Avatar name={u.name} image={u.image} size="size-12"/><div className="min-w-0 flex-1"><Link href={`/profile/${u.id}`} className="truncate text-sm font-bold hover:text-violet-200">{u.name??"Player"}</Link><div className="mt-1 flex items-center gap-1 text-[11px] text-zinc-500"><Users size={12}/>{u._count.followers} followers</div></div>{(()=>{const following=Boolean(u.followers?.length);return <button onClick={()=>follow.mutate({userId:u.id})} disabled={follow.isPending} aria-label={following?`Unfollow ${u.name??"player"}`:`Follow ${u.name??"player"}`} aria-pressed={following} className={`grid size-9 place-items-center rounded-xl border hover:border-violet-400/40 hover:text-violet-300 ${following?"border-violet-400/40 text-violet-300":"border-white/10 text-zinc-400"}`}>{following?<Check size={16}/>:<UserPlus size={16}/>}</button>;})()}</div><p className="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-zinc-500">{u.bio||"Here to play, meet new people, and share some highlights."}</p><div className="mt-4 flex flex-wrap gap-1.5">{u.games.map(({game:g})=><GameTag key={g.slug}>{g.name}</GameTag>)}</div></article>)}</div>:<div className="rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center"><Compass className="mx-auto mb-4 text-violet-300"/><h2 className="font-bold">{game?"No players for this game yet":"Your squad is out there"}</h2><p className="mt-2 text-sm text-zinc-500">{game?"Try another game, or add it to your profile so others can find you.":"Player profiles will show up here as the community joins."}</p>{game&&<button onClick={()=>setGame("")} className="mt-4 text-xs font-bold text-violet-300 underline">Show all players</button>}</div>}</>;}

function ForYou() {
  const suggested = api.user.suggested.useQuery();
  const utils = api.useUtils();
  const follow = api.user.follow.useMutation({ onSuccess: () => Promise.all([utils.user.suggested.invalidate(), utils.user.explore.invalidate()]) });
  const box = "mb-8 rounded-2xl border border-violet-400/15 bg-violet-500/[.04] p-5";
  if (suggested.isLoading) return <div role="status" aria-label="Loading suggestions" className={`${box} h-32 animate-pulse`} />;
  if (suggested.isError) return <div role="alert" className={`${box} text-sm text-zinc-300`}>Could not load suggestions. <button onClick={() => suggested.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>;
  const data = suggested.data;
  if (!data || data.reason === "signed-out") return <div className={`${box} text-sm text-zinc-300`}><Link href="/login?callbackUrl=/explore" className="font-bold text-violet-300 underline">Sign in</Link> to see players who like the same games as you.</div>;
  if (data.reason === "no-games") return <div className={`${box} text-sm text-zinc-300`}>Add the games you play to <Link href="/profile/edit" className="font-bold text-violet-300 underline">your profile</Link> to get suggestions.</div>;
  return <section aria-labelledby="for-you" className={box}>
    <h2 id="for-you" className="mb-4 text-sm font-black uppercase tracking-widest text-violet-300">For you</h2>
    {!data.users.length ? <p className="text-sm text-zinc-500">No one else plays your games yet. Check back soon!</p> :
      <ul className="flex gap-3 overflow-x-auto pb-1">{data.users.map(u => <li key={u.id} className="w-44 shrink-0 rounded-xl border border-white/[.08] bg-[#11111a] p-4 text-center">
        <Link href={`/profile/${u.id}`} className="block"><Avatar name={u.name} image={u.image} size="mx-auto size-12" /><div className="mt-2 truncate text-sm font-bold">{u.name ?? "Player"}</div></Link>
        <div className="mt-1 text-[11px] text-zinc-500">{u.sharedGames} game{u.sharedGames === 1 ? "" : "s"} in common</div>
        <button onClick={() => follow.mutate({ userId: u.id })} disabled={follow.isPending} className="mt-3 h-8 w-full rounded-lg bg-violet-500 text-xs font-bold hover:bg-violet-400 disabled:opacity-60">Follow</button>
      </li>)}</ul>}
  </section>;
}
