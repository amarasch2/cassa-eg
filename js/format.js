// Soldi sempre in centesimi interi: niente errori di virgola mobile.
const money = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
const day = new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: 'short' });

export const eur = (cents) => money.format(cents / 100);
export const toCents = (text) => Math.round(Number(String(text).trim().replace(',', '.')) * 100);
export const fromCents = (cents) => (cents / 100).toFixed(2); // con il punto: è il formato dei campi numerici
export const shortDate = (iso) => day.format(new Date(iso + 'T00:00')).replace('.', '');
export const today = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD in ora locale
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
