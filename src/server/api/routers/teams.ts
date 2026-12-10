import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { PrismaClient } from "@prisma/client";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "@/server/api/trpc";
import { PLATFORMS, REGIONS } from "@/team-options";
import { blockedIds, isBlocked, notify, openConversation, sendMessage } from "./social";

const POST_DAYS = 7;
const MAX_OPEN_POSTS = 3;

const userSelect = { select: { id: true, name: true, image: true } } as const;

/** Load a post with its accepted count; throws NOT_FOUND. */
async function loadPost(db: PrismaClient, id: string) {
  const post = await db.teamPost.findUnique({ where: { id }, include: { game: true, _count: { select: { members: { where: { status: "accepted" } } } } } });
  if (!post) throw new TRPCError({ code: "NOT_FOUND" });
  return { ...post, freeSlots: post.slots - post._count.members, isOpen: post.status === "open" && post.expiresAt > new Date() };
}

export const teamRouter = createTRPCRouter({
  list: publicProcedure.input(z.object({
    game: z.string().optional(),
    platform: z.enum(PLATFORMS).optional(),
    region: z.enum(REGIONS).optional(),
  }).optional()).query(async ({ ctx, input }) => {
    const me = ctx.session?.user?.id;
    const posts = await ctx.db.teamPost.findMany({
      where: {
        status: "open",
        expiresAt: { gt: new Date() },
        authorId: { notIn: await blockedIds(ctx.db, me) },
        ...(input?.game ? { game: { slug: input.game } } : {}),
        ...(input?.platform ? { platform: input.platform } : {}),
        ...(input?.region ? { region: input.region } : {}),
      },
      include: {
        game: true,
        author: userSelect,
        _count: { select: { members: { where: { status: "accepted" } } } },
        ...(me ? { members: { where: { userId: me }, select: { status: true } } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return posts.map(({ members, ...p }) => ({ ...p, freeSlots: p.slots - p._count.members, myStatus: members?.[0]?.status ?? null }));
  }),

  get: publicProcedure.input(z.object({ id: z.string() })).query(async ({ ctx, input }) => {
    const me = ctx.session?.user?.id;
    const post = await loadPost(ctx.db, input.id);
    const isAuthor = post.authorId === me;
    const [author, members] = await Promise.all([
      ctx.db.user.findUnique({ where: { id: post.authorId }, ...userSelect }),
      // Everyone sees the accepted team; only the author sees pending requests.
      ctx.db.teamMember.findMany({ where: { postId: post.id, status: isAuthor ? { in: ["accepted", "pending"] } : "accepted" }, include: { user: userSelect }, orderBy: { createdAt: "asc" } }),
    ]);
    const mine = me && !isAuthor ? await ctx.db.teamMember.findUnique({ where: { postId_userId: { postId: post.id, userId: me } }, select: { status: true } }) : null;
    return { ...post, author: author!, members, isAuthor, myStatus: mine?.status ?? null };
  }),

  create: protectedProcedure.input(z.object({
    game: z.string().min(1),
    title: z.string().trim().min(3).max(80),
    description: z.string().trim().max(500).optional(),
    platform: z.enum(PLATFORMS).optional(),
    region: z.enum(REGIONS).optional(),
    rank: z.string().trim().max(30).optional(),
    slots: z.number().int().min(1).max(9),
  })).mutation(async ({ ctx, input }) => {
    const game = await ctx.db.game.findUnique({ where: { slug: input.game } });
    if (!game) throw new TRPCError({ code: "NOT_FOUND", message: "Choose a valid game." });
    const open = await ctx.db.teamPost.count({ where: { authorId: ctx.userId, status: "open", expiresAt: { gt: new Date() } } });
    if (open >= MAX_OPEN_POSTS) throw new TRPCError({ code: "BAD_REQUEST", message: `You can have up to ${MAX_OPEN_POSTS} open posts. Close one first.` });
    return ctx.db.teamPost.create({
      data: {
        authorId: ctx.userId, gameId: game.id, title: input.title, slots: input.slots,
        description: input.description || null, platform: input.platform ?? null, region: input.region ?? null, rank: input.rank || null,
        expiresAt: new Date(Date.now() + POST_DAYS * 86_400_000),
      },
      select: { id: true },
    });
  }),

  close: protectedProcedure.input(z.object({ id: z.string() })).mutation(async ({ ctx, input }) => {
    const { count } = await ctx.db.teamPost.updateMany({ where: { id: input.id, authorId: ctx.userId }, data: { status: "closed" } });
    if (!count) throw new TRPCError({ code: "NOT_FOUND" });
    return { success: true };
  }),

  /** Ask to join: stores the request, opens a chat with the author and drops an intro message there. */
  request: protectedProcedure.input(z.object({ id: z.string() })).mutation(async ({ ctx, input }) => {
    const post = await loadPost(ctx.db, input.id);
    if (post.authorId === ctx.userId) throw new TRPCError({ code: "BAD_REQUEST", message: "This is your own post." });
    if (!post.isOpen) throw new TRPCError({ code: "BAD_REQUEST", message: "This post is closed." });
    if (post.freeSlots <= 0) throw new TRPCError({ code: "BAD_REQUEST", message: "This team is full." });
    if (await isBlocked(ctx.db, ctx.userId, post.authorId)) throw new TRPCError({ code: "FORBIDDEN", message: "You can't join this team." });
    const key = { postId_userId: { postId: post.id, userId: ctx.userId } };
    const existing = await ctx.db.teamMember.findUnique({ where: key });
    if (existing?.status === "declined") throw new TRPCError({ code: "FORBIDDEN", message: "The author declined your request." });
    if (!existing) await ctx.db.teamMember.create({ data: key.postId_userId });
    const conversation = await openConversation(ctx.db, ctx.userId, post.authorId);
    if (!existing) {
      await sendMessage(ctx.db, conversation.id, ctx.userId, `Hi! I'd like to join your ${post.game.name} team: “${post.title}”.`);
      await notify(ctx.db, { userId: post.authorId, type: "team_request", actorId: ctx.userId, teamPostId: post.id });
    }
    return { conversationId: conversation.id };
  }),

  /** Author accepts or declines a pending request. */
  respond: protectedProcedure.input(z.object({ id: z.string(), userId: z.string(), accept: z.boolean() })).mutation(async ({ ctx, input }) => {
    const post = await loadPost(ctx.db, input.id);
    if (post.authorId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" });
    const key = { postId_userId: { postId: post.id, userId: input.userId } };
    const member = await ctx.db.teamMember.findUnique({ where: key });
    if (!member || member.status !== "pending") throw new TRPCError({ code: "NOT_FOUND" });
    if (input.accept && post.freeSlots <= 0) throw new TRPCError({ code: "BAD_REQUEST", message: "The team is already full." });
    await ctx.db.teamMember.update({ where: key, data: { status: input.accept ? "accepted" : "declined" } });
    if (input.accept) await notify(ctx.db, { userId: input.userId, type: "team_accepted", actorId: ctx.userId, teamPostId: post.id });
    return { success: true, freeSlots: post.freeSlots - (input.accept ? 1 : 0) };
  }),

  /** My posts and the teams I asked to join. */
  mine: protectedProcedure.query(async ({ ctx }) => {
    const [posts, requests] = await Promise.all([
      ctx.db.teamPost.findMany({ where: { authorId: ctx.userId }, include: { game: true, _count: { select: { members: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
      ctx.db.teamMember.findMany({ where: { userId: ctx.userId }, include: { post: { include: { game: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
    ]);
    return { posts, requests };
  }),
});
