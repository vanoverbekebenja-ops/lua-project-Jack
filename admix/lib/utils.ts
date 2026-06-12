import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fmt(n: number, style: "currency" | "percent" | "number" = "number") {
  if (style === "currency") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n);
  }
  if (style === "percent") {
    return `${n.toFixed(1)}%`;
  }
  return new Intl.NumberFormat("en-US").format(n);
}
