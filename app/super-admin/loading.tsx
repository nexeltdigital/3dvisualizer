export default function Loading() {
  return (
    <div role="status" className="p-10 space-y-5">
      <p>Loading administration…</p>
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="bg-slate-100 h-16 rounded-lg animate-pulse" />
      ))}
    </div>
  );
}
