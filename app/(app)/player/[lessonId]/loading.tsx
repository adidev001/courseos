export default function PlayerLoading() {
  return (
    <div className="animate-rise" aria-busy="true" aria-label="Loading lesson">
      <div className="mb-5 space-y-3">
        <div className="skeleton h-4 w-28" />
        <div className="skeleton h-8 w-2/3" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
        <div>
          <div className="skeleton w-full rounded-[22px]" style={{ aspectRatio: "16 / 9" }} />
          <div className="card mt-4 space-y-3 p-5">
            <div className="skeleton h-3 w-28" />
            <div className="skeleton h-2 w-full rounded-full" />
            <div className="flex gap-2 pt-1">
              <div className="skeleton h-9 w-36 rounded-full" />
            </div>
          </div>
        </div>
        <div className="card overflow-hidden">
          <div className="space-y-2 border-b border-line px-4 py-3">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-3 w-32" />
          </div>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
              <div className="skeleton h-6 w-6 shrink-0 rounded-md" />
              <div className="skeleton h-3 flex-1" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
