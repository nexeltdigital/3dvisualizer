"use client";
export default function Failed({ reset }: { reset: () => void }) {
  return (
    <main className="p-10">
      <h1>Administration unavailable</h1>
      <p>Check the connection or sign in again.</p>
      <button className="p-3 underline" onClick={reset}>
        Retry
      </button>
    </main>
  );
}
