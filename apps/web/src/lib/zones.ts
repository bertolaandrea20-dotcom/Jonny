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

export const CATEGORIES = [
  { key: 'CLEANING', label: 'Pulizie', icon: '🧹', gradient: 'from-emerald-400 to-teal-500' },
  { key: 'TUTORING', label: 'Ripetizioni', icon: '📚', gradient: 'from-orange-400 to-amber-500' },
  { key: 'PET_SITTING', label: 'Pet sitting', icon: '🐾', gradient: 'from-sky-400 to-cyan-500' },
  { key: 'BABYSITTING', label: 'Babysitter', icon: '👶', gradient: 'from-violet-400 to-purple-500' },
];

export const DAYS = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
export const euro = (n: number) => n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
export const km = (n: number) => (n < 1 ? `${Math.round(n * 1000)} m` : `${n.toLocaleString('it-IT', { maximumFractionDigits: 1 })} km`);
export const when = (d: string) =>
  new Date(d).toLocaleString('it-IT', { timeZone: 'Europe/Rome', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** "2027-01-14" + "18:00" a Roma, ovunque si trovi chi prenota. */
export function romeToIso(date: string, time: string): string {
  const naive = Date.parse(`${date}T${time}:00Z`);
  const offset = (at: number) => Date.parse(new Date(at).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).replace(' ', 'T') + 'Z') - at;
  return new Date(naive - offset(naive - offset(naive))).toISOString();
}
