/* Skeleton card (shimmer) agar layout tidak "melompat" saat feed dimuat. */
export default function NewsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-12" aria-hidden="true">
      <div className="skeleton-shimmer min-h-[360px] rounded-2xl sm:col-span-2 sm:min-h-[440px] lg:col-span-7" />

      <div className="grid grid-cols-1 gap-5 sm:col-span-2 sm:grid-cols-2 sm:gap-6 lg:col-span-5">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="overflow-hidden rounded-2xl border border-outline-variant/40 bg-surface-container-lowest"
          >
            <div className="skeleton-shimmer aspect-[16/10]" />
            <div className="space-y-3 p-5">
              <div className="skeleton-shimmer h-3 w-24 rounded-full" />
              <div className="skeleton-shimmer h-4 w-full rounded-full" />
              <div className="skeleton-shimmer h-4 w-2/3 rounded-full" />
              <div className="skeleton-shimmer h-3 w-1/2 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
