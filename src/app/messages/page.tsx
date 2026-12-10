"use client";

import Link from "next/link";
import { Send } from "lucide-react";
import { useSession } from "next-auth/react";
import { api } from "@/trpc/react";
import { Avatar, PageTitle } from "@/components/ui";

export default function InboxPage() {
  const { data: session, status } = useSession();
  const me = session?.user?.id;
  const chats = api.chat.list.useQuery(undefined, { enabled: status === "authenticated", refetchInterval: 5_000 });

  if (status === "unauthenticated") return <div className="py-24 text-center text-sm text-zinc-300"><Link href="/login?callbackUrl=/messages" className="font-bold text-violet-300 underline">Sign in</Link> to see your messages.</div>;

  return <>
    <PageTitle eyebrow="Inbox" title="Messages" description="Your private chats." />
    <div className="mx-auto max-w-2xl">
      {status === "loading" || chats.isLoading ? <div role="status" aria-label="Loading chats" className="h-48 animate-pulse rounded-2xl bg-white/[.03]" />
        : chats.isError ? <div role="alert" className="py-12 text-center text-sm text-zinc-300">Could not load your messages. <button onClick={() => chats.refetch()} className="font-bold text-violet-300 underline">Try again</button></div>
        : !chats.data?.length ? <div className="rounded-2xl border border-dashed border-white/10 px-6 py-16 text-center">
            <Send className="mx-auto mb-4 text-violet-300" />
            <h2 className="font-bold">No messages yet</h2>
            <p className="mt-2 text-sm text-zinc-500">Open a player’s profile and tap “Message” to start a chat.</p>
            <Link href="/explore" className="mt-4 inline-block text-xs font-bold text-violet-300 underline">Find players</Link>
          </div>
        : <ul className="divide-y divide-white/[.06] overflow-hidden rounded-2xl border border-white/[.08] bg-[#11111a]">{chats.data.map(c =>
            <li key={c.id}><Link href={`/messages/${c.id}`} className="flex items-center gap-3 p-4 hover:bg-white/[.03]">
              <Avatar name={c.other.name} image={c.other.image} size="size-11" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2"><span className={`truncate text-sm ${c.unread ? "font-black text-white" : "font-semibold"}`}>{c.other.name ?? "Player"}</span><span className="shrink-0 text-[11px] text-zinc-500">{new Date(c.last.createdAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}</span></div>
                <p className={`truncate text-xs ${c.unread ? "text-zinc-200" : "text-zinc-500"}`}>{c.last.senderId === me ? "You: " : ""}{c.last.text}</p>
              </div>
              {c.unread > 0 && <span aria-label={`${c.unread} unread`} className="grid min-w-5 place-items-center rounded-full bg-violet-500 px-1.5 text-[10px] font-black leading-5">{c.unread}</span>}
            </Link></li>)}</ul>}
    </div>
  </>;
}
