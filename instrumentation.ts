// Long-running Node servers also purge expired rows when there is no new traffic.
export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    !process.env.DATABASE_URL ||
    process.env.NEXT_PHASE === "phase-production-build"
  )
    return;
  const { sweep: purge } = await import("./lib/tenant");
  const sweep = () =>
    purge().catch(() => console.error("Share expiry task failed"));
  void sweep();
  setInterval(sweep, 3600000).unref();
}
