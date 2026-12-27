import { buildHeatmap } from "@/lib/stats";
import { formatDayLabel } from "@/lib/dates";

/** GitHub-style study-day contribution grid (read-only). */
export function StudyHeatmap({
  studyDays,
  today,
  weeks = 12,
}: {
  studyDays: string[];
  today: string;
  weeks?: number;
}) {
  const grid = buildHeatmap(studyDays, today, weeks);
  const monthLabels: { col: number; label: string }[] = [];
  let lastMonth = "";
  grid.forEach((col, i) => {
    const month = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(
      new Date(`${col[0].date}T12:00:00Z`),
    );
    if (month !== lastMonth) {
      monthLabels.push({ col: i, label: month });
      lastMonth = month;
    }
  });

  return (
    <div>
      <div className="flex gap-[3px] text-[10px] text-muted" aria-hidden="true">
        {grid.map((col, i) => (
          <div key={i} className="relative h-4 flex-1">
            {monthLabels.some((m) => m.col === i) && (
              <span className="absolute left-0 top-0 whitespace-nowrap">
                {monthLabels.find((m) => m.col === i)?.label}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-[3px]" role="img" aria-label="Study days over the last 12 weeks">
        {grid.map((col, i) => (
          <div key={i} className="flex flex-1 flex-col gap-[3px]">
            {col.map((cell) => (
              <div
                key={cell.date}
                title={`${formatDayLabel(cell.date)}${cell.future ? "" : cell.studied ? " — studied" : " — no study"}`}
                className="aspect-square w-full rounded-[4px]"
                style={{
                  background: cell.future
                    ? "transparent"
                    : cell.studied
                      ? "var(--accent)"
                      : "var(--track)",
                  border: cell.future ? "1px dashed var(--line)" : undefined,
                  opacity: cell.future ? 0.35 : 1,
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-muted">
        <span>Less</span>
        <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: "var(--track)" }} />
        <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: "var(--accent)", opacity: 0.55 }} />
        <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: "var(--accent)" }} />
        <span>More</span>
      </div>
    </div>
  );
}
