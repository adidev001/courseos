import Link from "next/link";

export function Brand({ href = "/home" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-ink">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-[13px] font-bold text-white"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.2)" }}
      >
        C
      </span>
      <span className="font-display text-[1.35rem] leading-none tracking-tight">CourseOS</span>
    </Link>
  );
}
