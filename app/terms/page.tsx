import Link from "next/link";
import { Brand } from "@/components/Brand";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
      <div className="mb-8">
        <Brand href="/login" />
      </div>
      <p className="eyebrow">Legal</p>
      <h1 className="font-display mt-2 text-4xl tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted">Last updated: 26 December 2026</p>

      <div className="card mt-8 space-y-6 p-6 text-sm leading-relaxed text-ink-soft sm:p-8">
        <p>
          CourseOS is a small private study-planning app. The first 10 accounts can sign up freely; after that,
          access is invite-only. By signing in you agree to these terms.
        </p>

        <section>
          <h2 className="mb-2 text-base font-semibold text-ink">The service</h2>
          <p>
            CourseOS imports public YouTube playlists, builds a daily study schedule, and tracks your progress. It is
            provided as-is, without warranty, and may change or stop at any time.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-ink">YouTube</h2>
          <p>
            Videos are played through the YouTube IFrame Player and are provided by YouTube. YouTube&apos;s own controls,
            branding, links and ads are left untouched. Your use of YouTube is governed by the{" "}
            <a className="link" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
              YouTube Terms of Service
            </a>
            . CourseOS does not download, scrape, or transcribe YouTube content.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-ink">Your responsibilities</h2>
          <p>
            Keep your Google account secure. Do not use the service to violate YouTube&apos;s terms or applicable law.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-ink">Ending use</h2>
          <p>
            You can delete your account and data at any time from Settings. We may remove access for accounts at our
            discretion.
          </p>
        </section>
      </div>

      <p className="mt-8 text-sm">
        <Link href="/login" className="link">← Back to sign in</Link>
      </p>
    </div>
  );
}
