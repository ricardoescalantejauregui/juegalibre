import { supabase, configured } from './lib/supabase.js';

const message = document.querySelector('#reset-message');
const form = document.querySelector('#reset-form');
let validSession = false;
if (!configured) message.textContent = 'Conecta primero el proyecto Supabase.';
else {
  const { data } = await supabase.auth.getSession();
  validSession = Boolean(data.session);
  if (!validSession) message.textContent = 'El enlace no es válido o ya venció. Solicita uno nuevo desde el inicio de sesión.';
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!validSession) return;
  const { error } = await supabase.auth.updateUser({password:document.querySelector('#new-password').value});
  message.textContent = error ? 'No se pudo actualizar. Solicita un enlace nuevo e inténtalo otra vez.' : 'Contraseña actualizada. Ya puedes iniciar sesión.';
});
