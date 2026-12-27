// Prova completa sul server acceso: node test/flow.mjs   (serve DATABASE_URL per spostare indietro una data)
import pg from 'pg';
const API = process.env.API_URL || 'http://localhost:3001/api';
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
let ok = 0, ko = 0;
const check = (name, cond, extra) => { cond ? ok++ : ko++; console.log(`${cond ? '✓' : '✗ FALLITO'} ${name}`, cond ? '' : JSON.stringify(extra)); };
const call = async (method, path, token, body) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  const t = await r.text(); return { s: r.status, d: t ? JSON.parse(t) : null };
};
const id = Date.now(), milan = { address: 'Città Studi', latitude: 45.4785, longitude: 9.2273 };
const signup = (n, role) => call('POST', '/auth/register', null, { email: `${n}${id}@example.com`, password: 'prova-prova', firstName: n, lastName: 'Prova', role, ...milan });
await db.connect();

check('nessuno può registrarsi come ADMIN', (await signup('furbo', 'ADMIN')).s === 400);
const A = (await signup('Anna', 'CLIENT')).d, B = (await signup('Bea', 'CLIENT')).d, P = (await signup('Piero', 'PROFESSIONAL')).d;
check('registrazione', A.accessToken && P.accessToken && !A.user.password, A);
const a = A.accessToken, b = B.accessToken, p = P.accessToken;

const me = (await call('GET', '/professionals/me', p)).d;
check('servizio con prezzo', (await call('POST', '/professionals/me/services/home-cleaning', p, { customRate: 20 })).s === 201);
check('prezzo negativo rifiutato', (await call('POST', '/professionals/me/services/ironing', p, { customRate: -5 })).s === 400);
check('orari al contrario rifiutati', (await call('POST', '/professionals/me/availability', p, { slots: [{ dayOfWeek: 1, startTime: '18:00', endTime: '09:00' }] })).s === 400);
await call('POST', '/professionals/me/availability', p, { slots: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, startTime: '09:00', endTime: '13:00' })) });

const found = (await call('GET', `/matching/search?category=CLEANING&latitude=${milan.latitude}&longitude=${milan.longitude}`, a)).d;
check('il cliente trova il professionista', found.some((x) => x.profileId === me.id && x.hourlyRate === 20 && x.lastName === 'P.'), found);
const day = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
const slots = async (d = 120) => (await call('GET', `/professionals/${me.id}/slots?date=${day}&duration=${d}`)).d;
const calendar = (await call('GET', `/professionals/${me.id}/calendar?duration=120`)).d;
check('calendario di 14 giorni senza accesso', calendar.length === 14 && JSON.stringify(calendar.find((x) => x.date === day)?.slots) === JSON.stringify(await slots()));
const guest = await call('GET', `/matching/search?category=CLEANING&latitude=${milan.latitude}&longitude=${milan.longitude}`);
check('ricerca senza accesso, con primo giorno libero e cognome abbreviato', guest.s === 200 && guest.d.every((x) => /^\d{4}-/.test(x.nextFree) && /^.\.$/.test(x.lastName)));
check('orari liberi', JSON.stringify(await slots()) === JSON.stringify(['09:00', '09:30', '10:00', '10:30', '11:00']), await slots());

const rome = (t) => { for (const o of ['+01:00', '+02:00']) { const d = new Date(`${day}T${t}:00${o}`); if (d.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' }) === t) return d.toISOString(); } };
const book = (tok, t, duration = 120) => call('POST', '/bookings', tok, { professionalId: me.id, serviceId: 'home-cleaning', scheduledAt: rome(t), duration, address: 'Via Prova 1' });
const race = await Promise.all([book(a, '10:00'), book(b, '10:30')]);
check('due clienti insieme: passa uno solo', race.filter((r) => r.s === 201).length === 1 && race.some((r) => r.s === 409), race.map((r) => [r.s, r.d.message]));
const won = race.find((r) => r.s === 201).d, w = race[0].s === 201 ? a : b, other = w === a ? b : a;
check('pago subito, soldi bloccati (40 €)', won.payment.status === 'HELD' && won.payment.amount === 40 && won.totalPrice === 40, won);
check('orario occupato sparisce', !(await slots(60)).includes('10:30'), await slots(60));
check('fuori orario rifiutato', (await book(other, '20:00')).s === 409);

const inbox = (await call('GET', '/bookings/professional', p)).d.find((x) => x.id === won.id);
check('indirizzo nascosto prima di accettare', inbox.address === null && inbox.client.phone === null, inbox);
check('il cliente non può accettare da solo', (await call('PATCH', `/bookings/${won.id}/status`, w, { status: 'ACCEPTED' })).s === 400);
check('un estraneo non può toccarla', (await call('PATCH', `/bookings/${won.id}/status`, other, { status: 'CANCELLED' })).s === 403);
check('il professionista accetta', (await call('PATCH', `/bookings/${won.id}/status`, p, { status: 'ACCEPTED' })).d.status === 'ACCEPTED');
check('indirizzo visibile dopo', (await call('GET', '/bookings/professional', p)).d.find((x) => x.id === won.id).address === 'Via Prova 1');
check('non si conclude prima dell’orario', (await call('PATCH', `/bookings/${won.id}/status`, p, { status: 'COMPLETED' })).s === 400);
check('niente sblocco prima della fine', (await call('POST', `/payments/release/${won.id}`, w)).s === 400);
await db.query(`update bookings set scheduled_at = now() - interval '3 hours' where id = $1`, [won.id]);
check('lavoro concluso', (await call('PATCH', `/bookings/${won.id}/status`, p, { status: 'COMPLETED' })).d.status === 'COMPLETED');
check('il professionista non si sblocca i soldi da solo', (await call('POST', `/payments/release/${won.id}`, p)).s === 403);
check('un estraneo non li sblocca', (await call('POST', `/payments/release/${won.id}`, other)).s === 403);
check('il cliente sblocca', (await call('POST', `/payments/release/${won.id}`, w)).d.status === 'RELEASED');
check('recensione', (await call('POST', `/bookings/${won.id}/review`, w, { rating: 5, comment: 'Ottimo' })).s === 201);
check('una sola recensione', (await call('POST', `/bookings/${won.id}/review`, w, { rating: 1 })).s === 409);
const pub = (await call('GET', `/professionals/${me.id}/public`)).d;
check('media sul profilo pubblico', pub.averageRating === 5 && pub.reviewCount === 1 && !('stripeAccountId' in pub), pub);
check('guadagni', (await call('GET', '/payments/earnings', p)).d.totalEarned === 36);

const r2 = (await book(other, '09:00', 60)).d;
await call('PATCH', `/bookings/${r2.id}/status`, p, { status: 'CANCELLED' });
check('rifiutata: rimborso automatico', (await call('GET', `/payments/booking/${r2.id}`, other)).d.status === 'REFUNDED');
check('orario di nuovo libero', (await slots(60)).includes('09:00'));
check('il cliente scrive al professionista', (await call('POST', '/messages', a, { receiverId: P.user.id, content: 'Ciao!' })).s === 201);
check('il professionista risponde', (await call('POST', '/messages', p, { receiverId: A.user.id, content: 'Eccomi' })).s === 201);
check('conversazione in ordine', (await call('GET', `/messages/conversation/${P.user.id}`, a)).d.map((m) => m.text).join() === 'Ciao!,Eccomi');
const Q = (await signup('Quinto', 'PROFESSIONAL')).d;
check('niente messaggi a freddo dai professionisti', (await call('POST', '/messages', Q.accessToken, { receiverId: A.user.id, content: 'spam' })).s === 403);
check('senza accesso niente dati', (await call('GET', '/bookings/client')).s === 401);

await db.query(`delete from messages where sender_id in (select id from users where email like $1)`, [`%${id}@example.com`]);
await db.query(`delete from reviews where professional_id = $1`, [me.id]);
await db.query(`delete from payments where booking_id in (select id from bookings where professional_id = $1)`, [me.id]);
await db.query(`delete from bookings where professional_id = $1`, [me.id]);
await db.query(`delete from users where email like $1`, [`%${id}@example.com`]);
await db.end();
console.log(`\n${ok} ok, ${ko} falliti`); process.exit(ko ? 1 : 0);
