// Optional self-ping. Render's free tier sleeps after ~15 min idle; this only helps while the process is awake,
// so for real keep-alive also point an external monitor (e.g. UptimeRobot) at /api/health.
export function startKeepalive() {
  const url = process.env.KEEPALIVE_URL;
  if (!url) return;
  const target = url.replace(/\/$/, "") + "/api/health";
  setInterval(() => { fetch(target).catch(() => {}); }, 10 * 60 * 1000).unref();
  console.log("keepalive: pinging /api/health every 10 minutes");
}
