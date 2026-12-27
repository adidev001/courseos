import Link from "next/link";
import { Brand } from "@/components/Brand";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { ThemeToggle } from "@/components/ThemeProvider";

const STEPS = [
  {
    n: "01",
    title: "Paste a playlist",
    body: "Drop in any public YouTube playlist. Unavailable videos are skipped automatically.",
  },
  {
    n: "02",
    title: "Set your time",
    body: "Pick your study days, daily minutes and playback speed. CourseOS builds the plan.",
  },
  {
    n: "03",
    title: "Show up and finish",
    body: "Open Today, start the next lesson, and let Shift Schedule recover a missed day.",
  },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="min-h-screen">
      <header className="sticky top-3 z-30 mx-auto mt-3 flex max-w-6xl items-center justify-between px-5 sm:px-8">
        <div className="glass-chrome flex w-full items-center justify-between rounded-[22px] px-4 py-2.5 sm:px-5">
          <Brand href="/login" />
          <nav className="flex items-center gap-4 text-sm font-medium text-ink-soft">
            <a href="#how" className="hidden hover:text-ink sm:inline">How it works</a>
            <Link href="/demo" className="hidden hover:text-ink sm:inline">Demo</Link>
            <Link href="/privacy" className="hidden hover:text-ink sm:inline">Privacy</Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        {/* Hero */}
        <section className="grid items-center gap-12 py-10 lg:grid-cols-[1.05fr_1fr] lg:py-16">
          <div className="animate-rise">
            <p className="eyebrow">Study planning for YouTube playlists</p>
            <h1 className="font-display mt-4 text-[2.75rem] leading-[1.05] tracking-tight text-ink sm:text-6xl lg:text-[4.25rem]">
              Turn your playlists into{" "}
              <span className="text-accent italic">progress.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
              Your learning plan, built around the time you actually have.
            </p>

            <div className="mt-8 max-w-sm">
              <GoogleSignInButton next="/today" />
              {error && (
                <p className="mt-3 text-sm text-danger" role="alert">
                  {error === "rejected"
                    ? "CourseOS is invite-only now. Ask the owner to add your email."
                    : "Sign-in didn't complete. Try again."}
                </p>
              )}
              <p className="mt-3 text-xs leading-relaxed text-muted">
                The first 10 accounts can sign up freely; after that it&apos;s invite-only. By continuing you agree to the{" "}
                <Link href="/terms" className="link">Terms</Link> and{" "}
                <Link href="/privacy" className="link">Privacy Policy</Link>.
              </p>
            </div>
          </div>

          {/* Dashboard preview */}
          <div className="animate-rise relative" style={{ animationDelay: "120ms" }} aria-hidden="true">
            <div className="card card-elevated overflow-hidden">
              <div className="flex items-center gap-1.5 border-b border-line bg-surface-2 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
                <span className="ml-3 text-xs font-medium text-muted">Today — CourseOS</span>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-[1fr_1.1fr]">
                <div className="space-y-3">
                  <p className="eyebrow">On the plate</p>
                  <p className="font-display text-4xl leading-none">45m</p>
                  <p className="text-xs text-muted">2 lessons across 2 courses</p>
                  <div className="rounded-xl bg-accent px-3 py-2 text-center text-xs font-semibold text-white">
                    Start Next →
                  </div>
                </div>
                <div className="space-y-2.5">
                  {[
                    { n: 4, t: "Python — Functions", c: "Python Basics", m: "22m" },
                    { n: 12, t: "System Design — Caching", c: "Backend Course", m: "23m" },
                  ].map((l) => (
                    <div key={l.n} className="rounded-xl border border-line bg-surface-2 p-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-xs font-bold text-accent">
                          {l.n}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold">{l.t}</p>
                          <p className="mt-0.5 text-[11px] text-muted">{l.c} · {l.m}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="border-t border-line bg-surface-2 px-5 py-3">
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>Python Basics</span>
                  <span>4 / 28 lessons</span>
                </div>
                <div className="progress mt-2">
                  <span style={{ width: "14%" }} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="border-t border-line py-14">
          <p className="eyebrow">How it works</p>
          <h2 className="font-display mt-3 text-3xl tracking-tight sm:text-4xl">
            Three steps, then just show up.
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="card p-6">
                <p className="font-display text-2xl text-accent">{s.n}</p>
                <h3 className="mt-3 text-base font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Recovery highlight */}
        <section className="card card-elevated grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <p className="eyebrow">Missed a few days?</p>
            <h2 className="font-display mt-3 text-3xl tracking-tight sm:text-4xl">
              Recovery, not guilt.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              Life happens. When you fall behind, Shift Schedule recalculates the remaining
              lessons from today — showing the old and new finish dates before anything changes.
              Completed lessons never move.
            </p>
          </div>
          <div className="card bg-surface-2 p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Shift Schedule</span>
              <span className="badge badge-warn">3 overdue</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border border-line bg-surface p-3">
                <p className="text-[11px] font-medium text-muted">Old finish</p>
                <p className="mt-1 text-sm font-semibold text-ink-soft line-through">14 Jan</p>
              </div>
              <div className="rounded-xl border border-accent/30 bg-accent-soft p-3">
                <p className="text-[11px] font-medium text-accent">New finish</p>
                <p className="mt-1 text-sm font-semibold text-accent">18 Jan</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted">4 lessons will move. Nothing is lost.</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>CourseOS — a small private study planner. Videos are provided by YouTube.</span>
          <span className="flex gap-4">
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            <Link href="/terms" className="hover:text-ink">Terms</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
