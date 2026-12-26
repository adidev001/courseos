import Link from "next/link";
import { Brand } from "@/components/Brand";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
      <div className="mb-8">
        <Brand href="/login" />
      </div>
      <p className="eyebrow">Legal</p>
      <h1 className="font-display mt-2 text-4xl tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted">Last updated: 26 December 2026</p>

      <div className="card mt-8 space-y-6 p-6 text-sm leading-relaxed text-ink-soft sm:p-8">
        <p>CourseOS turns YouTube playlists into daily study plans. This policy explains what we store and why.</p>

        <section>
          <h2 className="mb-2 text-base font-semibold text-ink">What we store</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Your Google account email and user ID (for sign-in).</li>
            <li>Your time zone and the courses and lessons you import.</li>
            <li>Playlist and video metadata from the YouTube Data API (titles, durations, availability, Made for Kids status).</li>
            <li>Your study progress: playback position, completion, and study days.</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-ink">How YouTube data is used</h2>
          <p>
            Video and playlist information comes from YouTube and is shown alongside the YouTube player. We do not
            scrape YouTube, download videos, or access transcripts. YouTube API data is refreshed at least every 25 days,
            unavailable videos are removed, and data that cannot be refreshed is deleted within 30 days.
          </p>
          <p className="mt-2">
            Your use of YouTube content is also governed by the{" "}
            <a className="link" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
              YouTube Terms of Service
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-ink">Deleting your data</h2>
          <p>
            You can delete your account from Settings, which immediately removes your account and all stored data. You can
            also request deletion by contacting the app owner; requests are fulfilled within 7 days.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-ink">Sharing</h2>
          <p>
            We do not sell your data or share it with third parties, except Supabase (hosting and database) and Google
            (sign-in and YouTube API), which are needed to run the service.
          </p>
        </section>
      </div>

      <p className="mt-8 text-sm">
        <Link href="/login" className="link">← Back to sign in</Link>
      </p>
    </div>
  );
}
