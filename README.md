# Emberly

Emberly is a dark, mobile-first gaming community MVP built with Next.js 15, TypeScript, Tailwind CSS, tRPC, Prisma Postgres, and NextAuth.

## Local setup

1. Install Node.js 20+ and npm.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and `AUTH_SECRET`. Email + password sign-up works with just these. Optional: Google OAuth credentials (callback `http://localhost:3000/api/auth/callback/google`) and a Resend API key for magic links.
3. Install dependencies with `npm install`.
4. Apply the committed migrations with `npx prisma migrate deploy` (or `npx prisma migrate dev` while developing), then `npm run db:generate`.
5. Add the common games with `npm run db:seed`.
6. Start the app with `npm run dev`.

Email sign-in uses NextAuth's Resend provider. Configure a verified sender in `EMAIL_FROM` for production email delivery.

All app data reads and writes go through tRPC procedures. Clips accept YouTube, Twitch, and Kick URLs; the app stores links and embeds them without uploading video.
