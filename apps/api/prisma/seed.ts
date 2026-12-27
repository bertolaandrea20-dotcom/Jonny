import 'dotenv/config';
import { randomBytes } from 'crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, ServiceCategory as C } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const SERVICES: [string, string, C, string][] = [
  ['home-cleaning', 'Pulizia casa', C.CLEANING, '🧹'],
  ['deep-cleaning', 'Pulizia a fondo', C.CLEANING, '✨'],
  ['ironing', 'Stiro', C.CLEANING, '👕'],
  ['math-tutoring', 'Ripetizioni di matematica', C.TUTORING, '📐'],
  ['english-tutoring', 'Ripetizioni di inglese', C.TUTORING, '📚'],
  ['science-tutoring', 'Ripetizioni di scienze', C.TUTORING, '🔬'],
  ['dog-walking', 'Passeggiata cane', C.PET_SITTING, '🐕'],
  ['pet-sitting', 'Pet sitting a casa', C.PET_SITTING, '🐾'],
  ['babysitting', 'Babysitter', C.BABYSITTING, '👶'],
  ['after-school-care', 'Doposcuola', C.BABYSITTING, '🎒'],
  // Cura della persona: non attiva finché non sono verificate le regole per il domicilio (SUAP)
];

async function main() {
  for (const [id, name, category, icon] of SERVICES) {
    await prisma.service.upsert({ where: { id }, update: { name, category, icon }, create: { id, name, category, icon } });
  }
  console.log(`${SERVICES.length} servizi pronti`);

  if (process.env.SEED_DEMO !== 'true') return;

  // Profili di esempio: solo con SEED_DEMO=true. La password è casuale se non la imposti tu.
  const plain = process.env.SEED_DEMO_PASSWORD || randomBytes(9).toString('base64url');
  const password = await bcrypt.hash(plain, 12);
  const PROS: [string, string, string, number, number, string, [string, number][]][] = [
    ['Marta', 'Esempio', 'Città Studi', 45.4785, 9.2273, 'Pulizie precise e puntuali.', [['home-cleaning', 18], ['deep-cleaning', 22]]],
    ['Luca', 'Esempio', 'Lambrate', 45.4836, 9.2436, 'Studio matematica al Politecnico e spiego con pazienza.', [['math-tutoring', 20], ['science-tutoring', 20]]],
    ['Sara', 'Esempio', 'Porta Venezia', 45.4745, 9.2050, 'Cresciuta con tre cani. Mando sempre una foto.', [['dog-walking', 12], ['pet-sitting', 14]]],
    ['Elena', 'Esempio', 'Isola', 45.4880, 9.1890, 'Babysitter e doposcuola, elementari e medie.', [['babysitting', 12], ['after-school-care', 14]]],
    ['Paolo', 'Esempio', 'Navigli', 45.4510, 9.1760, 'Pulizie e stiro, anche nel weekend.', [['home-cleaning', 20], ['ironing', 16]]],
  ];
  for (const [firstName, lastName, address, latitude, longitude, bio, services] of PROS) {
    const email = `${firstName.toLowerCase()}.esempio@example.com`;
    if (await prisma.user.findUnique({ where: { email } })) continue;
    await prisma.user.create({
      data: {
        email, password, firstName, lastName, role: 'PROFESSIONAL', address, latitude, longitude,
        professionalProfile: {
          create: {
            bio: `[Profilo di esempio] ${bio}`, serviceRadius: 20,
            services: { create: services.map(([serviceId, customRate]) => ({ serviceId, customRate })) },
            availability: { create: [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, startTime: '09:00', endTime: '20:00' })) },
          },
        },
      },
    });
  }
  console.log(`Profili di esempio pronti${process.env.SEED_DEMO_PASSWORD ? '' : ` (password: ${plain})`}`);
}

main().finally(() => prisma.$disconnect());
