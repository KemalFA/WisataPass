/**
 * WisataPass - E2E test lintas service (lokal maupun cloud).
 *
 * Pemakaian:
 *   DESTINATION_URL=https://<destination>.vercel.app \
 *   BOOKING_URL=https://<booking>.vercel.app \
 *   npx tsx e2e-cloud-test.ts
 *
 * Membutuhkan Node.js 20+ (fetch native). Exit code 1 jika ada tes gagal.
 */

const DESTINATION_URL = (process.env.DESTINATION_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
const BOOKING_URL = (process.env.BOOKING_URL ?? 'http://localhost:3002').replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 30000; // cold start serverless bisa lambat

interface Envelope<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: { code: string; message: string; details?: unknown[] };
}

interface HttpResult<T = any> {
  status: number;
  body: Envelope<T>;
}

let passed = 0;
let failed = 0;
const failures: string[] = [];

const call = async <T = any>(method: string, url: string, body?: unknown): Promise<HttpResult<T>> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });
    const text = await res.text();
    let parsed: Envelope<T>;
    try {
      parsed = JSON.parse(text) as Envelope<T>;
    } catch {
      parsed = { success: false, error: { code: 'NON_JSON', message: text.slice(0, 200) } };
    }
    return { status: res.status, body: parsed };
  } finally {
    clearTimeout(timer);
  }
};

const check = (label: string, condition: boolean, detail = ''): void => {
  if (condition) {
    passed += 1;
    console.log(`  \u2705 ${label}`);
  } else {
    failed += 1;
    failures.push(`${label}${detail ? ` -> ${detail}` : ''}`);
    console.log(`  \u274C ${label}${detail ? ` (${detail})` : ''}`);
  }
};

const section = (title: string): void => console.log(`\n=== ${title} ===`);

const getDestination = async (id: string) => {
  const r = await call(`GET`, `${DESTINATION_URL}/api/destinations/${id}`);
  return r.body.data as { id: string; name: string; ticketPrice: number; availableQuota: number; dailyQuota: number };
};

const main = async (): Promise<void> => {
  console.log('WisataPass E2E Test');
  console.log(`  Destination service : ${DESTINATION_URL}`);
  console.log(`  Booking service     : ${BOOKING_URL}`);

  let bookingId: string | undefined;
  let tempDestinationId: string | undefined;

  try {
    // 1. Health
    section('1. Health check');
    const hA = await call('GET', `${DESTINATION_URL}/health`);
    check('destination-service /health 200', hA.status === 200, `status ${hA.status}`);
    check('destination-service database connected', hA.body.data?.database === 'connected');
    const hB = await call('GET', `${BOOKING_URL}/health`);
    check('booking-service /health 200', hB.status === 200, `status ${hB.status}`);
    check('booking-service database connected', hB.body.data?.database === 'connected');

    // 2. Seed
    section('2. GET /api/destinations (seed)');
    const list = await call<any[]>('GET', `${DESTINATION_URL}/api/destinations?isActive=true`);
    check('list 200', list.status === 200);
    const destinations = list.body.data ?? [];
    check('minimal 5 destinasi hasil seed', destinations.length >= 5, `ditemukan ${destinations.length}`);
    const target = destinations.find((d: any) => d.availableQuota >= 10);
    if (!target) throw new Error('Tidak ada destinasi aktif dengan kuota >= 10');
    const before = target.availableQuota as number;
    const unitPrice = target.ticketPrice as number;
    console.log(`  -> Target: ${target.name} (kuota awal ${before}, harga ${unitPrice})`);

    // 3. Create booking
    section('3. POST /api/bookings (GET + POST hold)');
    const create = await call('POST', `${BOOKING_URL}/api/bookings`, {
      destinationId: target.id,
      visitorName: 'E2E Tester',
      visitorEmail: 'e2e.tester@example.com',
      visitDate: '2026-12-20',
      quantity: 3
    });
    check('create booking 201', create.status === 201, `status ${create.status} ${create.body.error?.message ?? ''}`);
    const booking = create.body.data;
    bookingId = booking?.id;
    check('bookingCode format WST-XXXXXX', /^WST-[A-Z0-9]{6}$/.test(booking?.bookingCode ?? ''), booking?.bookingCode);
    check('status CONFIRMED', booking?.status === 'CONFIRMED');
    check('totalPrice = 3 x unitPrice', booking?.totalPrice === 3 * unitPrice);
    check('holdId tersimpan', typeof booking?.holdId === 'string');
    check('kuota Service A berkurang 3', (await getDestination(target.id)).availableQuota === before - 3);

    if (!bookingId) throw new Error('Booking gagal dibuat, tes lanjutan dihentikan');

    // 4. Get detail
    section('4. GET /api/bookings/:id');
    const detail = await call('GET', `${BOOKING_URL}/api/bookings/${bookingId}`);
    check('detail 200', detail.status === 200);
    check('id sesuai', detail.body.data?.id === bookingId);

    // 5. Update quantity (naik)
    section('5. PUT /api/bookings/:id (PUT hold: tambah 3 -> 5)');
    const up = await call('PUT', `${BOOKING_URL}/api/bookings/${bookingId}`, { quantity: 5, visitDate: '2026-12-22' });
    check('update naik 200', up.status === 200, `status ${up.status} ${up.body.error?.message ?? ''}`);
    check('quantity 5', up.body.data?.quantity === 5);
    check('totalPrice sinkron (5 x unitPrice)', up.body.data?.totalPrice === 5 * unitPrice);
    check('kuota Service A = awal - 5', (await getDestination(target.id)).availableQuota === before - 5);

    // 6. Update quantity (turun)
    section('6. PUT /api/bookings/:id (PUT hold: kurangi 5 -> 2)');
    const down = await call('PUT', `${BOOKING_URL}/api/bookings/${bookingId}`, { quantity: 2 });
    check('update turun 200', down.status === 200);
    check('totalPrice sinkron (2 x unitPrice)', down.body.data?.totalPrice === 2 * unitPrice);
    check('kuota Service A = awal - 2', (await getDestination(target.id)).availableQuota === before - 2);

    // 7. Negative: melebihi kuota
    section('7. Negative test: melebihi sisa kuota');
    const created = await call('POST', `${DESTINATION_URL}/api/destinations`, {
      name: `E2E Kuota Kecil ${Date.now()}`,
      location: 'Semarang, Jawa Tengah',
      description: 'Destinasi sementara untuk uji E2E kuota tidak mencukupi.',
      ticketPrice: 10000,
      dailyQuota: 2
    });
    tempDestinationId = created.body.data?.id;
    check('destinasi uji (kuota 2) dibuat', created.status === 201 && !!tempDestinationId);
    const over = await call('POST', `${BOOKING_URL}/api/bookings`, {
      destinationId: tempDestinationId,
      visitorName: 'E2E Tester',
      visitorEmail: 'e2e.tester@example.com',
      visitDate: '2026-12-20',
      quantity: 3
    });
    check('booking melebihi kuota -> 409', over.status === 409, `status ${over.status}`);
    check('error.code QUOTA_EXCEEDED', over.body.error?.code === 'QUOTA_EXCEEDED', over.body.error?.code);
    if (tempDestinationId) {
      check('kuota destinasi uji tetap 2', (await getDestination(tempDestinationId)).availableQuota === 2);
    }

    const invalid = await call('POST', `${BOOKING_URL}/api/bookings`, { destinationId: 'abc', quantity: 0 });
    check('payload invalid -> 400 VALIDATION_ERROR', invalid.status === 400 && invalid.body.error?.code === 'VALIDATION_ERROR');

    const missing = await call('GET', `${BOOKING_URL}/api/bookings/00000000-0000-4000-8000-000000000000`);
    check('booking tidak ada -> 404', missing.status === 404);

    // 8. Cancel
    section('8. DELETE /api/bookings/:id (DELETE hold + soft-cancel)');
    const del = await call('DELETE', `${BOOKING_URL}/api/bookings/${bookingId}`);
    check('cancel 200', del.status === 200, `status ${del.status}`);
    check('status CANCELLED', del.body.data?.status === 'CANCELLED');
    check('kuota Service A pulih utuh', (await getDestination(target.id)).availableQuota === before);
    const afterCancel = await call('GET', `${BOOKING_URL}/api/bookings/${bookingId}`);
    check('riwayat tetap ada (soft-cancel)', afterCancel.status === 200 && afterCancel.body.data?.status === 'CANCELLED');
    const again = await call('DELETE', `${BOOKING_URL}/api/bookings/${bookingId}`);
    check('cancel kedua kali -> 409', again.status === 409, `status ${again.status}`);
    bookingId = undefined;
  } catch (error) {
    failed += 1;
    failures.push(`Exception: ${(error as Error).message}`);
    console.error(`\n\u274C Exception: ${(error as Error).message}`);
  } finally {
    section('Cleanup');
    if (bookingId) {
      await call('DELETE', `${BOOKING_URL}/api/bookings/${bookingId}`).catch(() => undefined);
      console.log('  booking sisa dibatalkan');
    }
    if (tempDestinationId) {
      const r = await call('DELETE', `${DESTINATION_URL}/api/destinations/${tempDestinationId}`).catch(() => undefined);
      console.log(`  destinasi uji dihapus (status ${r?.status ?? 'n/a'})`);
    }
  }

  console.log('\n==============================');
  console.log(`Hasil: ${passed} lulus, ${failed} gagal`);
  if (failed > 0) {
    failures.forEach((f) => console.log(` - ${f}`));
    process.exit(1);
  }
  console.log('Semua tes E2E lulus \u2705');
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
