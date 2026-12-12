import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="CINEBOX, página inicial"
      className={cn("font-display text-xl font-semibold tracking-[0.22em] sm:text-2xl", className)}
    >
      <span className="text-white">CINE</span>
      <span className="gold-text">BOX</span>
    </Link>
  );
}
