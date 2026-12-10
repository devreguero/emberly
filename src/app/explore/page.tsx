"use client";
import Link from "next/link";
import { useState } from "react";
import { Compass, Users, UserPlus, Check } from "lucide-react";
import { api } from "@/trpc/react";
import { Avatar, GameTag, PageTitle, SelectGame } from "@/components/ui";
export default function ExplorePage(){const [game,setGame]=useState("");const games=api.game.all.useQuery();const users=api.user.explore.useQuery({game:game||undefined});const utils=api.useUtils();const follow=api.user.follow.useMutation({onSuccess:()=>utils.user.explore.invalidate()});return <><PageTitle title="Meet your squad." description="Find players who are into the same games as you."><SelectGame games={games.data??[]} value={game} onChange={setGame}/></PageTitle><ForYou/>{users.isLoading?<div role="status" aria-label="Loading players" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0,1,2].map(i=><div key={i} className="h-44 animate-pulse rounded-2xl bg-raised"/>)}</div>:users.isError?<div role="alert" className="rounded-2xl border border-line bg-raised px-6 py-12 text-center text-sm text-fg">Could not load players. <button onClick={()=>users.refetch()} className="font-bold text-brand-text underline">Try again</button></div>:users.data?.length?<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{users.data.map(u=><article key={u.id} className="card-hover rounded-2xl border border-line bg-surface p-5"><div className="flex items-center gap-3"><Avatar name={u.name} image={u.image} size="size-12"/><div className="min-w-0 flex-1"><Link href={`/profile/${u.id}`} className="truncate text-sm font-bold hover:text-brand-text">{u.name??"Player"}</Link><div className="mt-1 flex items-center gap-1 text-[11px] text-muted"><Users size={12}/>{u._count.followers} followers</div></div>{(()=>{const following=Boolean(u.followers?.length);return <button onClick={()=>follow.mutate({userId:u.id})} disabled={follow.isPending} aria-label={following?`Unfollow ${u.name??"player"}`:`Follow ${u.name??"player"}`} aria-pressed={following} className={`grid size-9 place-items-center rounded-xl border hover:border-brand/40 hover:text-brand-text ${following?"border-brand/40 text-brand-text":"border-line text-muted"}`}>{following?<Check size={16}/>:<UserPlus size={16}/>}</button>;})()}</div><p className="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-muted">{u.bio||"Here to play, meet new people, and share some highlights."}</p><div className="mt-4 flex flex-wrap gap-1.5">{u.games.map(({game:g})=><GameTag key={g.slug} slug={g.slug}>{g.name}</GameTag>)}</div></article>)}</div>:<div className="rounded-2xl bg-surface px-6 py-16 text-center"><Compass className="mx-auto mb-4 text-brand-text"/><h2 className="font-bold">{game?"No players for this game yet":"Your squad is out there"}</h2><p className="mt-2 text-sm text-muted">{game?"Try another game, or add it to your profile so others can find you.":"Player profiles will show up here as the community joins."}</p>{game&&<button onClick={()=>setGame("")} className="mt-4 text-xs font-bold text-brand-text underline">Show all players</button>}</div>}</>;}

function ForYou() {
  const suggested = api.user.suggested.useQuery();
  const utils = api.useUtils();
  const follow = api.user.follow.useMutation({ onSuccess: () => Promise.all([utils.user.suggested.invalidate(), utils.user.explore.invalidate()]) });
  const box = "mb-8 rounded-2xl border border-brand/40 bg-brand/10 p-5";
  if (suggested.isLoading) return <div role="status" aria-label="Loading suggestions" className={`${box} h-32 animate-pulse`} />;
  if (suggested.isError) return <div role="alert" className={`${box} text-sm text-fg`}>Could not load suggestions. <button onClick={() => suggested.refetch()} className="font-bold text-brand-text underline">Try again</button></div>;
  const data = suggested.data;
  if (!data || data.reason === "signed-out") return <div className={`${box} text-sm text-fg`}><Link href="/login?callbackUrl=/explore" className="font-bold text-brand-text underline">Sign in</Link> to see players who like the same games as you.</div>;
  if (data.reason === "no-games") return <div className={`${box} text-sm text-fg`}>Add the games you play to <Link href="/settings?tab=profile" className="font-bold text-brand-text underline">your profile</Link> to get suggestions.</div>;
  return <section aria-labelledby="for-you" className={box}>
    <h2 id="for-you" className="mb-4 text-sm font-black uppercase tracking-widest text-brand-text">For you</h2>
    {!data.users.length ? <p className="text-sm text-muted">No one else plays your games yet. Check back soon!</p> :
      <ul className="flex gap-3 overflow-x-auto pb-1">{data.users.map(u => <li key={u.id} className="w-44 shrink-0 rounded-xl border border-line bg-surface p-4 text-center">
        <Link href={`/profile/${u.id}`} className="block"><Avatar name={u.name} image={u.image} size="mx-auto size-12" /><div className="mt-2 truncate text-sm font-bold">{u.name ?? "Player"}</div></Link>
        <div className="mt-1 text-[11px] text-muted">{u.sharedGames} game{u.sharedGames === 1 ? "" : "s"} in common</div>
        <button onClick={() => follow.mutate({ userId: u.id })} disabled={follow.isPending} className="mt-3 h-8 w-full rounded-lg bg-brand text-brand-fg text-xs font-bold hover:bg-brand-hover disabled:opacity-60 press btn-primary">Follow</button>
      </li>)}</ul>}
  </section>;
}
