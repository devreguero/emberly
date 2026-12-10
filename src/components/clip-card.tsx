"use client";
import { useState } from "react";
import Link from "next/link";
import { Heart, MessageCircle, Send, ExternalLink } from "lucide-react";
import { Avatar, GameTag } from "@/components/ui";
import { api } from "@/trpc/react";

export function getEmbed(url: string) {
  try {
    const parsed = new URL(url); const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return `https://www.youtube.com/embed/${parsed.pathname.slice(1)}`;
    if (host.endsWith("youtube.com")) { const id = parsed.searchParams.get("v") ?? parsed.pathname.split("/").filter(Boolean).at(-1); return id ? `https://www.youtube.com/embed/${id}` : null; }
    if (host.endsWith("twitch.tv")) { const channel = parsed.pathname.split("/").filter(Boolean)[0]; const video = parsed.pathname.match(/videos\/(\d+)/)?.[1]; const parent = typeof window !== "undefined" ? window.location.hostname : "localhost"; return video ? `https://player.twitch.tv/?video=${video}&parent=${parent}&autoplay=false` : channel ? `https://player.twitch.tv/?channel=${channel}&parent=${parent}&autoplay=false` : null; }
    if (host.endsWith("kick.com")) { const channel = parsed.pathname.split("/").filter(Boolean)[0]; return channel ? `https://player.kick.com/${channel}` : null; }
    return null;
  } catch { return null; }
}
type Clip = { id:string; title:string; url:string; likes:number; createdAt:Date; game:{name:string;slug:string}; user:{id:string;name:string|null;image:string|null}; _count:{comments:number}; likers?:{userId:string}[] };
export function ClipCard({ clip }: { clip: Clip }) {
  const [comment,setComment]=useState(""); const utils=api.useUtils();
  const like=api.clip.like.useMutation({ onSuccess:()=>utils.clip.feed.invalidate() });
  const addComment=api.clip.comment.useMutation({ onSuccess:()=>{setComment("");utils.clip.feed.invalidate();} });
  const embed=getEmbed(clip.url);
  return <article className="group overflow-hidden rounded-[22px] border border-white/[.075] bg-[#11111a] shadow-[0_12px_42px_rgba(0,0,0,.18)] transition duration-300 hover:-translate-y-0.5 hover:border-violet-300/20 hover:shadow-[0_20px_55px_rgba(0,0,0,.3)]"><div className="relative aspect-video bg-black">{embed?<iframe src={embed} title={clip.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen className="absolute inset-0 size-full"/>:<div className="absolute inset-0 grid place-items-center text-center"><div><div className="mb-2 text-sm text-zinc-400">Can’t embed this clip</div><a href={clip.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-violet-300">Watch on source <ExternalLink size={13}/></a></div></div>}</div><div className="p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate text-[15px] font-bold text-white sm:text-base">{clip.title}</h2><div className="mt-2.5 flex items-center gap-2"><Link href={`/profile/${clip.user.id}`} className="flex items-center gap-2"><Avatar name={clip.user.name} image={clip.user.image} size="size-7"/><span className="text-xs font-medium text-zinc-400 transition hover:text-white">{clip.user.name ?? "Player"}</span></Link><span className="text-zinc-700">/</span><span className="text-[11px] text-zinc-500">{new Date(clip.createdAt).toLocaleDateString()}</span></div></div><GameTag>{clip.game.name}</GameTag></div><div className="mt-4 flex items-center gap-2 border-t border-white/[.06] pt-3"><button onClick={()=>like.mutate({clipId:clip.id})} disabled={like.isPending} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition hover:bg-white/[.06] ${clip.likers?.length?"text-pink-400":"text-zinc-400"}`}><Heart size={16} fill={clip.likers?.length?"currentColor":"none"}/>{clip.likes}</button><span className="flex items-center gap-1.5 px-2.5 py-2 text-xs text-zinc-500"><MessageCircle size={16}/>{clip._count.comments}</span><div className="ml-auto flex min-w-0 flex-1 items-center gap-2"><input value={comment} onChange={e=>setComment(e.target.value)} onKeyDown={e=>e.key==="Enter"&&comment.trim()&&addComment.mutate({clipId:clip.id,text:comment})} placeholder="Leave a comment..." className="h-9 min-w-0 flex-1 rounded-lg border border-white/[.07] bg-black/20 px-3 text-xs outline-none placeholder:text-zinc-600 focus:border-violet-400/40"/><button aria-label="Post comment" disabled={!comment.trim()||addComment.isPending} onClick={()=>addComment.mutate({clipId:clip.id,text:comment})} className="grid size-9 place-items-center rounded-lg bg-violet-500/15 text-violet-300 transition hover:bg-violet-500/25 disabled:opacity-40"><Send size={14}/></button></div></div></div></article>;
}
