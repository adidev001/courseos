export default function AppLoading() {
  return (
    <div className="animate-rise" aria-busy="true" aria-label="Loading">
      {/* Header */}
      <div className="mb-7 space-y-3">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-4 w-72 max-w-full" />
      </div>

      {/* Hero card */}
      <div className="card card-elevated mb-6 p-6 sm:p-8">
        <div className="grid gap-6 sm:grid-cols-[1.2fr_1fr]">
          <div className="space-y-3">
            <div className="skeleton h-3 w-28" />
            <div className="skeleton h-12 w-36" />
            <div className="skeleton h-4 w-56 max-w-full" />
            <div className="flex gap-2 pt-2">
              <div className="skeleton h-10 w-40 rounded-full" />
              <div className="skeleton h-10 w-28 rounded-full" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 self-center">
            <div className="skeleton h-24 rounded-2xl" />
            <div className="skeleton h-24 rounded-2xl" />
            <div className="skeleton h-24 rounded-2xl" />
            <div className="skeleton h-24 rounded-2xl" />
          </div>
        </div>
      </div>

      {/* List */}
      <div className="mb-3 flex items-baseline justify-between">
        <div className="skeleton h-4 w-36" />
        <div className="skeleton h-3 w-16" />
      </div>
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card flex items-center gap-4 p-4 sm:p-5">
            <div className="skeleton h-11 w-11 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton h-3 w-1/3" />
            </div>
            <div className="skeleton h-8 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
