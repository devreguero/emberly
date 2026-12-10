"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, MoreHorizontal, Send } from "lucide-react";
import { api } from "@/trpc/react";
import { Avatar } from "@/components/ui";
import { SafetyActions } from "@/components/safety-actions";

export default function ChatPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session, status } = useSession();
  const me = session?.user?.id;
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const utils = api.useUtils();
  // ponytail: polls every 3 s instead of a realtime service (cost decision); fine for 1:1 chats.
  const chat = api.chat.messages.useQuery({ conversationId: id }, { enabled: status === "authenticated", refetchInterval: 3_000, retry: false });
  const read = api.chat.read.useMutation({ onSuccess: () => Promise.all([utils.chat.unreadCount.invalidate(), utils.chat.list.invalidate()]) });
  const send = api.chat.send.useMutation({ onSuccess: () => { setText(""); return utils.chat.messages.invalidate({ conversationId: id }); } });

  const lastId = chat.data?.messages.at(-1)?.id;
  // Mark as read and scroll down whenever a new message arrives.
  useEffect(() => {
    if (!lastId) return;
    read.mutate({ conversationId: id });
    bottom.current?.scrollIntoView({ block: "end" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId, id]);

  if (status === "unauthenticated") return <div className="py-24 text-center text-sm text-zinc-300"><Link href={`/login?callbackUrl=/messages/${id}`} className="font-bold text-violet-300 underline">Sign in</Link> to see this chat.</div>;
  if (status === "loading" || chat.isLoading) return <div role="status" aria-label="Loading chat" className="mx-auto h-96 max-w-2xl animate-pulse rounded-2xl bg-white/[.03]" />;
  if (chat.error?.data?.code === "NOT_FOUND") return <div className="py-24 text-center"><h1 className="text-xl font-bold">Chat not found</h1><Link href="/messages" className="mt-3 inline-block text-sm text-violet-300">Back to messages</Link></div>;
  if (!chat.data) return <div role="alert" className="py-24 text-center text-sm text-zinc-300">Could not load this chat. <button onClick={() => chat.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>;

  const { other, blocked, messages } = chat.data;
  return <div className="mx-auto flex h-[calc(100dvh-68px-9rem)] max-w-2xl flex-col md:h-[calc(100dvh-68px-6rem)]">
    <header className="flex items-center gap-3 border-b border-white/[.08] pb-3">
      <Link href="/messages" aria-label="Back to messages" className="grid size-9 place-items-center rounded-lg text-zinc-400 hover:bg-white/[.06]"><ArrowLeft size={18} /></Link>
      <Link href={`/profile/${other.id}`} className="flex min-w-0 flex-1 items-center gap-2"><Avatar name={other.name} image={other.image} size="size-9" /><span className="truncate font-bold">{other.name ?? "Player"}</span></Link>
      <button onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Chat options" className="grid size-9 place-items-center rounded-lg text-zinc-400 hover:bg-white/[.06]"><MoreHorizontal size={18} /></button>
    </header>
    {menu && <div className="border-b border-white/[.08] py-2"><SafetyActions userId={other.id} name={other.name ?? "this player"} blocked={blocked} onChange={() => chat.refetch()} /></div>}

    <ol aria-label="Messages" aria-live="polite" className="flex-1 space-y-2 overflow-y-auto py-4">
      {!messages.length && <li className="py-10 text-center text-sm text-zinc-500">Say hi to {other.name ?? "this player"} 👋</li>}
      {messages.map(m => {
        const mine = m.senderId === me;
        return <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
          <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "rounded-br-md bg-violet-500 text-white" : "rounded-bl-md bg-white/[.07] text-zinc-100"}`}>
            <p className="whitespace-pre-wrap break-words">{m.text}</p>
            <time dateTime={new Date(m.createdAt).toISOString()} className={`mt-0.5 block text-right text-[10px] ${mine ? "text-violet-100/70" : "text-zinc-500"}`}>{new Date(m.createdAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</time>
          </div>
        </li>;
      })}
      <div ref={bottom} />
    </ol>

    {blocked ? <p role="status" className="border-t border-white/[.08] py-4 text-center text-xs text-zinc-500">You can’t send messages in this chat.</p> :
      <form onSubmit={e => { e.preventDefault(); if (text.trim()) send.mutate({ conversationId: id, text }); }} className="flex items-end gap-2 border-t border-white/[.08] pt-3">
        <textarea aria-label="Message" rows={1} maxLength={1000} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} placeholder="Message…" className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5 text-sm outline-none focus:border-violet-400/50" />
        <button aria-label="Send" disabled={!text.trim() || send.isPending} className="grid size-11 place-items-center rounded-xl bg-violet-500 text-white hover:bg-violet-400 disabled:opacity-40"><Send size={17} /></button>
      </form>}
    {send.error && <p role="alert" className="pt-2 text-xs text-rose-300">{send.error.data?.code === "FORBIDDEN" ? send.error.message : "Could not send. Please try again."}</p>}
  </div>;
}
