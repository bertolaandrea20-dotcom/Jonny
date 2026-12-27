/** Quartieri di Milano: posizione indicativa del centro zona, così non serve il GPS. */
export const ZONES: [string, number, number][] = [
  ['Bicocca', 45.5147, 9.2110], ['Bovisa', 45.5030, 9.1610], ['Centro', 45.4642, 9.1900], ['Città Studi', 45.4785, 9.2273],
  ['Corvetto', 45.4400, 9.2230], ['Fiera / San Siro', 45.4780, 9.1400], ['Garibaldi', 45.4810, 9.1870], ['Isola', 45.4880, 9.1890],
  ['Lambrate', 45.4836, 9.2436], ['Lorenteggio', 45.4500, 9.1330], ['Loreto', 45.4860, 9.2160], ['Navigli', 45.4510, 9.1760],
  ['Niguarda', 45.5190, 9.1920], ['Porta Romana', 45.4510, 9.2020], ['Porta Venezia', 45.4745, 9.2050], ['Rogoredo', 45.4330, 9.2390],
  ['Sempione', 45.4790, 9.1700],
];
export const zoneData = (name: string) => {
  const z = ZONES.find((x) => x[0] === name);
  return z ? { address: z[0], latitude: z[1], longitude: z[2] } : null;
};

const BASE = '/Jonny/img';
export const CATEGORIES = [
  { key: 'CLEANING', label: 'Pulizie', img: `${BASE}/pulizie.jpg` },
  { key: 'TUTORING', label: 'Ripetizioni', img: `${BASE}/ripetizioni.jpg` },
  { key: 'PET_SITTING', label: 'Pet sitting', img: `${BASE}/pet.jpg` },
  { key: 'BABYSITTING', label: 'Babysitter', img: `${BASE}/babysitter.jpg` },
];
export const categoryOf = (key: string) => CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[0];

export const DAYS = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
export const euro = (n: number) => n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
export const km = (n: number) => (n < 0.2 ? 'nella tua zona' : n < 1 ? `a ${Math.round(n * 1000)} m` : `a ${n.toLocaleString('it-IT', { maximumFractionDigits: 1 })} km`);
export const hours = (min: number) => (min === 60 ? '1 ora' : min === 90 ? '1 ora e mezza' : `${(min / 60).toLocaleString('it-IT')} ore`);

const ROME = { timeZone: 'Europe/Rome' } as const;
const romeDate = (d: Date) => d.toLocaleDateString('sv-SE', ROME);
/** "oggi", "domani", "martedì" entro la settimana, poi "martedì 5 gennaio". Riceve "2027-01-05". */
export function dayName(date: string): string {
  const days = Math.round((Date.parse(date) - Date.parse(romeDate(new Date()))) / 86_400_000);
  if (days === 0) return 'oggi';
  if (days === 1) return 'domani';
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('it-IT', { ...ROME, weekday: 'long', ...(days > 1 && days < 7 ? {} : { day: 'numeric', month: 'long' }) });
}
/** "domani alle 10:00" */
export const when = (iso: string) => `${dayName(romeDate(new Date(iso)))} alle ${new Date(iso).toLocaleTimeString('it-IT', { ...ROME, hour: '2-digit', minute: '2-digit' })}`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "2027-01-14" + "18:00" a Roma, ovunque si trovi chi prenota. */
export function romeToIso(date: string, time: string): string {
  const naive = Date.parse(`${date}T${time}:00Z`);
  const offset = (at: number) => Date.parse(new Date(at).toLocaleString('sv-SE', ROME).replace(' ', 'T') + 'Z') - at;
  return new Date(naive - offset(naive - offset(naive))).toISOString();
}

/** Memoria del browser: può mancare (navigazione privata), quindi mai dare per scontato che funzioni. */
export const store = {
  get(key: string): string | null {
    try { return sessionStorage.getItem(key) ?? localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string, forever = false) {
    try { (forever ? localStorage : sessionStorage).setItem(key, value); } catch { /* pazienza */ }
  },
  remove(key: string) {
    try { sessionStorage.removeItem(key); localStorage.removeItem(key); } catch { /* pazienza */ }
  },
};

/** Dove tornare dopo l'accesso: solo pagine interne. */
export const safeNext = (next: string | null) => (next && /^\/[a-z]/.test(next) ? next : null);
