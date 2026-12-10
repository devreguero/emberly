"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Flame, MessageCircle, Send, ExternalLink, Trash2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { Avatar, GameTag } from "@/components/ui";
import { api } from "@/trpc/react";
import { embedUrl, parseClipUrl, providerName } from "@/clip-url";

type Clip = { id:string; title:string; url:string; likes:number; createdAt:Date; game:{name:string;slug:string}; user:{id:string;name:string|null;image:string|null}; _count:{comments:number}; likers?:{userId:string}[] };
const when = (d: Date) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function ClipCard({ clip }: { clip: Clip }) {
  const [comment,setComment]=useState(""); const utils=api.useUtils();
  // Clips appear in the feed, the Top and profiles: refresh all of them.
  const refresh=()=>Promise.all([utils.clip.invalidate(),utils.user.profile.invalidate()]);
  const [showComments,setShowComments]=useState(false); const me=useSession().data?.user?.id;
  const comments=api.clip.comments.useQuery({clipId:clip.id},{enabled:showComments});
  const like=api.clip.like.useMutation({ onSuccess:refresh });
  const addComment=api.clip.comment.useMutation({ onSuccess:()=>{setComment("");setShowComments(true);return refresh();} });
  const deleteComment=api.clip.deleteComment.useMutation({ onSuccess:refresh });
  // Twitch needs the real page host as `parent`; it is only known in the browser.
  const [host,setHost]=useState<string|null>(null); useEffect(()=>setHost(window.location.hostname),[]);
  const parsed=parseClipUrl(clip.url);
  const embed=parsed&&host?embedUrl(parsed,host):null;
  const source=parsed?providerName[parsed.provider]:"source";
  const liked=!!clip.likers?.length;
  // TikTok-style: a big flame bursts over the video when a flame is given.
  // Double-click on the post also gives one (never takes it back). The embedded
  // player itself can't be double-clicked: YouTube/Twitch iframes swallow clicks.
  const [burst,setBurst]=useState(0);
  const toggleFlame=()=>{ if(!liked) setBurst(Date.now()); like.mutate({clipId:clip.id}); };
  const send=()=>comment.trim()&&addComment.mutate({clipId:clip.id,text:comment});

  return <article onDoubleClick={e=>{ if(liked||like.isPending||(e.target as HTMLElement).closest("input,button,a")) return; window.getSelection()?.removeAllRanges(); toggleFlame(); }} className="overflow-hidden rounded-[28px] bg-surface">
    <header className="flex items-center gap-3 px-4 py-3">
      <Link href={`/profile/${clip.user.id}`} className="flex min-w-0 items-center gap-2.5">
        <Avatar name={clip.user.name} image={clip.user.image} size="size-10" />
        <div className="min-w-0"><div className="truncate text-sm font-bold font-name">{clip.user.name ?? "Player"}</div><div className="text-xs text-muted">{when(clip.createdAt)}</div></div>
      </Link>
      <span className="ml-auto"><GameTag slug={clip.game.slug}>{clip.game.name}</GameTag></span>
    </header>

    <div className="relative mx-3 aspect-video overflow-hidden rounded-[20px] bg-black">
      {embed?<iframe src={embed} title={clip.title} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen className="absolute inset-0 size-full"/>
        :<div className="absolute inset-0 grid place-items-center text-center text-white">{parsed&&!host?null:<div><div className="mb-3 text-sm text-white/70">This clip can’t be played here</div><a href={clip.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-black">Watch on {source} <ExternalLink size={14}/></a></div>}</div>}
      {burst>0&&<span key={burst} onAnimationEnd={()=>setBurst(0)} aria-hidden className="flame-burst pointer-events-none absolute inset-0 grid place-items-center text-ember"><Flame size={110} fill="currentColor" strokeWidth={1.5}/></span>}
    </div>

    <div className="px-4 pb-4 pt-2">
      <div className="-ml-2 flex items-center">
        <button onClick={toggleFlame} disabled={like.isPending} aria-pressed={liked} aria-label={liked?"Remove flame":"Give a flame"} className={`flame-btn grid size-11 place-items-center rounded-full transition active:scale-90 ${liked?"text-ember":"text-fg hover:text-ember"} press btn-icon`}><Flame key={burst||"idle"} size={26} fill={liked?"currentColor":"none"} className={burst?"flame-pop":""}/></button>
        <button onClick={()=>setShowComments(!showComments)} aria-expanded={showComments} aria-label={`${clip._count.comments} comments`} className="grid size-11 place-items-center rounded-full text-fg transition hover:text-muted press btn-icon"><MessageCircle size={24}/></button>
      </div>
      <div className="text-sm font-bold">{clip.likes} {clip.likes===1?"like":"likes"}</div>
      <h2 className="mt-1 text-[15px] leading-snug"><Link href={`/profile/${clip.user.id}`} className="mr-1.5 font-bold font-name">{clip.user.name ?? "Player"}</Link>{clip.title}</h2>
      {clip._count.comments>0&&!showComments&&<button onClick={()=>setShowComments(true)} className="mt-1 text-sm text-muted">View {clip._count.comments===1?"1 comment":`all ${clip._count.comments} comments`}</button>}

      {showComments&&<div className="mt-3">{comments.isLoading?<p role="status" className="text-sm text-muted">Loading comments…</p>
        :comments.isError?<p role="alert" className="text-sm text-danger">Could not load comments. <button onClick={()=>comments.refetch()} className="font-bold underline">Try again</button></p>
        :!comments.data?.length?<p className="text-sm text-muted">No comments yet. Start the conversation.</p>
        :<ul className="space-y-3">{comments.data.map(c=><li key={c.id} className="flex items-start gap-2.5"><Link href={`/profile/${c.user.id}`}><Avatar name={c.user.name} image={c.user.image} size="size-8"/></Link><div className="min-w-0 flex-1 rounded-[18px] rounded-tl-md bg-raised px-3.5 py-2"><div className="flex items-baseline gap-2 text-xs"><Link href={`/profile/${c.user.id}`} className="font-bold font-name">{c.user.name??"Player"}</Link><span className="text-faint">{when(c.createdAt)}</span></div><p className="break-words text-sm">{c.text}</p></div>{c.user.id===me&&<button onClick={()=>deleteComment.mutate({id:c.id})} disabled={deleteComment.isPending} aria-label="Delete comment" className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-raised hover:text-danger press btn-icon"><Trash2 size={14}/></button>}</li>)}</ul>}</div>}

      <div className="mt-3 flex items-center gap-2">
        <input value={comment} onChange={e=>setComment(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} aria-label="Add a comment" placeholder="Add a comment…" className="h-11 min-w-0 flex-1 rounded-full bg-raised px-4 text-sm outline-none placeholder:text-faint focus:ring-2 focus:ring-brand"/>
        <button aria-label="Post comment" disabled={!comment.trim()||addComment.isPending} onClick={send} className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-fg transition hover:bg-brand-hover disabled:opacity-40 press btn-primary btn-icon"><Send size={17}/></button>
      </div>
    </div>
  </article>;
}
