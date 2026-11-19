// Il link personale di una squadriglia è <indirizzo>?s=<squadriglia>.<segreto>. Il Reparto usa l'indirizzo semplice.
// Il parametro resta nell'indirizzo, così "Aggiungi a Home" su iPhone conserva il link; in più lo salviamo sul telefono.
import { TEAMS } from './teams.js';

const KEY = 'cassa-eg:link';

export function getLink() {
  let raw = new URLSearchParams(location.search).get('s');
  try {
    if (raw) localStorage.setItem(KEY, raw);
    else raw = localStorage.getItem(KEY);
  } catch { /* storage bloccato: vale solo il parametro nell'indirizzo */ }
  const [team, secret] = (raw ?? '').split('.');
  return secret && TEAMS.some((t) => t.id === team) ? { team, secret } : null;
}

// Solo Reparto: un segreto casuale per squadriglia (e uno per il backup del Reparto), creato la prima volta
// e conservato su questo telefono. Una copia sta nel backup cloud del Reparto, così il "link di recupero" li ripristina tutti.
const SECRETS_KEY = 'cassa-eg:secrets';

function readSecrets() {
  try { return JSON.parse(localStorage.getItem(SECRETS_KEY)) ?? {}; } catch { return {}; }
}

export function setSecrets(secrets) {
  try { localStorage.setItem(SECRETS_KEY, JSON.stringify({ ...readSecrets(), ...secrets })); } catch { /* storage bloccato */ }
}

export function squadSecrets(ids) {
  const secrets = readSecrets();
  ids.forEach((id) => { secrets[id] ??= crypto.randomUUID().replaceAll('-', ''); });
  setSecrets(secrets);
  return secrets;
}

export const makeLink = (team, secret) => `${location.origin}${location.pathname}?s=${team}.${secret}`;
