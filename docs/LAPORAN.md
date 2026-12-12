# LAPORAN TUGAS BESAR SISTEM TERINTEGRASI
## WisataPass — Sistem Terintegrasi Pemesanan Tiket Wisata

| | |
| :-- | :-- |
| **Mata Kuliah** | Sistem Terintegrasi |
| **Kelompok** | 12 |
| **Anggota** | Alfitra Ulinuha Yusuf – 21120124130087 <br> Hafizh Muhammad Akbar – 21120124130098 <br> Muhammad Kemal Fikri Aldafi – 21120124130084 |
| **Dosen Pengampu** | Ilmam Fauzi Hashbil Alim, S.T., M.Kom. |
| **Repository** | https://github.com/KemalFA/WisataPass |
| **Tanggal** | Desember 2026 |

---

## Daftar Isi
1. Pendahuluan
2. B.1 Desain Arsitektur dan Diagram Sistem
3. B.2 Implementasi Dua Service dan Komunikasi API
4. B.3 Deployment Cloud
5. B.4 Dokumentasi API
6. Pengujian
7. Kesimpulan
8. Lampiran

---

## 1. Pendahuluan

### 1.1 Latar Belakang
Pemesanan tiket wisata sering terkendala kuota pengunjung harian yang terbatas. Tanpa pengelolaan terpusat, terjadi risiko *overbooking* dan data pemesanan yang tidak sinkron dengan ketersediaan tiket. **WisataPass** menyelesaikannya dengan memisahkan tanggung jawab menjadi dua layanan independen: layanan katalog destinasi & kuota, dan layanan pemesanan.

### 1.2 Tujuan
- Membangun sistem terdiri dari **dua service** yang saling berkomunikasi melalui **HTTP REST** (`GET`, `POST`, `PUT`, `DELETE`).
- Men-deploy service ke **platform cloud** (kedua service pada rancangan ini).
- Menggunakan **database terpisah** per service.
- Menyediakan **dokumentasi API** (Swagger/OpenAPI dan Postman).

### 1.3 Ruang Lingkup Service
| Service | Tanggung jawab | Database | Port lokal |
| :-- | :-- | :-- | :-- |
| **A — destination-service** | Data destinasi, kuota harian, hold kuota transaksional | `destination_db` (Neon PostgreSQL) | 3001 |
| **B — booking-service** | Pemesanan tiket, orkestrasi ke Service A, rollback kompensasi | `booking_db` (Neon PostgreSQL) | 3002 |

### 1.4 Teknologi
Node.js 20+, TypeScript, Express.js, Prisma ORM, Zod, Neon PostgreSQL, swagger-ui-express, Vercel (serverless), Postman, Mermaid.

### 1.5 Pembagian Tugas Kelompok
| Track | Branch | Penanggung jawab | Cakupan |
| :-- | :-- | :-- | :-- |
| A | `feat/destination-service` | Muhammad Kemal Fikri Aldafi | Service A |
| B | `feat/booking-service` | Alfitra Ulinuha Yusuf | Service B |
| C | `feat/docs-qa-report` | Hafizh Muhammad Akbar | OpenAPI, Postman, skrip E2E, laporan |

---

## 2. B.1 Desain Arsitektur dan Diagram Sistem

### 2.1 Pola Arsitektur
WisataPass memakai **Microservices dengan Database-per-Service**. Service B hanya mengakses data Service A melalui REST API, tidak pernah langsung ke database-nya, sehingga *loose coupling* terjaga. Referensi `destinationId` dan `holdId` di `booking_db` adalah referensi logis tanpa foreign key fisik.

### 2.2 System Architecture Diagram
```mermaid
flowchart LR
    subgraph Clients["Client / Consumer"]
        U["Postman / Swagger UI / E2E Script"]
    end

    subgraph CloudB["Cloud Service B: booking-service"]
        B_API["Express App + Zod Validation\n(/api/bookings, /health, /docs)"]
        B_HTTP["Destination HTTP Client\n(Timeout 15s + Auto Rollback)"]
        B_PRISMA["Prisma Client Singleton"]
        B_API --> B_HTTP
        B_API --> B_PRISMA
    end

    subgraph CloudA["Cloud Service A: destination-service"]
        A_API["Express App + Zod Validation\n(/api/destinations, /holds, /health, /docs)"]
        A_TX["Prisma $transaction\n(Atomic Quota Lock/Release)"]
        A_PRISMA["Prisma Client Singleton"]
        A_API --> A_TX
        A_TX --> A_PRISMA
    end

    subgraph Neon["Neon PostgreSQL (Database-per-Service)"]
        DB_B[("booking_db\n(Table: bookings)")]
        DB_A[("destination_db\n(Tables: destinations, quota_holds)")]
    end

    U -- "HTTPS REST\n(CRUD Bookings)" --> B_API
    U -. "HTTPS REST\n(CRUD Destinations / Health)" .-> A_API
    B_HTTP -- "HTTPS REST (DESTINATION_SERVICE_URL)\nGET / POST / PUT / DELETE" --> A_API
    B_PRISMA -- "Pooled SSL (DATABASE_URL)" --> DB_B
    A_PRISMA -- "Pooled SSL (DATABASE_URL)" --> DB_A
```

Keputusan utama:
- **Pemisahan entrypoint:** `src/app.ts` (Express app), `src/server.ts` (`app.listen`), `api/index.ts` + `vercel.json` (serverless Vercel).
- **Neon + Prisma:** `DATABASE_URL` (pooled) untuk runtime dan `DIRECT_URL` untuk migrasi.
- **Swagger UI via CDN** agar tampilan tidak rusak di serverless.
- **Konsistensi lintas service:** mutasi kuota dalam `prisma.$transaction`; Service B memakai timeout 15 detik dan *compensating rollback*.

### 2.3 Entity Relationship Diagram
**Service A — `destination_db`**

```mermaid
erDiagram
    DESTINATION ||--o{ QUOTA_HOLD : "has"

    DESTINATION {
        string id PK "UUID"
        string name "Nama destinasi wisata"
        string location "Kota/Provinsi"
        string description "Deskripsi singkat"
        int ticketPrice "Harga tiket satuan (IDR)"
        int dailyQuota "Kuota harian total"
        int availableQuota "Sisa kuota tersedia"
        boolean isActive "Default: true"
        datetime createdAt
        datetime updatedAt
    }

    QUOTA_HOLD {
        string id PK "UUID (holdId)"
        string destinationId FK "Ref destinations.id"
        int quantity "Jumlah kuota dikunci"
        enum status "ACTIVE | RELEASED"
        datetime createdAt
        datetime updatedAt
    }
```

**Service B — `booking_db`**

```mermaid
erDiagram
    BOOKING {
        string id PK "UUID"
        string bookingCode UK "Contoh: WST-XXXXXX"
        string destinationId "Ref logis ke Service A"
        string destinationName "Snapshot nama destinasi"
        string holdId "Ref holdId dari Service A"
        string visitorName "Nama pengunjung"
        string visitorEmail "Email pengunjung"
        string visitDate "Format YYYY-MM-DD"
        int quantity "Jumlah tiket"
        int unitPrice "Snapshot harga satuan"
        int totalPrice "quantity * unitPrice"
        enum status "CONFIRMED | CANCELLED"
        datetime createdAt
        datetime updatedAt
    }
```

### 2.4 Sequence Diagram
**a. Create Booking (`GET` + `POST`, rollback `DELETE`)**

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant B as booking-service
    participant DBB as booking_db
    participant A as destination-service
    participant DBA as destination_db

    C->>B: POST /api/bookings (destinationId, visitorName, visitorEmail, visitDate, quantity)
    B->>B: Validasi payload dengan Zod

    B->>A: GET /api/destinations/:destinationId
    A->>DBA: Query destination by id
    DBA-->>A: Destination record
    A-->>B: 200 OK (name, ticketPrice, availableQuota, isActive)

    alt Destinasi tidak aktif atau availableQuota < quantity
        B-->>C: 409 Conflict (Destinasi nonaktif / kuota tidak mencukupi)
    else Valid dan kuota mencukupi
        B->>A: POST /api/destinations/:destinationId/holds { quantity }
        A->>DBA: $transaction: cek isActive & availableQuota >= quantity, decrement availableQuota, insert quota_holds (ACTIVE)
        DBA-->>A: QuotaHold created (holdId)
        A-->>B: 201 Created { id: holdId, quantity, status: "ACTIVE", remainingQuota }

        B->>DBB: INSERT bookings (bookingCode, holdId, unitPrice, totalPrice, status: CONFIRMED)
        alt Insert ke booking_db berhasil
            DBB-->>B: Booking record
            B-->>C: 201 Created (Booking detail)
        else Insert ke booking_db gagal
            DBB-->>B: DB Error
            B->>A: DELETE /api/destinations/:destinationId/holds/:holdId (Auto Rollback)
            A->>DBA: $transaction: set status RELEASED, increment availableQuota
            DBA-->>A: Hold released
            A-->>B: 200 OK
            B-->>C: 500 Internal Server Error (Booking gagal, kuota telah dikembalikan)
        end
    end
```

**b. Update Booking (`PUT`)**

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant B as booking-service
    participant DBB as booking_db
    participant A as destination-service
    participant DBA as destination_db

    C->>B: PUT /api/bookings/:id (visitorName?, visitorEmail?, visitDate?, quantity?)
    B->>B: Validasi payload dengan Zod
    B->>DBB: Find booking by id
    DBB-->>B: Existing booking (status, destinationId, holdId, oldQuantity, unitPrice)

    alt Booking tidak ditemukan atau status CANCELLED
        B-->>C: 404 Not Found / 409 Conflict
    else quantity berubah (newQuantity != oldQuantity)
        B->>A: PUT /api/destinations/:destinationId/holds/:holdId { quantity: newQuantity }
        A->>DBA: $transaction: hitung delta = newQuantity - oldQuantity, cek availableQuota >= delta, update availableQuota & hold.quantity
        alt Kuota tidak cukup
            DBA-->>A: Rollback TX
            A-->>B: 409 Conflict
            B-->>C: 409 Conflict (Kuota tidak mencukupi untuk penambahan tiket)
        else Berhasil update hold
            DBA-->>A: Updated hold & remainingQuota
            A-->>B: 200 OK
            B->>DBB: UPDATE bookings (quantity, totalPrice = newQuantity * unitPrice, metadata lain)
            DBB-->>B: Updated booking
            B-->>C: 200 OK (Updated booking)
        end
    else quantity tidak berubah
        B->>DBB: UPDATE bookings (visitorName/visitorEmail/visitDate)
        DBB-->>B: Updated booking
        B-->>C: 200 OK (Updated booking)
    end
```

**c. Cancel Booking (`DELETE`)**

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant B as booking-service
    participant DBB as booking_db
    participant A as destination-service
    participant DBA as destination_db

    C->>B: DELETE /api/bookings/:id
    B->>DBB: Find booking by id
    DBB-->>B: Existing booking (destinationId, holdId, status)

    alt Booking tidak ditemukan
        B-->>C: 404 Not Found
    else Booking sudah CANCELLED
        B-->>C: 409 Conflict (Booking sudah dibatalkan sebelumnya)
    else Status CONFIRMED
        B->>A: DELETE /api/destinations/:destinationId/holds/:holdId
        A->>DBA: $transaction: cek status ACTIVE, set status RELEASED, increment availableQuota
        DBA-->>A: Hold released & quota restored
        A-->>B: 200 OK
        B->>DBB: UPDATE bookings SET status = CANCELLED (soft-cancel agar riwayat tetap terjaga)
        DBB-->>B: Cancelled booking
        B-->>C: 200 OK (Booking dibatalkan dan kuota dikembalikan)
    end
```

### 2.5 Ringkasan Penggunaan Method HTTP Antar-Service
| Operasi di Service B | Method ke Service A | Endpoint Service A | Tujuan |
| :-- | :-- | :-- | :-- |
| Create booking | `GET` | `/api/destinations/:id` | Validasi destinasi, harga, kuota |
| Create booking | `POST` | `/api/destinations/:id/holds` | Kunci kuota |
| Update quantity | `PUT` | `/api/destinations/:id/holds/:holdId` | Ubah jumlah kuota terkunci |
| Cancel booking / rollback | `DELETE` | `/api/destinations/:id/holds/:holdId` | Lepas kuota |

---

## 3. B.2 Implementasi Dua Service dan Komunikasi API

### 3.1 Struktur Repository
```text
wisatapass/
├── destination-service/   # Service A
├── booking-service/       # Service B
├── docs/                  # OpenAPI, Postman, laporan
└── scripts/               # Skrip E2E
```

### 3.2 Service A — destination-service
- CRUD destinasi (`/api/destinations`) dan seed 5 destinasi (Candi Borobudur, Candi Prambanan, Kawah Ijen, Gunung Bromo, Taman Nasional Komodo).
- Endpoint hold kuota (`POST`/`PUT`/`DELETE` `/api/destinations/:id/holds`) memakai `prisma.$transaction` dengan operasi *compare-and-set* (`updateMany` dengan syarat `availableQuota >= quantity`) sehingga dua request paralel tidak dapat menyebabkan overbooking.
- Validasi Zod, error handler terpusat, `GET /health` (`SELECT 1`), `GET /docs`.

### 3.3 Service B — booking-service
- CRUD `/api/bookings` dengan validasi Zod, kode booking unik `WST-XXXXXX`, `totalPrice = quantity × unitPrice` (snapshot harga).
- `destination.client.ts`: klien HTTP 4 method dengan `AbortController` timeout 15 detik.
- **Compensating rollback:** bila penyimpanan booking gagal setelah hold berhasil, Service B memanggil `DELETE hold`.
- **Soft-cancel:** `DELETE /api/bookings/:id` mengubah status menjadi `CANCELLED` agar riwayat terjaga.

### 3.4 Pemetaan Error Terpusat
| Sumber | HTTP | Kode | Keterangan |
| :-- | :-- | :-- | :-- |
| ZodError | 400 | `VALIDATION_ERROR` | Payload/query/path tidak valid |
| Resource tidak ada / Prisma P2025 | 404 | `NOT_FOUND` | Destinasi, hold, atau booking tidak ditemukan |
| Prisma P2002 | 409 | `CONFLICT` | Constraint unik |
| Aturan bisnis | 409 | `QUOTA_EXCEEDED` / `INVALID_STATE` | Kuota kurang, destinasi nonaktif, hold sudah RELEASED, booking sudah CANCELLED |
| Downstream error | 502 | `BAD_GATEWAY` | Service A tak terjangkau / 5xx |
| Downstream timeout | 504 | `GATEWAY_TIMEOUT` | Melebihi 15 detik |
| Tak terduga | 500 | `INTERNAL_SERVER_ERROR` | Tanpa stack trace di production |

Format respons seragam:
```json
{ "success": true, "message": "...", "data": {} }
```
```json
{ "success": false, "error": { "code": "QUOTA_EXCEEDED", "message": "...", "details": [] } }
```

### 3.5 Alur Git
Seluruh pekerjaan memakai alur `feat/*` → `staging` → `main` dengan Conventional Commits dan *selective staging* (tanpa `git add .`).

```mermaid
gitGraph
    commit id: "chore(repo): init gitignore & readme"
    branch staging
    checkout staging

    branch feat/destination-service
    checkout feat/destination-service
    commit id: "chore(destination): scaffold ts & prisma"
    commit id: "feat(destination): schema & seed 5 destinasi"
    commit id: "feat(destination): CRUD & transactional holds"
    commit id: "feat(destination): swagger, health & vercel"

    checkout staging
    branch feat/booking-service
    checkout feat/booking-service
    commit id: "chore(booking): scaffold ts & prisma"
    commit id: "feat(booking): prisma schema bookings"
    commit id: "feat(booking): destination HTTP client 4 method"
    commit id: "feat(booking): booking CRUD & auto rollback"
    commit id: "feat(booking): swagger, health & vercel"

    checkout staging
    branch feat/docs-qa-report
    checkout feat/docs-qa-report
    commit id: "docs(api): openapi 3.0 specs A & B"
    commit id: "test(qa): postman collection & e2e script"
    commit id: "docs(report): draft LAPORAN.md B1-B4"

    checkout staging
    merge feat/destination-service id: "PR: merge Track A"
    merge feat/booking-service id: "PR: merge Track B"
    merge feat/docs-qa-report id: "PR: merge Track C"
    commit id: "test(integration): verify cloud-to-cloud E2E"

    checkout main
    merge staging id: "release: promote staging to main"
```

---

## 4. B.3 Deployment Cloud

### 4.1 Platform dan URL Publik
| Service | Platform | URL Publik | Status |
| :-- | :-- | :-- | :-- |
| destination-service | Vercel | https://wisata-pass-destination-service.vercel.app | Aktif |
| booking-service | Vercel | https://wisata-pass-booking.vercel.app | Aktif |

### 4.2 Environment Variable
| Service | Variabel |
| :-- | :-- |
| destination-service | `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL` |
| booking-service | `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, `DESTINATION_SERVICE_URL`, `HTTP_CLIENT_TIMEOUT_MS=15000` |

### 4.3 Langkah Deployment
1. Provisioning dua database Neon (`destination_db`, `booking_db`).
2. Deploy Service A (root directory `destination-service`), jalankan migrasi dan seed, verifikasi `/health` dan `/docs`.
3. Deploy Service B (root directory `booking-service`) dengan `DESTINATION_SERVICE_URL` mengarah ke Service A, jalankan migrasi, verifikasi `/health` dan `/docs`.
4. Jalankan E2E cloud-to-cloud (`scripts/e2e-cloud-test.ts`) dan Postman.

### 4.4 Bukti Deployment

| No | Bukti | Berkas |
| :-- | :-- | :-- |
| 1 | `GET /health` destination-service (cloud) | `docs/assets/health-destination.png` |
| 2 | `GET /health` booking-service (cloud) | `docs/assets/health-booking.png` |

![Health destination-service](assets/health-destination.png)

![Health booking-service](assets/health-booking.png)
## 5. B.4 Dokumentasi API

### 5.1 Swagger UI / OpenAPI
| Service | Swagger UI | Berkas OpenAPI |
| :-- | :-- | :-- |
| destination-service | https://wisata-pass-destination-service.vercel.app/docs | `docs/openapi-destination.yaml` |
| booking-service | https://wisata-pass-booking.vercel.app/docs | `docs/openapi-booking.yaml` |

**Swagger UI destination-service (cloud)**

![Swagger destination-service](assets/swagger-destination-cloud.png)

**Swagger UI booking-service (cloud)**

![Swagger booking-service](assets/swagger-booking-cloud.png)

### 5.2 Ringkasan Endpoint
**Service A**
| Method | Endpoint | Deskripsi | Status |
| :-- | :-- | :-- | :-- |
| GET | `/health` | Status service + DB | 200, 503 |
| GET | `/api/destinations` | Daftar (filter `isActive`, `search`) | 200 |
| GET | `/api/destinations/:id` | Detail | 200, 400, 404 |
| POST | `/api/destinations` | Tambah | 201, 400 |
| PUT | `/api/destinations/:id` | Ubah | 200, 400, 404, 409 |
| DELETE | `/api/destinations/:id` | Hapus (409 jika ada hold ACTIVE) | 200, 404, 409 |
| POST | `/api/destinations/:id/holds` | **[Inter-service]** Kunci kuota | 201, 400, 404, 409 |
| PUT | `/api/destinations/:id/holds/:holdId` | **[Inter-service]** Ubah hold | 200, 400, 404, 409 |
| DELETE | `/api/destinations/:id/holds/:holdId` | **[Inter-service]** Lepas hold | 200, 404, 409 |

**Service B**
| Method | Endpoint | Panggilan ke A | Status |
| :-- | :-- | :-- | :-- |
| GET | `/health` | — | 200, 503 |
| GET | `/api/bookings` | — | 200 |
| GET | `/api/bookings/:id` | — | 200, 400, 404 |
| POST | `/api/bookings` | GET + POST (+ DELETE rollback) | 201, 400, 404, 409, 502, 504 |
| PUT | `/api/bookings/:id` | PUT (bila quantity berubah) | 200, 400, 404, 409, 502, 504 |
| DELETE | `/api/bookings/:id` | DELETE | 200, 404, 409, 502, 504 |

### 5.3 Postman
Berkas: `docs/postman_collection.json` dan `docs/postman_environment.json`.
1. Import kedua berkas ke Postman, pilih environment **WisataPass - Local & Cloud**.
2. Atur `DESTINATION_BASE_URL` dan `BOOKING_BASE_URL` (lokal atau URL cloud).
3. Jalankan seluruh collection dengan *Collection Runner*. Variabel `destinationId`, `bookingId`, dan seterusnya terisi otomatis oleh test script.

**Hasil Collection Runner (lokal)**

![Postman Collection Runner lokal](assets/postman-runner.png)

**Hasil Collection Runner (cloud)**

![Postman Collection Runner cloud](assets/postman-cloud.png)

## 6. Pengujian

### 6.1 Skrip E2E Otomatis
```bash
cd scripts && npm install
DESTINATION_URL=https://<url-a> BOOKING_URL=https://<url-b> npm run e2e
```
Skenario yang diverifikasi:
1. Health check kedua service.
2. `GET /api/destinations` berisi minimal 5 destinasi seed.
3. `POST /api/bookings` → kuota di Service A berkurang.
4. `PUT /api/bookings/:id` (tambah dan kurangi) → `totalPrice` dan `availableQuota` sinkron.
5. Negative test: kuota tidak cukup → `409 QUOTA_EXCEEDED`; payload invalid → `400`; booking tidak ada → `404`.
6. `DELETE /api/bookings/:id` → status `CANCELLED`, kuota pulih, cancel kedua kali → `409`.

### 6.2 Hasil Pengujian

### 6.2 Hasil Pengujian

| Lingkungan | Pengujian | Tanggal | Lulus | Gagal | Bukti |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Lokal | Skrip E2E | 12 Desember 2026 | 32 | 0 | `assets/e2e-local.png` |
| Lokal | Postman Collection Runner | 12 Desember 2026 | 64 | 0 | `assets/postman-runner.png` |
| Cloud-to-cloud | Skrip E2E | 12 Desember 2026 | 32 | 0 | `assets/e2e-cloud.png` |
| Cloud-to-cloud | Postman Collection Runner | 12 Desember 2026 | 64 | 0 | `assets/postman-cloud.png` |

**Bukti pengujian lokal**

![Hasil skrip E2E lokal](assets/e2e-local.png)

![Hasil Postman Collection Runner lokal](assets/postman-runner.png)

**Bukti pengujian cloud-to-cloud**

![Hasil skrip E2E cloud](assets/e2e-cloud.png)

![Hasil Postman Collection Runner cloud](assets/postman-cloud.png)

## 7. Kesimpulan
WisataPass berhasil memenuhi ketentuan tugas: dua service independen dengan database terpisah, komunikasi HTTP REST memakai keempat method, deployment cloud, serta dokumentasi API lengkap (Swagger/OpenAPI dan Postman). Transaksi atomik pada kuota dan compensating rollback menjaga konsistensi data lintas service.

**Pengembangan lanjutan:** autentikasi (JWT), pembayaran, kedaluwarsa hold otomatis, *idempotency key*, dan *saga* berbasis pesan (message broker).

---

## 8. Lampiran
- Repository: https://github.com/KemalFA/WisataPass
- Kontrak OpenAPI: `docs/openapi-destination.yaml`, `docs/openapi-booking.yaml`
- Postman: `docs/postman_collection.json`, `docs/postman_environment.json`
- Skrip E2E: `scripts/e2e-cloud-test.ts`
