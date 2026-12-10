export default function AppLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-3 w-40 rounded bg-gray-200 dark:bg-gray-800" />
        <div className="h-7 w-56 rounded-lg bg-gray-200 dark:bg-gray-800" />
        <div className="h-4 w-72 max-w-full rounded bg-gray-100 dark:bg-gray-800/70" />
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="h-10 w-56 rounded-lg bg-gray-200 dark:bg-gray-800" />
        <div className="h-10 w-36 rounded-lg bg-gray-200 dark:bg-gray-800" />
        <div className="h-10 w-24 rounded-lg bg-gray-200 dark:bg-gray-800" />
      </div>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="border-b border-gray-100 px-4 py-3 dark:border-gray-800">
          <div className="flex gap-6">
            <div className="h-3 w-20 rounded bg-gray-100 dark:bg-gray-800" />
            <div className="h-3 w-24 rounded bg-gray-100 dark:bg-gray-800" />
            <div className="h-3 w-16 rounded bg-gray-100 dark:bg-gray-800" />
            <div className="h-3 w-20 rounded bg-gray-100 dark:bg-gray-800" />
          </div>
        </div>
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="flex gap-6 border-b border-gray-100 px-4 py-4 last:border-0 dark:border-gray-800"
          >
            <div className="h-4 w-24 rounded bg-gray-100 dark:bg-gray-800" />
            <div className="h-4 w-32 rounded bg-gray-100 dark:bg-gray-800" />
            <div className="h-4 w-20 rounded bg-gray-100 dark:bg-gray-800" />
            <div className="ml-auto h-4 w-16 rounded bg-gray-100 dark:bg-gray-800" />
          </div>
        ))}
      </div>
    </div>
  );
}
