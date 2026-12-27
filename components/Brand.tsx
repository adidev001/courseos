import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export function Brand({ href = "/home" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 text-ink">
      <LogoMark size={30} />
      <span className="font-display text-[1.35rem] leading-none tracking-tight">CourseOS</span>
    </Link>
  );
}
