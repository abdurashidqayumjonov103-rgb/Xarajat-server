// Render bepul tarifida serverga 15 daqiqa so'rov kelmasa, u uxlaydi va bot javob bermay qoladi.
// Shuning uchun server har 10 daqiqada o'zining tashqi manziliga so'rov yuboradi.
// Pullik tarifga o'tilsa, bu kerak emas: KEEP_AWAKE=false bilan o'chiriladi.
const PING_INTERVAL_MS = 10 * 60 * 1000;

function startKeepAwake({ url, fetchImpl = fetch, schedule = setInterval }) {
  if (!url) return; // RENDER_EXTERNAL_URL faqat Render'da bor
  const target = url.replace(/\/+$/, '') + '/ping';
  schedule(async () => {
    try {
      const response = await fetchImpl(target, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) console.error('Uyg‘oq tutish so‘rovi: HTTP ' + response.status);
    } catch (error) {
      console.error('Uyg‘oq tutish so‘rovi xatosi:', error.message);
    }
  }, PING_INTERVAL_MS);
}

module.exports = { startKeepAwake };
