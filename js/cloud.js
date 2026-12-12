// Sincronizzazione con Firebase, senza login per nessuno. L'SDK si scarica solo se la configurazione è presente.
// Ogni cassa (squadriglia o Reparto) vive in teams/<segreto>/moves/<id>: un percorso lungo e casuale che conosce solo chi ha
// il suo link. Il cloud è la fonte di verità: ogni telefono scrive le proprie modifiche e riceve quelle degli altri in tempo reale.
// Il Reparto legge anche le squadriglie una per una e tiene i loro segreti nella propria scheda teams/<segreto> { team, secrets }.
import { firebaseConfig } from './firebase-config.js';
import { getState } from './store.js';

const CDN = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const cloudEnabled = Boolean(firebaseConfig.apiKey);

let sdk;
async function init() {
  if (sdk) return sdk;
  const [{ initializeApp }, F] = await Promise.all(['app', 'firestore'].map((m) => import(`${CDN}firebase-${m}.js`)));
  const app = initializeApp(firebaseConfig);
  // La cache locale tiene le scritture in coda finché torna il segnale.
  // AutoDetectLongPolling: se un antivirus o un proxy trattiene il canale continuo (aggiornamenti in ritardo di minuti), passa al metodo alternativo.
  sdk = { F, db: F.initializeFirestore(app, { localCache: F.persistentLocalCache(), experimentalAutoDetectLongPolling: true }) };
  return sdk;
}

const warn = (e) => console.warn('Sincronizzazione non riuscita', e);
const asMoves = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

// Scritture: lo store le chiama a ogni modifica locale. shortcut: se l'SDK non si carica (primo avvio senza rete) la modifica resta solo locale.
export function makeSink(secret) {
  const ref = async (id) => { const { F, db } = await init(); return { F, ref: F.doc(db, 'teams', secret, 'moves', id) }; };
  return {
    set: async ({ id, ...data }) => { const { F, ref: r } = await ref(id); F.setDoc(r, data).catch(warn); },
    del: async (id) => { const { F, ref: r } = await ref(id); F.deleteDoc(r).catch(warn); },
  };
}

// Letture: onMoves riceve l'elenco completo dei movimenti ogni volta che cambia, anche per le modifiche degli altri telefoni.
// extra: campi da salvare nella scheda della cassa (il Reparto ci mette i segreti delle squadriglie).
export async function startSync(team, secret, { onMoves, extra, onError = warn }) {
  const { F, db } = await init();
  F.setDoc(F.doc(db, 'teams', secret), { team, ...extra?.() }, { merge: true }).catch(warn);
  let first = true;
  return F.onSnapshot(F.collection(db, 'teams', secret, 'moves'), { includeMetadataChanges: true }, (snap) => {
    const moves = asMoves(snap);
    // Una copia in cache vuota non è una prova che il cloud sia vuoto: la si ignora.
    if (snap.metadata.fromCache) return void (moves.length && onMoves(moves));
    if (first && !moves.length) {
      // Cloud vuoto confermato dal server: è una cassa nuova, e i movimenti già presenti sul telefono ci vanno caricati.
      const sink = makeSink(secret);
      getState().moves.forEach((m) => sink.set(m));
    } else onMoves(moves);
    first = false;
  }, onError);
}

// Solo Reparto, telefono nuovo: ritrova i segreti salvati nel backup (link delle squadriglie).
export async function fetchSecrets(secret) {
  const { F, db } = await init();
  return (await F.getDoc(F.doc(db, 'teams', secret))).data()?.secrets;
}

// Solo Reparto: segue in tempo reale le squadriglie. secrets = { squadriglia: segreto }; cb riceve { squadriglia: { moves } }.
export async function watchTeams(secrets, cb, onError) {
  const { F, db } = await init();
  const data = Object.fromEntries(Object.keys(secrets).map((team) => [team, { moves: [] }]));
  const stops = Object.entries(secrets).map(([team, secret]) =>
    F.onSnapshot(F.collection(db, 'teams', secret, 'moves'), (snap) => { data[team].moves = asMoves(snap); cb(data); }, onError));
  cb(data);
  return () => stops.forEach((stop) => stop());
}
