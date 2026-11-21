import { supabase, configured } from './lib/supabase.js';

const $ = selector => document.querySelector(selector);
const authPanel = $('#admin-auth');
const adminApp = $('#admin-app');
const dialog = $('#game-dialog');
const toast = (id, message) => { $(id).textContent = message; };
let currentUser = null;
let gameRows = [];
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function setLoginError(message) { toast('#admin-auth-error', message); }
function switchView(name) {
  document.querySelectorAll('.side-link').forEach(button => button.classList.toggle('active', button.dataset.view === name));
  document.querySelectorAll('.admin-view').forEach(view => view.classList.toggle('active', view.id === `view-${name}`));
  if (name === 'analytics') loadAnalytics();
  if (name === 'content') loadContent();
}
document.querySelectorAll('.side-link').forEach(button => button.addEventListener('click', () => switchView(button.dataset.view)));

async function verifyAdmin(user) {
  if (!supabase || !user) return false;
  const { data, error } = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
  return !error && data?.role === 'admin';
}

async function startAdmin(user) {
  if (!await verifyAdmin(user)) {
    setLoginError('Esta cuenta no tiene permisos de administración. Pide al propietario que asigne el rol admin en Supabase.');
    await supabase.auth.signOut();
    return;
  }
  currentUser = user;
  authPanel.hidden = true;
  adminApp.hidden = false;
  $('#admin-logout').hidden = false;
  $('#admin-logout').textContent = user.email || 'Cerrar sesión';
  await loadGames();
}

$('#admin-login-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!configured) { setLoginError('Primero conecta config.js con la URL y clave pública de tu proyecto Supabase.'); return; }
  const button = event.currentTarget.querySelector('button[type=submit]');
  button.disabled = true;
  const { data, error } = await supabase.auth.signInWithPassword({ email:$('#admin-email').value.trim(), password:$('#admin-password').value });
  button.disabled = false;
  if (error) { setLoginError('No se pudo iniciar sesión. Revisa el correo y la contraseña.'); return; }
  await startAdmin(data.user);
});

$('#admin-logout').addEventListener('click', async () => { await supabase.auth.signOut(); location.reload(); });
$('#new-game').addEventListener('click', () => openGameDialog());
$('#game-close').addEventListener('click', () => dialog.close());
$('#game-cancel').addEventListener('click', () => dialog.close());
$('#game-title').addEventListener('input', event => { if (!$('#game-id').value) $('#game-slug').value = event.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); });
$('#admin-search').addEventListener('input', renderGameRows);

function openGameDialog(game) {
  $('#game-form').reset();
  $('#game-id').value = game?.id || '';
  $('#game-title').value = game?.title || '';
  $('#game-slug').value = game?.slug || '';
  $('#game-genre').value = game?.genre || 'Arcade';
  $('#game-creator').value = game?.creator || '';
  $('#game-summary').value = game?.summary || '';
  $('#game-browser-url').value = game?.browser_url || '';
  $('#game-art-label').value = game?.art_label || '';
  $('#game-published').checked = game?.status === 'published';
  $('#game-dialog-title').textContent = game ? 'Editar juego' : 'Añadir juego';
  $('#game-form-error').textContent = '';
  dialog.showModal();
}

async function uploadAsset(file, gameId, kind) {
  if (!file) return null;
  const isCover = kind === 'cover';
  const maxBytes = isCover ? 4 * 1024 * 1024 : 100 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error(isCover ? 'La portada supera 4 MB.' : 'El juego supera el límite de 100 MB.');
  const allowed = isCover ? ['image/jpeg','image/png','image/webp'] : ['application/zip','application/x-zip-compressed','application/octet-stream'];
  if (!allowed.includes(file.type) && !(kind === 'build' && file.name.toLowerCase().endsWith('.zip'))) throw new Error(isCover ? 'La portada debe ser JPG, PNG o WebP.' : 'El paquete descargable debe ser un archivo .zip.');
  const ext = isCover ? (file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]) : 'zip';
  const path = `${gameId}/${Date.now()}-${kind}.${ext}`;
  const { error } = await supabase.storage.from('game-assets').upload(path,file,{upsert:false,contentType:file.type || 'application/zip',cacheControl:'3600'});
  if (error) throw new Error(`No se pudo cargar ${isCover ? 'la portada' : 'el juego'}: ${error.message}`);
  const { data } = supabase.storage.from('game-assets').getPublicUrl(path);
  return data.publicUrl;
}

$('#game-form').addEventListener('submit', async event => {
  event.preventDefault();
  const save = $('#game-save'); save.disabled = true; $('#game-form-error').textContent = 'Guardando…';
  try {
    const existing = gameRows.find(row => row.id === $('#game-id').value);
    const id = existing?.id || crypto.randomUUID();
    const browserUrlText = $('#game-browser-url').value.trim();
    if (browserUrlText && new URL(browserUrlText).protocol !== 'https:') throw new Error('El enlace del juego debe usar HTTPS.');
    if ($('#game-published').checked && !browserUrlText && !$('#game-build').files[0] && !existing?.download_path) throw new Error('Para publicar, añade una URL jugable o un paquete ZIP descargable.');
    const coverUrl = await uploadAsset($('#game-cover').files[0],id,'cover');
    const downloadUrl = await uploadAsset($('#game-build').files[0],id,'build');
    const record = {
      id,
      title:$('#game-title').value.trim(),
      slug:$('#game-slug').value.trim(),
      genre:$('#game-genre').value,
      creator:$('#game-creator').value.trim() || 'Comunidad JuegaLibre',
      summary:$('#game-summary').value.trim(),
      browser_url:browserUrlText || null,
      cover_url:coverUrl || existing?.cover_url || null,
      download_path:downloadUrl || existing?.download_path || null,
      art_label:$('#game-art-label').value.trim() || null,
      status:$('#game-published').checked ? 'published' : 'draft',
      published_at:$('#game-published').checked ? (existing?.published_at || new Date().toISOString()) : null
    };
    const query = existing ? supabase.from('games').update(record).eq('id',id) : supabase.from('games').insert(record);
    const { error } = await query;
    if (error) throw new Error(error.message);
    dialog.close(); await loadGames();
  } catch (error) { $('#game-form-error').textContent = error.message || 'No se pudo guardar el juego.'; }
  finally { save.disabled = false; }
});

async function loadGames() {
  const { data, error } = await supabase.from('games').select('*').order('created_at',{ascending:false});
  if (error) { $('#game-list').innerHTML = `<div class="admin-note">No se pudieron leer los juegos: ${esc(error.message)}</div>`; return; }
  gameRows = data || [];
  $('#count-published').textContent = gameRows.filter(game => game.status === 'published').length;
  $('#count-draft').textContent = gameRows.filter(game => game.status === 'draft').length;
  renderGameRows();
}

function renderGameRows() {
  const query = $('#admin-search').value.trim().toLocaleLowerCase('es');
  const rows = gameRows.filter(game => !query || `${game.title} ${game.creator} ${game.genre}`.toLocaleLowerCase('es').includes(query));
  $('#game-list').innerHTML = rows.length ? rows.map(game => `<div class="game-row"><div class="row-game">${game.cover_url ? `<img class="row-cover" src="${esc(game.cover_url)}" alt="">` : '<div class="row-cover"></div>'}<div><strong>${esc(game.title)}</strong><small>/${esc(game.slug)}</small></div></div><span class="row-genre">${esc(game.genre)}</span><span class="row-status"><i class="status-pill ${game.status==='draft'?'draft':''}">${game.status==='published'?'Publicado':'Borrador'}</i></span><div class="row-actions"><button data-edit="${esc(game.id)}">Editar</button><button class="delete" data-delete="${esc(game.id)}">Eliminar</button></div></div>`).join('') : '<div class="admin-note">Todavía no hay juegos. Añade el primero para comenzar el catálogo.</div>';
  document.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => openGameDialog(gameRows.find(game => game.id === button.dataset.edit))));
  document.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', () => deleteGame(button.dataset.delete)));
}

async function deleteGame(id) {
  const game = gameRows.find(row => row.id === id);
  if (!game || !confirm(`¿Eliminar “${game.title}” del catálogo?`)) return;
  const { error } = await supabase.from('games').delete().eq('id',id);
  if (error) { alert(`No se pudo eliminar: ${error.message}`); return; }
  const paths = [game.cover_url,game.download_path].map(url => { const marker = '/game-assets/'; const index = (url || '').indexOf(marker); return index >= 0 ? url.slice(index + marker.length) : null; }).filter(Boolean);
  if (paths.length) await supabase.storage.from('game-assets').remove(paths);
  await loadGames();
}

const defaultContent = { title:'Juega algo',highlight:'increíble.',description:'Descubre juegos independientes para jugar al instante o descargar. Gratis, sin vueltas y hechos por gente como tú.',creators:'El mundo quiere jugarlo.' };
async function loadContent() {
  const { data } = await supabase.from('site_content').select('value').eq('key','homepage').maybeSingle();
  const content = data?.value || defaultContent;
  $('#content-title').value = content.title || defaultContent.title;
  $('#content-highlight').value = content.highlight || defaultContent.highlight;
  $('#content-description').value = content.description || defaultContent.description;
  $('#content-creators').value = content.creators || defaultContent.creators;
}
$('#content-form').addEventListener('submit', async event => {
  event.preventDefault();
  const value = {title:$('#content-title').value.trim(),highlight:$('#content-highlight').value.trim(),description:$('#content-description').value.trim(),creators:$('#content-creators').value.trim()};
  const { error } = await supabase.from('site_content').upsert({key:'homepage',value,updated_by:currentUser.id,updated_at:new Date().toISOString()},{onConflict:'key'});
  toast('#content-message',error ? `No se guardó: ${error.message}` : 'Cambios guardados.');
});

async function loadAnalytics() {
  const { data, error } = await supabase.from('analytics_events').select('country,device,browser,os,app_mode').eq('event','page_view').limit(10000);
  if (error) { $('#country-list').textContent = 'La analítica todavía no está disponible.'; return; }
  const events = data || [];
  const tally = key => events.reduce((map,row) => { const label = row[key] || 'Desconocido'; map[label]=(map[label]||0)+1; return map; },{});
  const fill = (selector,counts) => { const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,10); $(selector).innerHTML=sorted.map(([label,count])=>`<div class="analytics-item"><span>${esc(label.replaceAll('_',' '))}</span><b>${count}</b></div>`).join('')||'<div class="analytics-item">Aún no hay datos aceptados.</div>'; };
  $('#analytics-total').textContent = events.length;
  $('#analytics-countries').textContent = Object.keys(tally('country')).filter(country=>country!=='unknown').length;
  $('#analytics-devices').textContent = Object.keys(tally('device')).length;
  fill('#country-list',tally('country'));
  const platformCounts={};
  for (const [kind,key] of [['Navegador','browser'],['Sistema','os'],['Acceso','app_mode']]) for (const [label,count] of Object.entries(tally(key))) platformCounts[`${kind} · ${label}`]=count;
  fill('#platform-list',platformCounts);
}

if (!configured) setLoginError('Configura config.js y ejecuta la migración SQL antes de usar el CMS.');
else supabase.auth.getSession().then(({data}) => { if (data.session?.user) startAdmin(data.session.user); });
