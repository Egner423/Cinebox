export default function Loading() {
  return (
    <main className="mx-auto max-w-[1500px] px-4 pt-24 sm:px-6 lg:px-10" aria-busy="true" aria-live="polite">
      <div className="skeleton mb-6 h-9 w-56 rounded-lg" />
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <li key={i}>
            <div className="skeleton aspect-[2/3] rounded-xl" />
            <div className="skeleton mt-2 h-4 w-3/4 rounded" />
          </li>
        ))}
      </ul>
      <span className="sr-only">Carregando…</span>
    </main>
  );
}
