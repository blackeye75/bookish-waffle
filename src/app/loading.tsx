export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse px-4 py-10 sm:px-8" aria-label="Loading">
      <div className="mb-3 h-7 w-48 rounded-lg bg-surface-2" />
      <div className="mb-8 h-4 w-80 max-w-full rounded bg-surface-2" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-2xl border border-line bg-surface" />
        ))}
      </div>
      <div className="mt-6 h-72 rounded-2xl border border-line bg-surface" />
    </div>
  );
}
