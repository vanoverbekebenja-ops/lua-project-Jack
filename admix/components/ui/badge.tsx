import { cn } from "@/lib/utils";

type Variant = "green" | "amber" | "red" | "blue" | "gray";

const styles: Record<Variant, string> = {
  green: "bg-emerald-900/60 text-emerald-400 border-emerald-700",
  amber: "bg-amber-900/60 text-amber-400 border-amber-700",
  red: "bg-red-900/60 text-red-400 border-red-700",
  blue: "bg-blue-900/60 text-blue-400 border-blue-700",
  gray: "bg-zinc-800 text-zinc-400 border-zinc-700",
};

export function Badge({
  variant = "gray",
  children,
  className,
}: {
  variant?: Variant;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-2 py-0.5 text-xs font-medium border",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
