import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { parseClipUrl, parseDiscordInvite, weekRange } from "@/clip-url";
import { hashPassword, PASSWORD_MAX, PASSWORD_MIN, verifyPassword } from "@/password";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "@/server/api/trpc";
import { teamRouter } from "./teams";
import { blockedIds, chatRouter, isBlocked, notificationRouter, notify, notifyIfTop, safetyRouter } from "./social";

export const appRouter = createTRPCRouter({
  game: createTRPCRouter({ all: publicProcedure.query(({ ctx }) => ctx.db.game.findMany({ orderBy: { name: "asc" } })) }),
  clip: createTRPCRouter({
    feed: publicProcedure.input(z.object({ game: z.string().optional() }).optional()).query(({ ctx, input }) => ctx.db.clip.findMany({ where: input?.game ? { game: { slug: input.game } } : undefined, include: { game: true, user: true, _count: { select: { comments: true } }, likers: { where: { userId: ctx.session?.user?.id ?? "" }, select: { userId: true } } }, orderBy: { createdAt: "desc" } })),
    create: protectedProcedure.input(z.object({ title: z.string().trim().min(3).max(120), url: z.string().url(), game: z.string().min(1) })).mutation(async ({ ctx, input }) => {
      const game = await ctx.db.game.findUnique({ where: { slug: input.game } });
      if (!game) throw new TRPCError({ code: "NOT_FOUND", message: "Choose a valid game." });
      if (!parseClipUrl(input.url)) throw new TRPCError({ code: "BAD_REQUEST", message: "Use a YouTube video, Twitch clip/video/channel, or Kick channel/clip link." });
      return ctx.db.clip.create({ data: { title: input.title, url: input.url, gameId: game.id, userId: ctx.userId }, include: { game: true, user: true, _count: { select: { comments: true } }, likers: true } });
    }),
    like: protectedProcedure.input(z.object({ clipId: z.string() })).mutation(async ({ ctx, input }) => {
      const key = { userId_clipId: { userId: ctx.userId, clipId: input.clipId } };
      const existing = await ctx.db.clipLike.findUnique({ where: key });
      if (existing) {
        const [, clip] = await ctx.db.$transaction([ctx.db.clipLike.delete({ where: key }), ctx.db.clip.update({ where: { id: input.clipId }, data: { likes: { decrement: 1 } }, select: { likes: true } })]);
        return { liked: false, likes: clip.likes };
      }
      const owner = await ctx.db.clip.findUnique({ where: { id: input.clipId }, select: { userId: true } });
      if (!owner) throw new TRPCError({ code: "NOT_FOUND" });
      const [, clip] = await ctx.db.$transaction([ctx.db.clipLike.create({ data: { userId: ctx.userId, clipId: input.clipId } }), ctx.db.clip.update({ where: { id: input.clipId }, data: { likes: { increment: 1 } }, select: { likes: true } })]);
      await notify(ctx.db, { userId: owner.userId, type: "like", actorId: ctx.userId, clipId: input.clipId });
      await notifyIfTop(ctx.db, input.clipId);
      return { liked: true, likes: clip.likes };
    }),
    comment: protectedProcedure.input(z.object({ clipId: z.string(), text: z.string().trim().min(1).max(500) })).mutation(async ({ ctx, input }) => {
      const clip = await ctx.db.clip.findUnique({ where: { id: input.clipId }, select: { userId: true } });
      if (!clip) throw new TRPCError({ code: "NOT_FOUND" });
      const comment = await ctx.db.comment.create({ data: { ...input, userId: ctx.userId }, include: { user: true } });
      await notify(ctx.db, { userId: clip.userId, type: "comment", actorId: ctx.userId, clipId: input.clipId });
      return comment;
    }),
    comments: publicProcedure.input(z.object({ clipId: z.string() })).query(({ ctx, input }) => ctx.db.comment.findMany({ where: { clipId: input.clipId }, include: { user: { select: { id: true, name: true, image: true } } }, orderBy: { createdAt: "asc" }, take: 200 })),
    deleteComment: protectedProcedure.input(z.object({ id: z.string() })).mutation(async ({ ctx, input }) => {
      const { count } = await ctx.db.comment.deleteMany({ where: { id: input.id, userId: ctx.userId } });
      if (!count) throw new TRPCError({ code: "NOT_FOUND" });
      return { success: true };
    }),
    // Top 5 per game among clips posted in the given week (Mon-Sun, UTC), ranked by likes.
    top: publicProcedure.input(z.object({ game: z.string().optional(), week: z.enum(["current", "previous"]).default("current") })).query(async ({ ctx, input }) => {
      const { start, end } = weekRange(new Date(), input.week === "previous" ? -1 : 0);
      // ponytail: ranks in JS over the week's clips; move to SQL window function if a week holds >10k clips.
      const clips = await ctx.db.clip.findMany({
        where: { createdAt: { gte: start, lt: end }, likes: { gt: 0 }, ...(input.game ? { game: { slug: input.game } } : {}) },
        include: { game: true, user: true, _count: { select: { comments: true } }, likers: { where: { userId: ctx.session?.user?.id ?? "" }, select: { userId: true } } },
        orderBy: [{ likes: "desc" }, { createdAt: "asc" }],
      });
      const perGame = new Map<string, typeof clips>();
      for (const clip of clips) {
        const list = perGame.get(clip.game.slug) ?? [];
        if (list.length < 5) perGame.set(clip.game.slug, [...list, clip]);
      }
      return { start, end, groups: [...perGame.values()].map((list) => ({ game: list[0].game, clips: list })).sort((a, b) => a.game.name.localeCompare(b.game.name)) };
    }),
  }),
  user: createTRPCRouter({
    explore: publicProcedure.input(z.object({ game: z.string().optional(), q: z.string().trim().max(40).optional() }).optional()).query(async ({ ctx, input }) => ctx.db.user.findMany({ take: 60, where: { ...(input?.q ? { name: { contains: input.q, mode: "insensitive" as const } } : {}), games: input?.game ? { some: { game: { slug: input.game } } } : undefined, id: { notIn: [ctx.session?.user?.id ?? "", ...(await blockedIds(ctx.db, ctx.session?.user?.id))] } }, include: { games: { include: { game: true } }, _count: { select: { followers: true } }, ...(ctx.session?.user?.id ? { followers: { where: { followerId: ctx.session.user.id }, select: { followerId: true } } } : {}) }, orderBy: { createdAt: "desc" } })),
    profile: publicProcedure.input(z.object({ id: z.string() })).query(async ({ ctx, input }) => {
      const user = await ctx.db.user.findUnique({ where: { id: input.id }, include: { games: { include: { game: true } }, clips: { include: { game: true, _count: { select: { comments: true } }, likers: { where: { userId: ctx.session?.user?.id ?? "" }, select: { userId: true } } }, orderBy: { createdAt: "desc" } }, _count: { select: { followers: true, following: true } }, ...(ctx.session?.user?.id ? { followers: { where: { followerId: ctx.session.user.id }, select: { followerId: true } } } : {}) } });
      if (!user) throw new TRPCError({ code: "NOT_FOUND" });
      const me = ctx.session?.user?.id;
      const blockedByMe = Boolean(me && (await ctx.db.block.count({ where: { blockerId: me, blockedId: user.id } })));
      return { ...user, blockedByMe };
    }),
    register: publicProcedure.input(z.object({
      name: z.string().trim().min(2).max(40),
      email: z.string().trim().toLowerCase().email().max(254),
      password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
    })).mutation(async ({ ctx, input }) => {
      // ponytail: no rate limit on sign-up yet; add one before launch (SCRUM-10).
      if (await ctx.db.user.findUnique({ where: { email: input.email }, select: { id: true } })) throw new TRPCError({ code: "CONFLICT", message: "An account with this email already exists. Sign in instead." });
      await ctx.db.user.create({ data: { name: input.name, email: input.email, passwordHash: await hashPassword(input.password) } });
      return { success: true };
    }),
    // Settings: account details that are only shown to their owner.
    me: protectedProcedure.query(async ({ ctx }) => {
      const u = await ctx.db.user.findUnique({ where: { id: ctx.userId }, select: { email: true, createdAt: true, passwordHash: true } });
      if (!u) throw new TRPCError({ code: "NOT_FOUND" });
      return { email: u.email, createdAt: u.createdAt, hasPassword: Boolean(u.passwordHash) };
    }),
    changePassword: protectedProcedure.input(z.object({ current: z.string().max(PASSWORD_MAX).optional(), next: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX) })).mutation(async ({ ctx, input }) => {
      const u = await ctx.db.user.findUnique({ where: { id: ctx.userId }, select: { passwordHash: true } });
      // Accounts made with Google or an email link have no password yet: they can set one.
      if (u?.passwordHash && !(await verifyPassword(input.current ?? "", u.passwordHash))) throw new TRPCError({ code: "BAD_REQUEST", message: "Your current password is not correct." });
      await ctx.db.user.update({ where: { id: ctx.userId }, data: { passwordHash: await hashPassword(input.next) } });
      return { success: true };
    }),
    // Deletes the account and everything it owns (relations cascade). 1:1 chats go too,
    // so the other person is not left with a conversation that has no partner.
    deleteAccount: protectedProcedure.input(z.object({ password: z.string().max(PASSWORD_MAX).optional(), confirm: z.literal("DELETE") })).mutation(async ({ ctx, input }) => {
      const u = await ctx.db.user.findUnique({ where: { id: ctx.userId }, select: { passwordHash: true } });
      if (!u) throw new TRPCError({ code: "NOT_FOUND" });
      if (u.passwordHash && !(await verifyPassword(input.password ?? "", u.passwordHash))) throw new TRPCError({ code: "BAD_REQUEST", message: "Your password is not correct." });
      await ctx.db.$transaction([
        ctx.db.conversation.deleteMany({ where: { members: { some: { userId: ctx.userId } } } }),
        ctx.db.user.delete({ where: { id: ctx.userId } }),
      ]);
      return { success: true };
    }),
    updateProfile: protectedProcedure.input(z.object({
      name: z.string().trim().min(2).max(40),
      bio: z.string().trim().max(160),
      games: z.array(z.object({ gameId: z.string(), platform: z.string().trim().max(20).optional(), level: z.string().trim().max(30).optional() })).max(30),
    })).mutation(async ({ ctx, input }) => {
      const games = [...new Map(input.games.map((g) => [g.gameId, g])).values()];
      if (games.length && (await ctx.db.game.count({ where: { id: { in: games.map((g) => g.gameId) } } })) !== games.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Choose valid games." });
      await ctx.db.$transaction([
        ctx.db.user.update({ where: { id: ctx.userId }, data: { name: input.name, bio: input.bio || null } }),
        ctx.db.userGame.deleteMany({ where: { userId: ctx.userId } }),
        ctx.db.userGame.createMany({ data: games.map((g) => ({ userId: ctx.userId, gameId: g.gameId, platform: g.platform || null, level: g.level || null })) }),
      ]);
      return { success: true };
    }),
    follows: publicProcedure.input(z.object({ id: z.string(), list: z.enum(["followers", "following"]) })).query(async ({ ctx, input }) => {
      const rows = await ctx.db.follow.findMany({
        where: input.list === "followers" ? { followingId: input.id } : { followerId: input.id },
        include: { follower: { select: { id: true, name: true, image: true } }, following: { select: { id: true, name: true, image: true } } },
        orderBy: { createdAt: "desc" }, take: 200,
      });
      return rows.map((r) => (input.list === "followers" ? r.follower : r.following));
    }),
    // People sharing the most games with me, excluding me and people I already follow.
    suggested: publicProcedure.query(async ({ ctx }) => {
      const me = ctx.session?.user?.id;
      if (!me) return { reason: "signed-out" as const, users: [] };
      const [mine, followed] = await Promise.all([
        ctx.db.userGame.findMany({ where: { userId: me }, select: { gameId: true } }),
        ctx.db.follow.findMany({ where: { followerId: me }, select: { followingId: true } }),
      ]);
      if (!mine.length) return { reason: "no-games" as const, users: [] };
      const ranked = await ctx.db.userGame.groupBy({
        by: ["userId"],
        where: { gameId: { in: mine.map((g) => g.gameId) }, userId: { notIn: [me, ...followed.map((f) => f.followingId), ...(await blockedIds(ctx.db, me))] } },
        _count: { gameId: true }, orderBy: { _count: { gameId: "desc" } }, take: 12,
      });
      const users = await ctx.db.user.findMany({ where: { id: { in: ranked.map((r) => r.userId) } }, include: { games: { include: { game: true } }, _count: { select: { followers: true } } } });
      const shared = new Map(ranked.map((r) => [r.userId, r._count.gameId]));
      return { reason: "ok" as const, users: users.map((u) => ({ ...u, sharedGames: shared.get(u.id) ?? 0 })).sort((a, b) => b.sharedGames - a.sharedGames) };
    }),
    follow: protectedProcedure.input(z.object({ userId: z.string() })).mutation(async ({ ctx, input }) => {
      if (ctx.userId === input.userId) throw new TRPCError({ code: "BAD_REQUEST" });
      const where = { followerId_followingId: { followerId: ctx.userId, followingId: input.userId } };
      const existing = await ctx.db.follow.findUnique({ where });
      if (existing) { await ctx.db.follow.delete({ where }); return { following: false }; }
      if (await isBlocked(ctx.db, ctx.userId, input.userId)) throw new TRPCError({ code: "FORBIDDEN", message: "You can't follow this player." });
      await ctx.db.follow.create({ data: where.followerId_followingId });
      await notify(ctx.db, { userId: input.userId, type: "follow", actorId: ctx.userId });
      return { following: true };
    }),
  }),
  team: teamRouter,
  chat: chatRouter,
  safety: safetyRouter,
  notification: notificationRouter,
  discord: createTRPCRouter({
    all: publicProcedure.input(z.object({ game: z.string().optional() }).optional()).query(({ ctx, input }) => ctx.db.discordServer.findMany({ where: input?.game ? { game: { slug: input.game } } : undefined, include: { game: true }, orderBy: { createdAt: "desc" } })),
    submit: protectedProcedure.input(z.object({ name: z.string().trim().min(2).max(80), url: z.string().trim().max(200), game: z.string().min(1) })).mutation(async ({ ctx, input }) => {
      const url = parseDiscordInvite(input.url);
      if (!url) throw new TRPCError({ code: "BAD_REQUEST", message: "Use a Discord invite link, like https://discord.gg/yourcode." });
      const game = await ctx.db.game.findUnique({ where: { slug: input.game } });
      if (!game) throw new TRPCError({ code: "NOT_FOUND", message: "Choose a valid game." });
      if (await ctx.db.discordServer.count({ where: { url } })) throw new TRPCError({ code: "CONFLICT", message: "This server is already listed." });
      // ponytail: no per-user submit limit yet; add with moderation (SCRUM-10).
      return ctx.db.discordServer.create({ data: { name: input.name, url, gameId: game.id, submittedById: ctx.userId }, include: { game: true } });
    }),
    remove: protectedProcedure.input(z.object({ id: z.string() })).mutation(async ({ ctx, input }) => {
      const { count } = await ctx.db.discordServer.deleteMany({ where: { id: input.id, submittedById: ctx.userId } });
      if (!count) throw new TRPCError({ code: "NOT_FOUND" });
      return { success: true };
    }),
  }),
});
export type AppRouter = typeof appRouter;
