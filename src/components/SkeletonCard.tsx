export function SkeletonCard() {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3 animate-pulse">
      <div className="mb-2 h-4 w-3/4 rounded bg-slate-600" />
      <div className="h-3 w-1/2 rounded bg-slate-600" />
    </div>
  );
}
