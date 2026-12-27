"use client";

import { useState } from "react";
import { formatDayLabel } from "@/lib/dates";

interface Props {
  name: string;
  percent: number;
  completedLessons: number;
  totalLessons: number;
  currentStreak: number;
  studyDays: number;
  finishDate: string | null;
}

/** Generates a shareable progress card (SVG → PNG) entirely client-side. */
export function ShareProgressButton(props: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const W = 1200;
      const H = 630;
      const r = 120;
      const cx = 300;
      const cy = 315;
      const circ = 2 * Math.PI * r;
      const dash = (Math.max(0, Math.min(100, props.percent)) / 100) * circ;

      const esc = (s: string) =>
        s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const name = esc(props.name || "Learner");

      const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6f4ee"/>
      <stop offset="1" stop-color="#efe7da"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e05b33"/>
      <stop offset="1" stop-color="#b23a17"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="1080" cy="80" r="260" fill="rgba(200,69,31,0.08)"/>
  <text x="80" y="110" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#211e19">CourseOS</text>
  <text x="80" y="150" font-family="Arial, sans-serif" font-size="20" fill="#7d7668">Turn your playlists into progress.</text>

  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e6e2d8" stroke-width="28"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#accent)" stroke-width="28"
    stroke-linecap="round" stroke-dasharray="${dash} ${circ - dash}"
    transform="rotate(-90 ${cx} ${cy})"/>
  <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-family="Georgia, serif" font-size="64" font-weight="700" fill="#211e19">${props.percent}%</text>

  <text x="520" y="240" font-family="Georgia, serif" font-size="52" font-weight="700" fill="#211e19">${name}</text>
  <text x="520" y="290" font-family="Arial, sans-serif" font-size="24" fill="#45433d">${props.completedLessons} of ${props.totalLessons} lessons complete</text>

  <text x="520" y="380" font-family="Arial, sans-serif" font-size="20" fill="#7d7668">CURRENT STREAK</text>
  <text x="520" y="430" font-family="Georgia, serif" font-size="46" font-weight="700" fill="#c8451f">${props.currentStreak} days</text>

  <text x="760" y="380" font-family="Arial, sans-serif" font-size="20" fill="#7d7668">STUDY DAYS</text>
  <text x="760" y="430" font-family="Georgia, serif" font-size="46" font-weight="700" fill="#211e19">${props.studyDays}</text>

  <text x="520" y="520" font-family="Arial, sans-serif" font-size="20" fill="#7d7668">${props.finishDate ? `Projected finish: ${esc(formatDayLabel(props.finishDate))}` : "All caught up"}</text>
</svg>`.trim();

      const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("render"));
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = "courseos-progress.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setError("Could not create the card in this browser.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button type="button" className="btn btn-secondary" onClick={download} disabled={busy}>
        {busy ? (
          <>
            <span className="spinner" aria-hidden="true" /> Generating…
          </>
        ) : (
          "Download progress card (PNG)"
        )}
      </button>
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
