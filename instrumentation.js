export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const targetUrl =
    process.env.KEEP_ALIVE_URL || 'https://interview-portal-ujjq.onrender.com/';
  const intervalMs = 14 * 60 * 1000; // 14 minutes

  setInterval(async () => {
    try {
      const res = await fetch(targetUrl, { method: 'GET' });
      console.log(`[keep-alive] Pinged ${targetUrl} -> status ${res.status}`);
    } catch (err) {
      console.error(`[keep-alive] Ping failed for ${targetUrl}:`, err.message);
    }
  }, intervalMs);
}
