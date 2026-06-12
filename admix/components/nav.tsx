"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/dashboard", label: "Overview" },
  { href: "/pipeline", label: "Pipeline" },
  { href: "/cohorts", label: "Cohort ROAS" },
  { href: "/journeys", label: "Journeys" },
  { href: "/efficiency", label: "Efficiency" },
  { href: "/settings/integrations", label: "Integrations" },
];

export function Nav() {
  const path = usePathname();

  return (
    <nav className="flex h-screen w-52 flex-col border-r border-zinc-800 bg-zinc-950 px-3 py-6 shrink-0">
      <div className="mb-8 px-2">
        <span className="text-lg font-bold text-white tracking-tight">AdMix</span>
        <span className="ml-1.5 text-xs text-zinc-500">B2B Attribution</span>
      </div>
      <ul className="space-y-0.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className={cn(
                "block rounded px-3 py-2 text-sm transition-colors",
                path.startsWith(l.href)
                  ? "bg-zinc-800 text-white font-medium"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-800/60"
              )}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
