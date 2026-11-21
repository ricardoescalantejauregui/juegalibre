import { supabase } from './lib/supabase.js';

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const safeHttps = value => { try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; } };
const slug = new URLSearchParams(location.search).get('slug');
const placeholder = document.querySelector('#frame-placeholder');
if (!supabase) placeholder.textContent = 'El portal aún no está conectado a Supabase.';
else if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) placeholder.textContent = 'No encontramos esa partida.';
else {
  const { data, error } = await supabase.from('games').select('title,creator,genre,description,summary,browser_url,download_path').eq('slug',slug).eq('status','published').maybeSingle();
  if (error || !data) placeholder.textContent = 'No encontramos esa partida.';
  else {
    document.title = `${data.title} | JuegaLibre`;
    document.querySelector('#game-title').textContent = data.title;
    document.querySelector('#game-meta').textContent = `${data.genre} · por ${data.creator}`;
    document.querySelector('#game-description').textContent = data.description || data.summary || '';
    const download = safeHttps(data.download_path);
    if (download) { const link=document.querySelector('#download-link'); link.href=download; link.target='_blank'; link.rel='noopener'; link.hidden=false; }
    const playUrl = safeHttps(data.browser_url);
    if (playUrl) {
      const frame = document.querySelector('#game-frame');
      frame.src = playUrl;
      frame.sandbox = 'allow-scripts allow-pointer-lock';
      frame.allow = 'fullscreen';
      frame.allowFullscreen = true;
      frame.style.display='block';
      placeholder.hidden=true;
    } else if (!download) placeholder.textContent = 'Este juego todavía no tiene una versión jugable ni un archivo para descargar.';
  }
}
