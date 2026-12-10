import type { Metadata, Viewport } from "next";
import { Figtree, Sora, Unbounded } from "next/font/google";
import { TRPCProvider } from "@/trpc/react";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

const unbounded = Unbounded({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--font-unbounded" });
const sora = Sora({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-sora" });
const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-figtree" });

export const metadata: Metadata = { title: "emberly — play together", description: "Clips, chats and teammates for the games you love." };
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#000000" }, { media: "(prefers-color-scheme: light)", color: "#f1eff6" }] };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // suppressHydrationWarning: next-themes sets the theme class before React hydrates.
  return <html lang="en" className={`${unbounded.variable} ${figtree.variable} ${sora.variable}`} suppressHydrationWarning>
    <body className="antialiased"><TRPCProvider><AppShell>{children}</AppShell></TRPCProvider></body>
  </html>;
}
