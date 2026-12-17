import { getState, subscribe, upsert, remove, setTeam, addSink, replace, totals, hasProof } from './store.js';
import { eur, toCents, fromCents, shortDate, today, esc } from './format.js';
import { TEAMS, markHtml } from './teams.js';
import { CAUSALI, nameOf } from './causali.js';
import { sheetSink, setSheetUrl, getSheetUrl, sheetStatus, flush } from './sheet.js';
import { getLink, makeLink, squadSecrets, setSecrets, personalManifest } from './link.js';
import { cloudEnabled, makeSink, startSync, fetchSecrets, watchTeams } from './cloud.js';

const $ = (sel) => document.querySelector(sel);
const root = document.documentElement;
const RING = 2 * Math.PI * 86;
const SQUADS = TEAMS.filter((t) => t.id !== 'reparto');

function applyTeam(id) {
  const t = TEAMS.find((x) => x.id === id) ?? TEAMS[0];
  Object.entries(t.theme).forEach(([k, v]) => root.style.setProperty(`--${k}`, v));
  root.style.colorScheme = t.scheme;
  $('meta[name=theme-color]').content = t.theme.p;
  $('#team-mark').innerHTML = markHtml(t);
  $('#team-name').textContent = t.name;
}

const badge = (m) => (m.type === 'in' ? ['e', '+'] : hasProof(m) ? ['y', '✓'] : ['n', '!']);

// tag 'button' = riga modificabile, 'div' = riga in sola lettura (vista Reparto).
function rowHtml(m, tag = 'button') {
  const [cls, icon] = badge(m);
  const sign = m.type === 'in' ? '+' : '−';
  const inner = `<span class="bd ${cls}">${icon}</span>
    <span><span class="t">${esc(m.note)}</span><br><span class="s">${shortDate(m.date)}${m.op ? ` · ${esc(nameOf(m.op))}` : ''}</span></span>
    <span class="m">${sign}${eur(m.cents).replace('−', '')}</span>`;
  return tag === 'button' ? `<li><button class="r" data-id="${m.id}">${inner}</button></li>` : `<div class="r">${inner}</div>`;
}

// Prima gli scontrini mancanti, poi i più recenti.
const byPriority = (a, b) =>
  (a.type === 'out' && !hasProof(a) ? 0 : 1) - (b.type === 'out' && !hasProof(b) ? 0 : 1) || b.date.localeCompare(a.date);

function render() {
  const s = getState();
  const t = totals(s);
  const flow = t.income + t.spent;

  applyTeam(s.team);
  $('#open-sq').hidden = !(cloudEnabled && s.team === 'reparto');
  $('#open-fg').hidden = s.team !== 'reparto';
  $('#balance').textContent = eur(t.balance);
  $('#t-in').textContent = eur(t.income);
  $('#t-out').textContent = eur(t.spent);

  // Anello: il verde è la quota di entrate sul totale dei movimenti, il resto è arancio.
  $('#arc-out').style.strokeDasharray = `${RING} ${RING}`;
  $('#arc-out').style.stroke = flow ? '' : 'var(--p2)'; // senza movimenti l'anello è solo una traccia vuota
  $('#arc-in').style.strokeDasharray = `${flow ? (t.income / flow) * RING : 0} ${RING}`;

  $('#need').hidden = !t.missing.length;
  $('#need-label').textContent = `Scontrini da consegnare: ${t.missing.length}`;
  $('#need-sum').textContent = eur(t.missingSum);

  $('#list').innerHTML = s.moves.length
    ? [...s.moves].sort(byPriority).map((m) => rowHtml(m)).join('')
    : '<li class="empty">Nessun movimento. Se in cassa ci sono già dei soldi, registrali come entrata con l\'operazione "Saldo Iniziale".</li>';
}

// --- Dialog movimento ---
const mv = $('#mv');
const mvForm = mv.querySelector('form');
const field = (name) => mvForm.elements[name];

const isReparto = () => getState().team === 'reparto';

// L'operazione esiste solo per il Reparto (è quella del suo foglio). Cambia con il tipo: entrate 100-106, uscite 200-210.
function fillOps(type, selected) {
  field('op').closest('label').hidden = !isReparto();
  field('op').required = isReparto();
  if (!isReparto()) return;
  field('op').innerHTML = '<option value="">Scegli l\'operazione</option>'
    + CAUSALI[type].map(([code, name]) => `<option value="${code}">${name}</option>`).join('');
  field('op').value = CAUSALI[type].some(([code]) => code === selected) ? selected : '';
}

function openMove(m = { type: 'out', date: today() }) {
  mvForm.reset();
  mvForm.dataset.type = m.type;
  fillOps(m.type, m.op);
  field('id').value = m.id ?? '';
  field('type').value = m.type;
  field('amount').value = m.cents ? fromCents(m.cents) : '';
  field('note').value = m.note ?? '';
  field('date').value = m.date;
  field('receipt').checked = !!m.receipt;
  field('autocert').checked = !!m.autocert;
  $('#del').hidden = !m.id;
  mv.showModal();
}

mvForm.addEventListener('change', (e) => {
  if (e.target.name !== 'type') return;
  mvForm.dataset.type = e.target.value;
  fillOps(e.target.value);
});

// Importo: solo cifre e separatore decimale (il campo numerico lascia passare anche e, + e -).
field('amount').addEventListener('keydown', (e) => { if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault(); });

mvForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const cents = toCents(field('amount').value);
  if (!(cents > 0)) return field('amount').focus();
  const note = field('note').value.trim();
  if (!note) return field('note').focus(); // la descrizione è obbligatoria
  const type = field('type').value;
  upsert({
    id: field('id').value || undefined,
    type, cents, note,
    ...(isReparto() && { op: Number(field('op').value) }), // le squadriglie non hanno l'operazione (e Firebase rifiuta i campi undefined)
    date: field('date').value,
    receipt: type === 'out' && field('receipt').checked,
    autocert: type === 'out' && field('autocert').checked,
  });
  mv.close();
});

$('#del').onclick = () => { remove(field('id').value); mv.close(); };
$('#cancel-mv').onclick = () => mv.close();

// --- Squadriglia: il link personale decide chi sei, niente login ---
const link = getLink();

// Il Reparto salva la propria cassa nel cloud come backup: il suo percorso segreto sta in squadSecrets().reparto.
const SQUAD_IDS = SQUADS.map((t) => t.id);

async function startCloud() {
  if (!cloudEnabled) return;
  if (link?.team === 'reparto') setSecrets({ reparto: link.secret }); // telefono nuovo aperto dal link di recupero
  const me = link ?? { team: 'reparto', secret: squadSecrets(['reparto']).reparto };
  addSink(makeSink(me.secret)); // subito: le modifiche fatte mentre l'SDK si carica non vanno perse
  try {
    if (me.team === 'reparto') {
      const secrets = await fetchSecrets(me.secret); // telefono nuovo: ritrova anche i link delle squadriglie
      if (secrets) setSecrets(secrets);
    }
    await startSync(me.team, me.secret, {
      onMoves: (moves) => replace({ moves }),
      extra: me.team === 'reparto' ? () => ({ secrets: squadSecrets(SQUAD_IDS) }) : undefined,
    });
  } catch { /* offline: l'app resta locale e riprova al prossimo avvio */ }
}

// --- Reparto: vista delle squadriglie in sola lettura ---
const sq = $('#sq');
const msg = (text) => { $('#sq-msg').textContent = text; };
const openSquads = new Set(); // le voci aperte restano aperte quando arrivano aggiornamenti
let links = {};
let stopWatching;

function renderSquads(data) {
  $('#sq-list').innerHTML = SQUADS.map((t) => {
    const d = data[t.id] ?? { moves: [] };
    const tot = totals(d);
    const rows = d.moves.length ? [...d.moves].sort(byPriority).map((m) => rowHtml(m, 'div')).join('') : '<p class="empty">Nessun movimento.</p>';
    return `<li><details data-id="${t.id}" ${openSquads.has(t.id) ? 'open' : ''} style="--c:${t.theme.fire}">
      <summary><span class="mk">${markHtml(t)}</span>
        <span class="sqn">${t.name}<small>${tot.missing.length ? `${tot.missing.length} scontrini mancanti` : 'Scontrini a posto'}</small></span>
        <b>${eur(tot.balance)}</b></summary>${rows}
      <button class="link" data-copy="${t.id}">Copia il link di ${t.name}</button></details></li>`;
  }).join('');
}

async function showSquads() {
  msg('');
  $('#sq-list').innerHTML = '';
  sq.showModal();
  links = squadSecrets([...SQUAD_IDS, 'reparto']);
  try {
    stopWatching = await watchTeams(Object.fromEntries(SQUAD_IDS.map((id) => [id, links[id]])), renderSquads, () => msg('Non riesco a leggere i dati. Controlla la rete.'));
  } catch { msg('Non riesco a collegarmi a Firebase. Controlla la rete.'); }
}

$('#open-sq').onclick = showSquads;

sq.addEventListener('toggle', (e) => {
  const id = e.target.dataset?.id;
  if (id) e.target.open ? openSquads.add(id) : openSquads.delete(id);
}, true);

$('#sq-list').addEventListener('click', async (e) => {
  const id = e.target.closest('[data-copy]')?.dataset.copy;
  if (!id) return;
  const url = makeLink(id, links[id]);
  try { await navigator.clipboard.writeText(url); msg(`Link di ${TEAMS.find((t) => t.id === id).name} copiato. Mandalo solo a quella squadriglia.`); }
  catch { msg(url); } // se la copia è bloccata, il link resta selezionabile qui
});

$('#copy-backup').onclick = async () => {
  const url = makeLink('reparto', links.reparto);
  try { await navigator.clipboard.writeText(url); msg('Link di recupero copiato. Conservalo in un posto sicuro: solo tu devi averlo.'); }
  catch { msg(url); }
};

$('#close-sq').onclick = () => sq.close();
sq.addEventListener('close', () => stopWatching?.());

// --- Reparto: collegamento al foglio Google ---
const fg = $('#fg');
const fgForm = fg.querySelector('form');

function showSheetStatus() {
  const { pending, error } = sheetStatus();
  $('#open-fg').textContent = !getSheetUrl() ? 'Collega foglio' : error ? 'Foglio ⚠' : pending ? 'Foglio …' : 'Foglio ✓';
  $('#fg-msg').textContent = !getSheetUrl() ? '' : error ? `Errore: ${error}` : pending ? 'Allineamento in corso…' : 'Collegato: foglio e app sono allineati.';
}

$('#open-fg').onclick = () => {
  fgForm.elements.url.value = getSheetUrl() ?? '';
  showSheetStatus();
  fg.showModal();
};
fgForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const url = fgForm.elements.url.value.trim();
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) return void ($('#fg-msg').textContent = 'L\'indirizzo deve iniziare con https://script.google.com e finire con /exec.');
  setSheetUrl(url);
  fg.close();
});
$('#fg-off').onclick = () => { setSheetUrl(null); fg.close(); };
$('#fg-cancel').onclick = () => fg.close();window.addEventListener('sheet-status', showSheetStatus);

// --- Avvio ---
document.querySelectorAll('[data-new]').forEach((b) =>
  b.addEventListener('click', () => openMove({ type: b.dataset.new, date: today() })));
$('#list').addEventListener('click', (e) => {
  const id = e.target.closest('[data-id]')?.dataset.id;
  if (id) openMove(getState().moves.find((m) => m.id === id));
});

const wanted = link?.team ?? 'reparto';
personalManifest(TEAMS.find((t) => t.id === wanted).name);
if (getState().team !== wanted) setTeam(wanted);
if (wanted === 'reparto') addSink(sheetSink); // il foglio è solo del Reparto
subscribe(render);
render();
showSheetStatus();
flush();
startCloud();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
