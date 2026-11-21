import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const config = window.PORTAL_CONFIG || {};
const configured = /^https:\/\//.test(config.supabaseUrl || '') && !String(config.supabaseUrl).includes('TU-PROYECTO') && config.supabasePublishableKey && !String(config.supabasePublishableKey).includes('TU_CLAVE');
const supabase = configured ? createClient(config.supabaseUrl, config.supabasePublishableKey) : null;
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const safeHttpUrl = value => { try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; } };
const genreArt = { Arcade: 'garden', Acción: 'circuit', Puzzle: 'bubbles', Aventura: 'lunaria', Estrategia: 'circuit', Narrativa: 'lunaria', Multijugador: 'bubbles' };
const samples = [
  { title:'Neon Sprint', slug:'neon-sprint', creator:'nubeazul', genre:'Arcade', summary:'Esquiva obstáculos y supera tu mejor tiempo.', browser_url:'' },
  { title:'Jardín diminuto', slug:'jardin-diminuto', creator:'mora.studio', genre:'Arcade', summary:'Cuida un jardín pixelado, una partida a la vez.', browser_url:'' },
  { title:'Pixel Rally', slug:'pixel-rally', creator:'pixelmango', genre:'Arcade', summary:'Compite en circuitos de una sola pantalla.', browser_url:'' },
  { title:'Órbita 8 bits', slug:'orbita-8-bits', creator:'cero_gravedad', genre:'Arcade', summary:'Mantén tu nave en movimiento y recoge energía.', browser_url:'' }
];
let allGames = samples;
let selectedGenre = 'Todos';
const search = document.querySelector('#search');

function renderGames() {
  const query = search.value.trim().toLocaleLowerCase('es');
  const result = allGames.filter(game => (selectedGenre === 'Todos' || game.genre === selectedGenre) && (!query || `${game.title} ${game.genre} ${game.creator} ${game.summary || ''}`.toLocaleLowerCase('es').includes(query)));
  document.querySelector('#catalogo').innerHTML = result.map(game => {
    const art = genreArt[game.genre] || 'lunaria';
    const cover = safeHttpUrl(game.cover_url || '');
    const background = cover ? ` style="background-image:linear-gradient(#11152a24,#11152a24),url('${escapeHtml(cover)}');background-size:cover;background-position:center"` : '';
    const play = safeHttpUrl(game.browser_url || '');
    const downloadUrl = safeHttpUrl(game.download_path || '');
    const downloadable = Boolean(downloadUrl);
    const badge = game.is_new ? '<span class="game-badge">NUEVO</span>' : '';
    const actionUrl = play ? `play.html?slug=${encodeURIComponent(game.slug)}` : downloadUrl || '#publicar';
    const target = downloadUrl && !play ? ' target="_blank" rel="noopener"' : '';
    return `<article class="game-card" data-genre="${escapeHtml(game.genre)}" data-name="${escapeHtml(game.title)}"><div class="game-art ${art}"${background}>${badge}<span class="art-title">${escapeHtml(game.art_label || game.title)}${game.art_subtitle ? `<small>${escapeHtml(game.art_subtitle)}</small>` : ''}</span>${!cover && game.genre==='Arcade' ? '<span class="flower f1">✿</span><span class="flower f2">✿</span><span class="flower f3">✿</span>' : ''}<a class="card-play" href="${actionUrl}"${target} aria-label="${play ? 'Jugar' : downloadable ? 'Descargar' : 'Ver'} ${escapeHtml(game.title)}">${play ? '▶' : downloadable ? '↓' : '↗'}</a></div><div class="card-info"><div><h3>${escapeHtml(game.title)}</h3><p>por <b>${escapeHtml(game.creator || 'Comunidad JuegaLibre')}</b></p></div></div><div class="card-meta"><span>${escapeHtml(game.genre || 'Arcade')}</span><span class="play-type ${downloadable && !play ? 'download' : ''}">${play ? '▶ En navegador' : downloadable ? '↓ Descargar' : '✦ Próximamente'}</span></div></article>`;
  }).join('');
  document.querySelector('#empty-state').textContent = allGames.length ? 'No encontramos juegos con esa búsqueda. Prueba con otra palabra o categoría.' : 'Estamos preparando el catálogo. Vuelve pronto para descubrir nuevos juegos.';
  document.querySelector('#empty-state').hidden = result.length !== 0;
}

function applyFilterEvents() {
  document.querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(item => item.classList.remove('selected'));
    chip.classList.add('selected');
    selectedGenre = chip.dataset.filter;
    renderGames();
  }));
}
applyFilterEvents();
search.addEventListener('input', renderGames);
renderGames();

async function loadPublishedGames() {
  if (!supabase) return;
  const { data, error } = await supabase.from('games').select('title,slug,creator,genre,summary,cover_url,browser_url,download_path,is_new,art_label,art_subtitle').eq('status','published').order('published_at',{ascending:false});
  if (!error && data) { allGames = data; renderGames(); }
}
loadPublishedGames();

async function loadHomepageContent() {
  if (!supabase) return;
  const { data } = await supabase.from('site_content').select('value').eq('key','homepage').maybeSingle();
  if (!data?.value) return;
  const value = data.value;
  if (value.title) document.querySelector('#hero-title-main').textContent = value.title;
  if (value.highlight) document.querySelector('#hero-title-highlight').textContent = value.highlight;
  if (value.description) document.querySelector('#hero-description').textContent = value.description;
  if (value.creators) document.querySelector('#creator-highlight').textContent = value.creators;
}
loadHomepageContent();

const dialog = document.querySelector('#auth-dialog');
const authForm = document.querySelector('#auth-form');
const authMessage = document.querySelector('#auth-message');
let authMode = 'signup';
function setAuthMode(mode) {
  authMode = mode;
  document.querySelector('#auth-title').textContent = mode === 'signup' ? 'Crea tu cuenta gratis' : 'Inicia sesión';
  document.querySelector('#auth-intro').textContent = mode === 'signup' ? 'Crea una cuenta para formar parte de la comunidad JuegaLibre.' : 'Entra a tu cuenta gratuita de JuegaLibre.';
  document.querySelector('#auth-submit').textContent = mode === 'signup' ? 'Crear cuenta gratis' : 'Iniciar sesión';
  document.querySelector('#auth-switch').textContent = mode === 'signup' ? 'Ya tengo una cuenta' : 'Quiero crear una cuenta';
  document.querySelector('#auth-password').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  document.querySelector('#auth-terms').required = mode === 'signup';
  document.querySelector('.terms-row').classList.toggle('hidden', mode !== 'signup');
  document.querySelector('#forgot-password').classList.toggle('hidden', mode !== 'signin');
  authMessage.textContent = '';
}
document.querySelector('#signup-button').addEventListener('click', () => { setAuthMode('signup'); dialog.showModal(); });
document.querySelector('#login-button').addEventListener('click', async () => {
  if (supabase) {
    const { data:{session} } = await supabase.auth.getSession();
    if (session) { await supabase.auth.signOut(); location.reload(); return; }
  }
  setAuthMode('signin'); dialog.showModal();
});
document.querySelector('#auth-close').addEventListener('click', () => dialog.close());
document.querySelector('#auth-switch').addEventListener('click', () => setAuthMode(authMode === 'signup' ? 'signin' : 'signup'));
document.querySelector('#forgot-password').addEventListener('click', async event => {
  event.preventDefault();
  if (!supabase) { authMessage.textContent = 'La recuperación se activa al conectar Supabase.'; return; }
  const email = document.querySelector('#auth-email').value.trim();
  if (!email) { authMessage.textContent = 'Escribe tu correo electrónico para enviarte el enlace.'; document.querySelector('#auth-email').focus(); return; }
  const { error } = await supabase.auth.resetPasswordForEmail(email,{redirectTo:`${location.origin}/reset-password.html`});
  authMessage.textContent = error ? 'No se pudo enviar el enlace. Inténtalo de nuevo.' : 'Si el correo está registrado, recibirás un enlace para restablecer la contraseña.';
});
authForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!supabase) { authMessage.textContent = 'El registro se activará al conectar el proyecto Supabase.'; return; }
  const email = document.querySelector('#auth-email').value.trim();
  const password = document.querySelector('#auth-password').value;
  const submit = document.querySelector('#auth-submit'); submit.disabled = true;
  const result = authMode === 'signup'
    ? await supabase.auth.signUp({ email, password, options:{ emailRedirectTo:location.origin, data:{policies_version:'draft-2026-11'} } })
    : await supabase.auth.signInWithPassword({ email, password });
  submit.disabled = false;
  if (result.error) { authMessage.textContent = result.error.message; return; }
  if (authMode === 'signup' && !result.data.session) { authMessage.textContent = 'Revisa tu correo para confirmar la cuenta.'; return; }
  if (authMode === 'signin') { await showAdminLink(result.data.user); dialog.close(); }
  else authMessage.textContent = 'Cuenta creada. ¡Bienvenido a JuegaLibre!';
});

async function showAdminLink(user) {
  if (!user || !supabase) return;
  const { data } = await supabase.from('user_roles').select('role').eq('user_id',user.id).maybeSingle();
  const admin = data?.role === 'admin';
  document.querySelector('#admin-link').classList.toggle('hidden',!admin);
  document.querySelector('#login-button').textContent = 'Cerrar sesión';
  const signup = document.querySelector('#signup-button');
  signup.textContent = 'Cuenta gratis';
  signup.disabled = true;
  signup.title = user.email || 'Sesión iniciada';
}
if (supabase) supabase.auth.getSession().then(({data}) => showAdminLink(data.session?.user));

document.querySelector('#focus-search').addEventListener('click', () => { search.focus(); document.querySelector('#explorar').scrollIntoView({behavior:'smooth'}); });
document.querySelector('#filter-toggle').addEventListener('click', () => document.querySelector('#categorias').scrollIntoView({behavior:'smooth',block:'center'}));
document.addEventListener('keydown', event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); search.focus(); document.querySelector('#explorar').scrollIntoView({behavior:'smooth'}); } });

const consentKey = 'juegalibre-analytics-consent';
const consentBanner = document.querySelector('#consent-banner');
if (!localStorage.getItem(consentKey)) consentBanner.hidden = false;
async function sendPageView() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  try { await fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:'page_view',page:location.pathname,appMode:standalone?'installed_web_app':'browser'})}); } catch { /* Analítica no debe interrumpir la navegación. */ }
}
document.querySelector('#consent-accept').addEventListener('click', () => { localStorage.setItem(consentKey,'accepted'); consentBanner.hidden = true; sendPageView(); });
document.querySelector('#consent-reject').addEventListener('click', () => { localStorage.setItem(consentKey,'rejected'); consentBanner.hidden = true; });
document.querySelector('#privacy-settings').addEventListener('click', event => { event.preventDefault(); localStorage.removeItem(consentKey); consentBanner.hidden = false; });
if (localStorage.getItem(consentKey) === 'accepted') sendPageView();
