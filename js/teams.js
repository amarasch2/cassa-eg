// Una squadriglia = nome, stemma e colori. Il tema si applica come variabili CSS (vedi applyTeam in app.js).
// Lo stemma è una sagoma in img/animali/<img> (autori in img/animali/CREDITI.md), colorata con --fire tramite maschera CSS.
const dark = (p, p2, fire, gr, ink = '#f3efe3', mu = '#a8a89c') =>
  ({ p, p2, ink, mu, fire, gr, on: p, ong: p });

export const TEAMS = [
  { id: 'reparto', name: 'Reparto', scheme: 'dark',
    theme: dark('#0c1d19', '#14302a', '#ff8a3d', '#69b87a', '#f1ead6', '#8fa89c'),
    mark: '<circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" stroke-width="10"/><path d="M50 26c12 16 22 24 22 38a22 22 0 01-44 0c0-8 4-14 9-18 0 8 4 12 8 12 2-11 1-20 5-32z"/>' },
  { id: 'lupi', name: 'Lupi', scheme: 'dark', img: 'lupi.svg',
    theme: dark('#121110', '#28240f', '#f2c230', '#d9d2ad', '#f6f1dc', '#a8a283') },
  { id: 'rondini', name: 'Rondini', scheme: 'light', img: 'rondini.svg',
    theme: { p: '#f3fafe', p2: '#d5ecf8', ink: '#0f3550', mu: '#4f7890', fire: '#0f6a9e', gr: '#6fc3ea', on: '#ffffff', ong: '#0f3550' } },
  { id: 'aquile', name: 'Aquile', scheme: 'dark', img: 'aquile.svg',
    theme: dark('#0d130f', '#182a1d', '#2fa35a', '#9be0b1', '#e9f3ea', '#8fa996') },
  { id: 'aironi', name: 'Aironi', scheme: 'dark', img: 'aironi.svg',
    theme: dark('#262b2b', '#384040', '#86c95f', '#c3cac8', '#eef1ef', '#aab3b1') },
  { id: 'cobra', name: 'Cobra', scheme: 'dark', img: 'cobra.svg',
    theme: dark('#121110', '#2b190a', '#ff7a1a', '#ffbd85', '#f6ede3', '#b09a86') },
  { id: 'scoiattoli', name: 'Scoiattoli', scheme: 'dark', img: 'scoiattoli.svg',
    theme: dark('#130d0d', '#2c1313', '#e5392d', '#f4a29a', '#f6eceb', '#b39a98') },
  { id: 'pantere', name: 'Pantere', scheme: 'dark', img: 'pantere.svg',
    theme: dark('#0b0b0b', '#202020', '#ffffff', '#8c8c8c', '#f5f5f5', '#a0a0a0') },
  { id: 'panda', name: 'Panda', scheme: 'dark', img: 'panda.svg',
    theme: dark('#100c16', '#251b35', '#a066ea', '#d3b3ff', '#f1ecf7', '#a89bbd') },
];

export const markHtml = (t) => t.img
  // Il percorso va nello stile in linea (non in una variabile CSS): così è relativo alla pagina e non a css/style.css.
  ? `<span class="mark" style="-webkit-mask-image:url(img/animali/${t.img});mask-image:url(img/animali/${t.img})" role="img" aria-label="${t.name}"></span>`
  : `<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${t.mark}</svg>`;
