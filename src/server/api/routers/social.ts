import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { AppDb } from "@/server/db";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { weekRange } from "@/clip-url";

type Db = AppDb;

/** True if either user has blocked the other. */
export async function isBlocked(db: Db, a: string, b: string) {
  return (await db.block.count({ where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] } })) > 0;
}

/** Ids of users I blocked or who blocked me (to hide them from lists). */
export async function blockedIds(db: Db, me: string | undefined) {
  if (!me) return [];
  const rows = await db.block.findMany({ where: { OR: [{ blockerId: me }, { blockedId: me }] }, select: { blockerId: true, blockedId: true } });
  return rows.map((r) => (r.blockerId === me ? r.blockedId : r.blockerId));
}

type NotificationType = "follow" | "like" | "comment" | "top" | "team_request" | "team_accepted";
export async function notify(db: Db, n: { userId: string; type: NotificationType; actorId?: string; clipId?: string; teamPostId?: string }) {
  if (n.actorId === n.userId) return;
  if (n.actorId && (await isBlocked(db, n.userId, n.actorId))) return;
  // Everything but comments: one notification per actor+target, so toggling doesn't spam.
  if (n.type !== "comment" && (await db.notification.count({ where: { userId: n.userId, type: n.type, actorId: n.actorId ?? null, clipId: n.clipId ?? null, teamPostId: n.teamPostId ?? null } }))) return;
  await db.notification.create({ data: n });
}

/** After a like: if the clip is now in its game's weekly top 5, tell the author once. */
export async function notifyIfTop(db: Db, clipId: string) {
  const clip = await db.clip.findUnique({ where: { id: clipId }, select: { id: true, userId: true, gameId: true, likes: true, createdAt: true } });
  if (!clip) return;
  const { start, end } = weekRange(new Date());
  if (clip.createdAt < start || clip.createdAt >= end) return;
  // Same ordering as clip.top: likes desc, then oldest first.
  const ahead = await db.clip.count({ where: { gameId: clip.gameId, createdAt: { gte: start, lt: end }, OR: [{ likes: { gt: clip.likes } }, { likes: clip.likes, createdAt: { lt: clip.createdAt } }] } });
  if (ahead < 5) await notify(db, { userId: clip.userId, type: "top", clipId: clip.id });
}

const pairKey = (a: string, b: string) => [a, b].sort().join(":");

/** Open (or reuse) the 1:1 chat between two users. Throws if one blocked the other. */
export async function openConversation(db: Db, me: string, other: string) {
  if (other === me) throw new TRPCError({ code: "BAD_REQUEST", message: "You can't message yourself." });
  if (!(await db.user.count({ where: { id: other } }))) throw new TRPCError({ code: "NOT_FOUND" });
  if (await isBlocked(db, me, other)) throw new TRPCError({ code: "FORBIDDEN", message: "You can't message this player." });
  const key = pairKey(me, other);
  return db.conversation.upsert({
    where: { pairKey: key },
    update: {},
    create: { pairKey: key, members: { create: [{ userId: me }, { userId: other }] } },
    select: { id: true },
  });
}

/** Store a message, bump the chat's activity and mark it read for the sender. */
export async function sendMessage(db: Db, conversationId: string, senderId: string, text: string) {
  const now = new Date();
  const [message] = await db.$transaction([
    db.message.create({ data: { conversationId, senderId, text, createdAt: now } }),
    db.conversation.update({ where: { id: conversationId }, data: { updatedAt: now } }),
    db.conversationMember.update({ where: { conversationId_userId: { conversationId, userId: senderId } }, data: { lastReadAt: now } }),
  ]);
  return message;
}

async function membership(db: Db, conversationId: string, userId: string) {
  const conversation = await db.conversation.findFirst({
    where: { id: conversationId, members: { some: { userId } } },
    include: { members: { include: { user: { select: { id: true, name: true, image: true } } } } },
  });
  if (!conversation) throw new TRPCError({ code: "NOT_FOUND" });
  const other = conversation.members.find((m) => m.userId !== userId)!.user;
  return { conversation, other };
}

export const chatRouter = createTRPCRouter({
  /** Open (or reuse) the 1:1 chat with a user. */
  open: protectedProcedure.input(z.object({ userId: z.string() })).mutation(({ ctx, input }) => openConversation(ctx.db, ctx.userId, input.userId)),

  list: protectedProcedure.query(async ({ ctx }) => {
    // ponytail: last 50 chats, no pagination; add a cursor when people have more.
    const rows = await ctx.db.conversationMember.findMany({
      where: { userId: ctx.userId },
      include: { conversation: { include: {
        members: { where: { userId: { not: ctx.userId } }, include: { user: { select: { id: true, name: true, image: true } } } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      } } },
      orderBy: { conversation: { updatedAt: "desc" } },
      take: 50,
    });
    const unread = await unreadByConversation(ctx.db, ctx.userId);
    return rows
      .filter((r) => r.conversation.messages.length)
      .map((r) => ({ id: r.conversationId, other: r.conversation.members[0].user, last: r.conversation.messages[0], unread: unread.get(r.conversationId) ?? 0 }));
  }),

  /** Total unread messages, for the nav badge. */
  unreadCount: protectedProcedure.query(async ({ ctx }) => [...(await unreadByConversation(ctx.db, ctx.userId)).values()].reduce((a, b) => a + b, 0)),

  messages: protectedProcedure.input(z.object({ conversationId: z.string() })).query(async ({ ctx, input }) => {
    const { other } = await membership(ctx.db, input.conversationId, ctx.userId);
    // ponytail: polling refetches the last 100 messages; switch to an `after` cursor if chats get long.
    const messages = await ctx.db.message.findMany({ where: { conversationId: input.conversationId }, orderBy: { createdAt: "desc" }, take: 100 });
    return { other, blocked: await isBlocked(ctx.db, ctx.userId, other.id), messages: messages.reverse() };
  }),

  send: protectedProcedure.input(z.object({ conversationId: z.string(), text: z.string().trim().min(1).max(1000) })).mutation(async ({ ctx, input }) => {
    const { other } = await membership(ctx.db, input.conversationId, ctx.userId);
    if (await isBlocked(ctx.db, ctx.userId, other.id)) throw new TRPCError({ code: "FORBIDDEN", message: "You can't message this player." });
    return sendMessage(ctx.db, input.conversationId, ctx.userId, input.text);
  }),

  read: protectedProcedure.input(z.object({ conversationId: z.string() })).mutation(async ({ ctx, input }) => {
    await membership(ctx.db, input.conversationId, ctx.userId);
    await ctx.db.conversationMember.update({ where: { conversationId_userId: { conversationId: input.conversationId, userId: ctx.userId } }, data: { lastReadAt: new Date() } });
    return { success: true };
  }),
});

async function unreadByConversation(db: Db, userId: string) {
  const rows = await db.$queryRaw<{ conversationId: string; count: bigint }[]>`
    SELECT m."conversationId", COUNT(*) AS count
    FROM "Message" m
    JOIN "ConversationMember" cm ON cm."conversationId" = m."conversationId" AND cm."userId" = ${userId}
    WHERE m."senderId" <> ${userId} AND m."createdAt" > cm."lastReadAt"
    GROUP BY m."conversationId"`;
  return new Map(rows.map((r) => [r.conversationId, Number(r.count)]));
}

export const safetyRouter = createTRPCRouter({
  /** Toggle a block. Blocking also removes follows in both directions. */
  blocked: protectedProcedure.query(async ({ ctx }) => (await ctx.db.block.findMany({
    where: { blockerId: ctx.userId },
    include: { blocked: { select: { id: true, name: true, image: true } } },
    orderBy: { createdAt: "desc" },
  })).map((b) => b.blocked)),
  block: protectedProcedure.input(z.object({ userId: z.string() })).mutation(async ({ ctx, input }) => {
    if (input.userId === ctx.userId) throw new TRPCError({ code: "BAD_REQUEST" });
    const key = { blockerId_blockedId: { blockerId: ctx.userId, blockedId: input.userId } };
    if (await ctx.db.block.findUnique({ where: key })) {
      await ctx.db.block.delete({ where: key });
      return { blocked: false };
    }
    if (!(await ctx.db.user.count({ where: { id: input.userId } }))) throw new TRPCError({ code: "NOT_FOUND" });
    await ctx.db.$transaction([
      ctx.db.block.create({ data: key.blockerId_blockedId }),
      ctx.db.follow.deleteMany({ where: { OR: [{ followerId: ctx.userId, followingId: input.userId }, { followerId: input.userId, followingId: ctx.userId }] } }),
    ]);
    return { blocked: true };
  }),

  report: protectedProcedure.input(z.object({
    userId: z.string(),
    reason: z.enum(["spam", "harassment", "inappropriate", "impersonation", "other"]),
    details: z.string().trim().max(500).optional(),
  })).mutation(async ({ ctx, input }) => {
    if (input.userId === ctx.userId) throw new TRPCError({ code: "BAD_REQUEST" });
    if (!(await ctx.db.user.count({ where: { id: input.userId } }))) throw new TRPCError({ code: "NOT_FOUND" });
    // One open report per reporter+user: a repeat updates it instead of piling up.
    const open = await ctx.db.report.findFirst({ where: { reporterId: ctx.userId, reportedId: input.userId, status: "open" }, select: { id: true } });
    const data = { reason: input.reason, details: input.details || null };
    if (open) await ctx.db.report.update({ where: { id: open.id }, data });
    else await ctx.db.report.create({ data: { ...data, reporterId: ctx.userId, reportedId: input.userId } });
    return { success: true };
  }),
});

export const notificationRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) => ctx.db.notification.findMany({
    where: { userId: ctx.userId },
    include: { actor: { select: { id: true, name: true, image: true } }, clip: { select: { id: true, title: true, game: { select: { name: true } } } }, teamPost: { select: { id: true, title: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  })),
  unreadCount: protectedProcedure.query(({ ctx }) => ctx.db.notification.count({ where: { userId: ctx.userId, readAt: null } })),
  readAll: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.notification.updateMany({ where: { userId: ctx.userId, readAt: null }, data: { readAt: new Date() } });
    return { success: true };
  }),
});
