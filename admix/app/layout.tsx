import type { Metadata } from "next";
import "./globals.css";
import { TRPCProvider } from "@/lib/trpc-provider";
import { Nav } from "@/components/nav";

export const metadata: Metadata = {
  title: "AdMix — B2B Marketing Attribution",
  description: "Multi-touch attribution for long B2B deal cycles",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-white antialiased">
        <TRPCProvider>
          <div className="flex min-h-screen">
            <Nav />
            <main className="flex-1 overflow-auto">{children}</main>
          </div>
        </TRPCProvider>
      </body>
    </html>
  );
}
