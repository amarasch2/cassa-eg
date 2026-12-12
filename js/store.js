// Stato dell'app e persistenza, un archivio locale per ogni squadriglia (così cambiare squadriglia non mischia i dati).
// Un movimento: { id, type: 'in'|'out', cents, note, date, receipt, autocert, op } (op = codice dell'operazione, vedi js/causali.js).
// Ogni modifica passa da save(), che aggiorna lo schermo (subscribe). La sincronizzazione col cloud usa setSink() e replace().
const TEAM_KEY = 'cassa-eg:team';
const keyOf = (team) => `cassa-eg:v1:${team ?? '_'}`;
const listeners = [];

const blank = () => ({ moves: [] });
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage pieno o bloccato: l'app resta usabile */ } };

function load(team) {
  try {
    const { opening, moves = [] } = JSON.parse(read(keyOf(team))) ?? {};
    // Migrazione: il vecchio "saldo iniziale" diventa un'entrata con quella descrizione.
    if (opening > 0) moves.push({ id: crypto.randomUUID(), type: 'in', cents: opening, note: 'Saldo iniziale', date: new Date().toLocaleDateString('sv-SE'), receipt: false });
    return { moves };
  } catch { return blank(); }
}

const state = { ...load(read(TEAM_KEY)), team: read(TEAM_KEY) };

function save() {
  write(keyOf(state.team), JSON.stringify({ moves: state.moves }));
  listeners.forEach((fn) => fn(state));
}

export const getState = () => state;
export const subscribe = (fn) => listeners.push(fn);

export function setTeam(id) {
  const first = !state.team; // alla prima scelta si tengono i dati già inseriti
  write(TEAM_KEY, id);
  if (!first) Object.assign(state, load(id));
  state.team = id;
  save();
}

export function replace(data) {
  Object.assign(state, blank(), data);
  save();
}

// Cloud (js/cloud.js) e foglio (js/sheet.js) si registrano come "sink": ricevono ogni modifica locale.
// I dati che arrivano dal cloud passano da replace() e non tornano indietro ai sink.
const sinks = [];
export const addSink = (s) => { sinks.push(s); };

export function upsert(move) {
  const saved = move.id ? move : { ...move, id: crypto.randomUUID() };
  const i = state.moves.findIndex((m) => m.id === saved.id);
  if (i < 0) state.moves.push(saved);
  else state.moves[i] = saved;
  sinks.forEach((s) => s.set(saved));
  save();
}

export function remove(id) {
  state.moves = state.moves.filter((m) => m.id !== id);
  sinks.forEach((s) => s.del(id));
  save();
}

// Un'uscita è "a posto" se ha lo scontrino consegnato o un'autocertificazione.
export const hasProof = (m) => Boolean(m.receipt || m.autocert);

export function totals({ moves }) {
  const sum = (type) => moves.filter((m) => m.type === type).reduce((a, m) => a + m.cents, 0);
  const income = sum('in');
  const spent = sum('out');
  const missing = moves.filter((m) => m.type === 'out' && !hasProof(m));
  return {
    income, spent, missing,
    balance: income - spent,
    missingSum: missing.reduce((a, m) => a + m.cents, 0),
  };
}
