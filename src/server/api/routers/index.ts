import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "@/server/api/trpc";

export const appRouter = createTRPCRouter({
  game: createTRPCRouter({ all: publicProcedure.query(({ ctx }) => ctx.db.game.findMany({ orderBy: { name: "asc" } })) }),
  clip: createTRPCRouter({
    feed: publicProcedure.input(z.object({ game: z.string().optional() }).optional()).query(({ ctx, input }) => ctx.db.clip.findMany({ where: input?.game ? { game: { slug: input.game } } : undefined, include: { game: true, user: true, _count: { select: { comments: true } }, likers: { where: { userId: ctx.session?.user?.id ?? "" }, select: { userId: true } } }, orderBy: { createdAt: "desc" } })),
    create: protectedProcedure.input(z.object({ title: z.string().trim().min(3).max(120), url: z.string().url(), game: z.string().min(1) })).mutation(async ({ ctx, input }) => {
      const game = await ctx.db.game.findUnique({ where: { slug: input.game } });
      if (!game) throw new TRPCError({ code: "NOT_FOUND", message: "Choose a valid game." });
      const host = new URL(input.url).hostname.replace(/^www\./, "");
      if (!["youtube.com", "youtu.be", "twitch.tv", "kick.com"].some((domain) => host === domain || host.endsWith(`.${domain}`))) throw new TRPCError({ code: "BAD_REQUEST", message: "Use a YouTube, Twitch, or Kick link." });
      return ctx.db.clip.create({ data: { title: input.title, url: input.url, gameId: game.id, userId: ctx.userId }, include: { game: true, user: true, _count: { select: { comments: true } }, likers: true } });
    }),
    like: protectedProcedure.input(z.object({ clipId: z.string() })).mutation(async ({ ctx, input }) => {
      const key = { userId_clipId: { userId: ctx.userId, clipId: input.clipId } };
      const existing = await ctx.db.clipLike.findUnique({ where: key });
      return existing ? ctx.db.$transaction([ctx.db.clipLike.delete({ where: key }), ctx.db.clip.update({ where: { id: input.clipId }, data: { likes: { decrement: 1 } }, select: { likes: true } })]).then(([, clip]) => ({ liked: false, likes: clip.likes })) : ctx.db.$transaction([ctx.db.clipLike.create({ data: { userId: ctx.userId, clipId: input.clipId } }), ctx.db.clip.update({ where: { id: input.clipId }, data: { likes: { increment: 1 } }, select: { likes: true } })]).then(([, clip]) => ({ liked: true, likes: clip.likes }));
    }),
    comment: protectedProcedure.input(z.object({ clipId: z.string(), text: z.string().trim().min(1).max(500) })).mutation(({ ctx, input }) => ctx.db.comment.create({ data: { ...input, userId: ctx.userId }, include: { user: true } })),
  }),
  user: createTRPCRouter({
    explore: publicProcedure.input(z.object({ game: z.string().optional() }).optional()).query(({ ctx, input }) => ctx.db.user.findMany({ where: { games: input?.game ? { some: { game: { slug: input.game } } } : undefined, id: { not: ctx.session?.user?.id } }, include: { games: { include: { game: true } }, _count: { select: { followers: true } }, ...(ctx.session?.user?.id ? { followers: { where: { followerId: ctx.session.user.id }, select: { followerId: true } } } : {}) }, orderBy: { createdAt: "desc" } })),
    profile: publicProcedure.input(z.object({ id: z.string() })).query(async ({ ctx, input }) => {
      const user = await ctx.db.user.findUnique({ where: { id: input.id }, include: { games: { include: { game: true } }, clips: { include: { game: true, _count: { select: { comments: true } } }, orderBy: { createdAt: "desc" } }, _count: { select: { followers: true, following: true } }, ...(ctx.session?.user?.id ? { followers: { where: { followerId: ctx.session.user.id }, select: { followerId: true } } } : {}) } });
      if (!user) throw new TRPCError({ code: "NOT_FOUND" });
      return user;
    }),
    setGames: protectedProcedure.input(z.object({ gameIds: z.array(z.string()).max(30) })).mutation(async ({ ctx, input }) => {
      const uniqueIds = [...new Set(input.gameIds)];
      await ctx.db.$transaction(async (tx) => {
        await tx.userGame.deleteMany({ where: { userId: ctx.userId } });
        if (uniqueIds.length) await tx.userGame.createMany({ data: uniqueIds.map((gameId) => ({ userId: ctx.userId, gameId })) });
      });
      return { success: true };
    }),
    follow: protectedProcedure.input(z.object({ userId: z.string() })).mutation(async ({ ctx, input }) => {
      if (ctx.userId === input.userId) throw new TRPCError({ code: "BAD_REQUEST" });
      const where = { followerId_followingId: { followerId: ctx.userId, followingId: input.userId } };
      const existing = await ctx.db.follow.findUnique({ where });
      if (existing) { await ctx.db.follow.delete({ where }); return { following: false }; }
      await ctx.db.follow.create({ data: where.followerId_followingId }); return { following: true };
    }),
  }),
  discord: createTRPCRouter({
    all: publicProcedure.input(z.object({ game: z.string().optional() }).optional()).query(({ ctx, input }) => ctx.db.discordServer.findMany({ where: input?.game ? { game: { slug: input.game } } : undefined, include: { game: true }, orderBy: { createdAt: "desc" } })),
    submit: protectedProcedure.input(z.object({ name: z.string().trim().min(2).max(80), url: z.string().url().refine((value) => ["https:", "http:"].includes(new URL(value).protocol)), game: z.string().min(1) })).mutation(async ({ ctx, input }) => {
      const game = await ctx.db.game.findUnique({ where: { slug: input.game } });
      if (!game) throw new TRPCError({ code: "NOT_FOUND", message: "Choose a valid game." });
      return ctx.db.discordServer.create({ data: { name: input.name, url: input.url, gameId: game.id }, include: { game: true } });
    }),
  }),
});
export type AppRouter = typeof appRouter;
