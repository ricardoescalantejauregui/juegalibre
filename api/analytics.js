function classify(userAgent = '') {
  const ua = userAgent.toLowerCase();
  let browser = 'Otro';
  if (/edg\//.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/.test(ua)) browser = 'Opera';
  else if (/firefox\//.test(ua)) browser = 'Firefox';
  else if (/samsungbrowser\//.test(ua)) browser = 'Samsung Internet';
  else if (/crios\//.test(ua)) browser = 'Chrome';
  else if (/chrome\//.test(ua)) browser = 'Chrome';
  else if (/safari\//.test(ua)) browser = 'Safari';

  let os = 'Otro';
  if (/windows/.test(ua)) os = 'Windows';
  else if (/android/.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/.test(ua)) os = 'iOS';
  else if (/mac os|macintosh/.test(ua)) os = 'macOS';
  else if (/linux/.test(ua)) os = 'Linux';

  let device = 'computadora';
  if (/ipad|tablet/.test(ua)) device = 'tableta';
  else if (/mobi|iphone|android/.test(ua)) device = 'teléfono';
  return { browser, os, device };
}

module.exports = async function analytics(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const allowedOrigin = process.env.PORTAL_ORIGIN;
  const origin = req.headers.origin;
  if (!allowedOrigin || !origin) return res.status(503).json({ error: 'Analítica no configurada para el dominio' });
  if (origin !== allowedOrigin) return res.status(403).json({ error: 'Origen no permitido' });
  const { SUPABASE_URL } = process.env;
  const supabaseServerKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !supabaseServerKey) return res.status(503).json({ error: 'Analítica no configurada' });

  let payload = req.body;
  if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch { payload = {}; } }
  if (!payload || payload.event !== 'page_view') return res.status(400).json({ error: 'Evento no válido' });
  const page = typeof payload.page === 'string' && /^\/[a-z0-9/_-]{0,100}$/i.test(payload.page) ? payload.page : '/';
  const appMode = payload.appMode === 'installed_web_app' ? 'installed_web_app' : 'browser';
  const countryHeader = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
  const country = /^[A-Z]{2}$/.test(countryHeader) ? countryHeader : 'unknown';
  const { browser, os, device } = classify(req.headers['user-agent'] || '');
  let referrer = null;
  try { if (req.headers.referer) referrer = new URL(req.headers.referer).hostname.slice(0,120); } catch { referrer = null; }

  const response = await fetch(`${SUPABASE_URL.replace(/\/$/,'')}/rest/v1/analytics_events`, {
    method: 'POST',
    headers: {
      apikey: supabaseServerKey,
      authorization: `Bearer ${supabaseServerKey}`,
      'content-type': 'application/json',
      prefer: 'return=minimal'
    },
    body: JSON.stringify([{ event:'page_view', page, country, browser, os, device, app_mode:appMode, referrer }])
  });
  if (!response.ok) return res.status(502).json({ error: 'No se pudo guardar la analítica' });
  return res.status(204).end();
};
