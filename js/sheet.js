// Collegamento al foglio Google del Reparto (solo Reparto). I movimenti non passano da qui: li porta Firebase, e lo script
// (apps-script/Code.gs) li allinea al foglio. L'app si limita ad avvisare lo script "c'è qualcosa di nuovo" per farlo partire subito;
// se l'avviso si perde, lo script parte comunque da solo ogni minuto.
const URL_KEY = 'cassa-eg:sheet-url';
const DELAY = 1500; // lascia a Firebase il tempo di ricevere la modifica prima che lo script la cerchi
const RETRY = 5000; // se lo script non l'ha ancora vista (Firebase in ritardo), un secondo avviso
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch { /* storage bloccato */ } };

let pending = 0;
let lastError = '';
let timer;
let retry = 0;

const changed = () => typeof window !== 'undefined' && window.dispatchEvent(new Event('sheet-status'));

export const getSheetUrl = () => read(URL_KEY);
export const sheetStatus = () => ({ pending, error: lastError });

export async function flush() {
  const url = getSheetUrl();
  if (!url) return;
  pending = 1;
  changed();
  try {
    // Testo semplice, così il browser non fa la richiesta preliminare CORS che Apps Script non gestisce.
    const out = await (await fetch(url, { method: 'POST', body: '{"a":"sync"}' })).json();
    if (!out.ok) throw new Error(out.error);
    lastError = '';
    if (out.msg === 'Tutto allineato' && retry-- > 0) timer = setTimeout(flush, RETRY);
  } catch (e) {
    lastError = e.message || 'Foglio non raggiungibile';
  }
  pending = 0;
  changed();
}

const nudge = () => { if (getSheetUrl()) { retry = 1; clearTimeout(timer); timer = setTimeout(flush, DELAY); } };

// Stesso contratto del cloud (store.js addSink): riceve ogni modifica locale.
export const sheetSink = { set: nudge, del: nudge };

// Collega (o scollega, con url nullo).
export function setSheetUrl(url) {
  write(URL_KEY, url);
  lastError = '';
  url ? flush() : changed();
}

if (typeof window !== 'undefined') window.addEventListener('online', flush);
