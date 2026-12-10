import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { PrismaClient } from "@prisma/client";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { weekRange } from "@/clip-url";

type Db = PrismaClient;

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

type NotificationType = "follow" | "like" | "comment" | "top";
export async function notify(db: Db, n: { userId: string; type: NotificationType; actorId?: string; clipId?: string }) {
  if (n.actorId === n.userId) return;
  if (n.actorId && (await isBlocked(db, n.userId, n.actorId))) return;
  // Follow/like/top: one notification per actor+target, so toggling doesn't spam.
  if (n.type !== "comment" && (await db.notification.count({ where: { userId: n.userId, type: n.type, actorId: n.actorId ?? null, clipId: n.clipId ?? null } }))) return;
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
  open: protectedProcedure.input(z.object({ userId: z.string() })).mutation(async ({ ctx, input }) => {
    if (input.userId === ctx.userId) throw new TRPCError({ code: "BAD_REQUEST", message: "You can't message yourself." });
    if (!(await ctx.db.user.count({ where: { id: input.userId } }))) throw new TRPCError({ code: "NOT_FOUND" });
    if (await isBlocked(ctx.db, ctx.userId, input.userId)) throw new TRPCError({ code: "FORBIDDEN", message: "You can't message this player." });
    const key = pairKey(ctx.userId, input.userId);
    const conversation = await ctx.db.conversation.upsert({
      where: { pairKey: key },
      update: {},
      create: { pairKey: key, members: { create: [{ userId: ctx.userId }, { userId: input.userId }] } },
      select: { id: true },
    });
    return conversation;
  }),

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
    const now = new Date();
    const [message] = await ctx.db.$transaction([
      ctx.db.message.create({ data: { conversationId: input.conversationId, senderId: ctx.userId, text: input.text, createdAt: now } }),
      ctx.db.conversation.update({ where: { id: input.conversationId }, data: { updatedAt: now } }),
      ctx.db.conversationMember.update({ where: { conversationId_userId: { conversationId: input.conversationId, userId: ctx.userId } }, data: { lastReadAt: now } }),
    ]);
    return message;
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
    include: { actor: { select: { id: true, name: true, image: true } }, clip: { select: { id: true, title: true, game: { select: { name: true } } } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  })),
  unreadCount: protectedProcedure.query(({ ctx }) => ctx.db.notification.count({ where: { userId: ctx.userId, readAt: null } })),
  readAll: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.db.notification.updateMany({ where: { userId: ctx.userId, readAt: null }, data: { readAt: new Date() } });
    return { success: true };
  }),
});
