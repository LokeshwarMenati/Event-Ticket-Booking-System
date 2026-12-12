export function EventCardSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden animate-pulse">
      <div className="h-44 bg-slate-800" />
      <div className="p-5 space-y-3">
        <div className="h-5 bg-slate-800 rounded w-3/4" />
        <div className="h-3.5 bg-slate-800 rounded w-1/2" />
        <div className="h-3.5 bg-slate-800 rounded w-2/3" />
        <div className="pt-3 border-t border-slate-800 flex justify-between items-center">
          <div className="h-5 bg-slate-800 rounded w-20" />
          <div className="h-8 bg-slate-800 rounded-xl w-24" />
        </div>
      </div>
    </div>
  );
}
