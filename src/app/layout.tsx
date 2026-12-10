import type { Metadata } from "next";
import { TRPCProvider } from "@/trpc/react";
import { AppShell } from "@/components/app-shell";
import "./globals.css";
export const metadata: Metadata = { title: "emberly — play together", description: "Your gaming community, all in one place." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body className="antialiased"><TRPCProvider><AppShell>{children}</AppShell></TRPCProvider></body></html>; }
