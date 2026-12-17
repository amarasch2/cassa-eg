// Il link personale di una squadriglia è <indirizzo>?s=<squadriglia>.<segreto>. Il Reparto usa l'indirizzo semplice.
// Conta solo l'indirizzo: niente copia sul telefono, altrimenti aprire il link di una squadriglia
// trasformerebbe per sempre l'app del Reparto in quella squadriglia. L'app installata riparte con ?s= grazie a personalManifest().
import { TEAMS } from './teams.js';

try { localStorage.removeItem('cassa-eg:link'); } catch { /* storage bloccato */ } // pulizia della vecchia versione

export function getLink() {
  const raw = new URLSearchParams(location.search).get('s');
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

// Manifest su misura per questo indirizzo: con un solo manifest condiviso Android scambia l'app dei Lupi per quella
// del Reparto già installata, e l'app installata ripartirebbe senza ?s=. Qui start_url e id contengono il link completo.
// Nome e icona (icons/<squadra>-<lato>.png) valgono per Android (manifest) e iPhone (title e apple-touch-icon).
export async function personalManifest(team) {
  const name = `Cassa ${team.name}`;
  document.title = name;
  document.querySelector('meta[name=apple-mobile-web-app-title]').content = name;
  document.querySelector('link[rel=apple-touch-icon]').href = `icons/${team.id}-180.png`;
  const el = document.querySelector('link[rel=manifest]');
  try {
    const m = await (await fetch(el.href)).json();
    const abs = (p) => new URL(p, el.href).href; // in un data: URL i percorsi relativi non valgono
    const url = location.href.split('#')[0];
    Object.assign(m, { name, short_name: name, id: url, start_url: url, scope: abs('./') });
    // le sagome stanno nel 58% centrale, quindi reggono anche il ritaglio rotondo di Android (maskable)
    m.icons = [192, 512].map((n) => ({ src: abs(`icons/${team.id}-${n}.png`), sizes: `${n}x${n}`, type: 'image/png', purpose: team.img ? 'any maskable' : 'any' }));
    el.href = `data:application/manifest+json,${encodeURIComponent(JSON.stringify(m))}`;
  } catch { /* offline: resta il manifest normale */ }
}

export const makeLink =(team, secret) => `${location.origin}${location.pathname}?s=${team}.${secret}`;
