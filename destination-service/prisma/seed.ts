import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface DestinationSeed {
  name: string;
  location: string;
  description: string;
  ticketPrice: number;
  dailyQuota: number;
}

const destinations: DestinationSeed[] = [
  {
    name: 'Candi Borobudur',
    location: 'Magelang, Jawa Tengah',
    description:
      'Kompleks candi Buddha terbesar di dunia yang menjadi warisan budaya UNESCO dengan panorama matahari terbit yang memukau.',
    ticketPrice: 120000,
    dailyQuota: 100
  },
  {
    name: 'Candi Prambanan',
    location: 'Sleman, DI Yogyakarta',
    description:
      'Candi Hindu terbesar di Indonesia yang dipersembahkan untuk Trimurti, dengan arsitektur megah dan pertunjukan Ramayana.',
    ticketPrice: 100000,
    dailyQuota: 120
  },
  {
    name: 'Kawah Ijen',
    location: 'Banyuwangi, Jawa Timur',
    description:
      'Kawah vulkanik dengan fenomena api biru dan danau asam berwarna toska yang menjadi destinasi pendakian ikonik.',
    ticketPrice: 75000,
    dailyQuota: 80
  },
  {
    name: 'Gunung Bromo',
    location: 'Probolinggo, Jawa Timur',
    description:
      'Gunung berapi aktif di kawasan Taman Nasional Bromo Tengger Semeru dengan lautan pasir dan sunrise yang legendaris.',
    ticketPrice: 110000,
    dailyQuota: 150
  },
  {
    name: 'Taman Nasional Komodo',
    location: 'Labuan Bajo, Nusa Tenggara Timur',
    description:
      'Habitat asli komodo serta keindahan laut Labuan Bajo yang merupakan situs warisan dunia dan taman nasional Indonesia.',
    ticketPrice: 250000,
    dailyQuota: 60
  }
];

const main = async (): Promise<void> => {
  let created = 0;
  let skipped = 0;

  for (const destination of destinations) {
    const existing = await prisma.destination.findFirst({
      where: { name: destination.name },
      select: { id: true }
    });

    if (existing) {
      skipped += 1;
      console.log(`- Lewati (sudah ada): ${destination.name}`);
      continue;
    }

    await prisma.destination.create({
      data: {
        ...destination,
        availableQuota: destination.dailyQuota,
        isActive: true
      }
    });

    created += 1;
    console.log(`- Dibuat: ${destination.name} (kuota ${destination.dailyQuota})`);
  }

  console.log(`Seed selesai: ${created} dibuat, ${skipped} dilewati.`);
};

main()
  .catch((error) => {
    console.error('Seed gagal:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
