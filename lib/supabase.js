import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const config = window.PORTAL_CONFIG || {};
const ready = /^https:\/\//.test(config.supabaseUrl || '') && !String(config.supabaseUrl).includes('TU-PROYECTO') && config.supabasePublishableKey && !String(config.supabasePublishableKey).includes('TU_CLAVE');
export const supabase = ready ? createClient(config.supabaseUrl, config.supabasePublishableKey) : null;
export const configured = Boolean(supabase);
