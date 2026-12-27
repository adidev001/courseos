import Link from "next/link";
import { Brand } from "@/components/Brand";
import { ThemeToggle } from "@/components/ThemeProvider";

const SAMPLE_LESSONS = [
  { n: 4, title: "Functions & scope", course: "Python Basics", minutes: "22m" },
  { n: 12, title: "Caching patterns", course: "Backend Engineering", minutes: "23m" },
];

export default function DemoPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-3 z-30 mx-auto mt-3 max-w-6xl px-5 sm:px-8">
        <div className="glass-chrome flex items-center justify-between rounded-[22px] px-4 py-2.5 sm:px-5">
          <Brand href="/login" />
          <nav className="flex items-center gap-4 text-sm font-medium text-ink-soft">
            <Link href="/login" className="hidden hover:text-ink sm:inline">Sign in</Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Live preview</p>
            <h1 className="font-display mt-2 text-3xl tracking-tight sm:text-4xl">
              A sample Today screen
            </h1>
            <p className="muted mt-1 text-sm">Static sample data — no account needed, nothing is saved.</p>
          </div>
          <Link href="/login" className="btn btn-primary">
            Try it with your playlist →
          </Link>
        </div>

        <section className="card card-elevated mb-6 p-6 sm:p-8">
          <p className="eyebrow">On the plate today</p>
          <p className="font-display mt-2 text-5xl leading-none tracking-tight sm:text-6xl">45m</p>
          <p className="mt-2 text-sm text-ink-soft">2 lessons across 2 courses · daily target 45m</p>
          <div className="mt-5">
            <span className="btn btn-primary btn-lg">Start next lesson →</span>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {SAMPLE_LESSONS.map((l) => (
            <div key={l.n} className="card p-5">
              <div className="flex items-center gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-sm font-bold text-accent">
                  {l.n}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{l.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {l.course} · {l.minutes}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="card mt-6 p-6">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Python Basics</span>
            <span>4 / 28 lessons</span>
          </div>
          <div className="progress mt-2">
            <span style={{ width: "14%" }} />
          </div>
        </section>
      </main>
    </div>
  );
}
