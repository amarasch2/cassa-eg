// Operazioni del foglio PRIMA NOTA, copiate dalla scheda Configurazione (che l'app non legge né modifica).
// shortcut: se nel foglio aggiungi o rinomini operazioni, aggiornale anche qui: i nomi devono coincidere esattamente (il foglio li somma per nome).
export const CAUSALI = {
  in: [
    [100, 'Saldo Iniziale'], [101, 'Entrate per Attività'], [102, 'Anticipo Quote'], [103, 'Entrate da Gruppo'],
    [104, 'Entrate da Autofinanziamento'], [105, 'Entrate da Quote Mensili'], [106, 'Entrate da Quote VdB'],
  ],
  out: [
    [200, 'Spese per Attività'], [201, 'Spese per Sede'], [202, 'Spese per Alimentari'], [203, 'Spese per Divise'],
    [204, 'Spese per Cancelleria'], [205, 'Spese per Donazioni'], [206, 'Spese per Campi'], [207, 'Spese per Caravella'],
    [208, 'Accantonamento'], [209, 'Prelievo Contanti'], [210, 'Spese Banca'],
  ],
};

const byCode = new Map([...CAUSALI.in, ...CAUSALI.out]);
export const nameOf = (code) => byCode.get(Number(code)) ?? '';
