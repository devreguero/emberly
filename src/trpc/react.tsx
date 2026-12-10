"use client";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createTRPCReact } from "@trpc/react-query";
import { useState } from "react";
import superjson from "superjson";
import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";
import type { AppRouter } from "@/server/api/routers";

export const api = createTRPCReact<AppRouter>();
export function TRPCProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    // Any protected action without a session sends the user to sign in and back.
    mutationCache: new MutationCache({ onError: (error) => {
      if (error instanceof TRPCClientError && error.data?.code === "UNAUTHORIZED") {
        window.location.assign(`/login?callbackUrl=${encodeURIComponent(location.pathname + location.search)}`);
      }
    } }),
  }));
  const [trpcClient] = useState(() => api.createClient({ links: [httpBatchLink({ url: "/api/trpc", transformer: superjson })] }));
  return <ThemeProvider attribute="class" defaultTheme="dark" themes={["light", "dark"]} enableSystem disableTransitionOnChange><SessionProvider><api.Provider client={trpcClient} queryClient={queryClient}><QueryClientProvider client={queryClient}>{children}</QueryClientProvider></api.Provider></SessionProvider></ThemeProvider>;
}
