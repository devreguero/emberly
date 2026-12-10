import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/server/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  providers: [
    ...(process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim() ? [Google] : []),
    ...(process.env.AUTH_RESEND_KEY?.trim()
      ? [Resend({ apiKey: process.env.AUTH_RESEND_KEY, from: process.env.EMAIL_FROM ?? "Emberly <onboarding@resend.dev>" })]
      : []),
  ],
  pages: { signIn: "/login", newUser: "/register" },
  session: { strategy: "database" },
});
