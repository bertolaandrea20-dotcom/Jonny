export function PageLoading() {
  return (
    <div className="page pt-10 space-y-4 animate-pulse" role="status" aria-label="Sto caricando">
      <div className="h-9 w-2/3 rounded-2xl bg-tone" />
      <div className="h-64 rounded-3xl bg-tone" />
      <div className="h-24 rounded-3xl bg-tone" />
    </div>
  );
}
