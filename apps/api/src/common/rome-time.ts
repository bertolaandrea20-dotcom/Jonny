/** La disponibilità è salvata in ora di Roma ("09:00"); le prenotazioni in UTC. */
const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Rome', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

export function utcToRome(d: Date): { date: string; time: string } {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export function romeToUtc(date: string, time: string): Date {
  const naive = new Date(`${date}T${time}:00Z`);
  if (isNaN(naive.getTime())) return naive;
  const offset = (at: Date) => {
    const r = utcToRome(at);
    return new Date(`${r.date}T${r.time}:00Z`).getTime() - at.getTime();
  };
  // Due passaggi: il primo può cadere dall'altra parte del cambio d'ora
  const guess = new Date(naive.getTime() - offset(naive));
  return new Date(naive.getTime() - offset(guess));
}

export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
