import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { z } from "zod";
import { authDb as db } from "@/server/db";
import { PASSWORD_MAX, verifyPassword } from "@/password";

const credentials = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(PASSWORD_MAX) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentials.safeParse(raw);
        if (!parsed.success) throw new CredentialsSignin();
        const user = await db.user.findUnique({ where: { email: parsed.data.email } });
        // Same error for unknown email and wrong password, so emails can't be probed.
        if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) throw new CredentialsSignin();
        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
    ...(process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim() ? [Google] : []),
    ...(process.env.AUTH_RESEND_KEY?.trim()
      ? [Resend({ apiKey: process.env.AUTH_RESEND_KEY, from: process.env.EMAIL_FROM ?? "Emberly <onboarding@resend.dev>" })]
      : []),
  ],
  pages: { signIn: "/login", newUser: "/register" },
  // Credentials sign-in requires JWT sessions; OAuth/email users are still stored via the adapter.
  session: { strategy: "jwt" },
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
