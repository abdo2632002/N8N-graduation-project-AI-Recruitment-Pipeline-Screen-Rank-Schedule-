export default function WorkspaceLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-64 rounded-lg bg-slate-200 dark:bg-navy-800" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900"
          />
        ))}
      </div>
      <div className="h-72 rounded-xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900" />
    </div>
  );
}
