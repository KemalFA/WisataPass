export const SWAGGER_UI_VERSION = '5.17.14';

/** Aset Swagger UI diambil dari CDN publik agar aman di lingkungan serverless. */
export const SWAGGER_UI_CDN_BASE = `https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/${SWAGGER_UI_VERSION}`;

const bookingExample = {
  id: '9f8e7d6c-5b4a-4321-8765-abcdef123456',
  bookingCode: 'WST-7K4M9Q',
  destinationId: 'b6d9f7b2-9c88-4c4e-9c71-2a0e1d5f4111',
  destinationName: 'Candi Borobudur',
  holdId: 'e1a2b3c4-1111-4222-8333-444455556666',
  visitorName: 'Raka Pratama',
  visitorEmail: 'raka.pratama@example.com',
  visitDate: '2026-12-20',
  quantity: 3,
  unitPrice: 120000,
  totalPrice: 360000,
  status: 'CONFIRMED',
  createdAt: '2026-12-01T10:10:01.000Z',
  updatedAt: '2026-12-01T10:10:01.000Z'
};

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'WisataPass Booking Service API',
    version: '1.0.0',
    description:
      'Service B WisataPass: orkestrasi pemesanan tiket wisata dengan komunikasi ' +
      'HTTP REST 4-method (GET/POST/PUT/DELETE) ke destination-service, timeout 15 detik, ' +
      'serta automatic compensating rollback.'
  },
  servers: [
    {
      url: '/',
      description: 'Host aktif (lokal, Render/Railway, atau Vercel)'
    }
  ],
  tags: [
    { name: 'Health', description: 'Status service dan koneksi database' },
    { name: 'Bookings', description: 'CRUD pemesanan tiket wisata' },
    { name: 'Documentation', description: 'Dokumentasi OpenAPI' }
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek kesehatan service dan database',
        description:
          'Menjalankan SELECT 1 melalui prisma.$queryRaw untuk memastikan database Neon booking_db dapat diakses.',
        operationId: 'getHealth',
        responses: {
          '200': {
            description: 'Service dan database sehat',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Service sehat' },
                    data: {
                      type: 'object',
                      properties: {
                        service: { type: 'string', example: 'booking-service' },
                        status: { type: 'string', example: 'ok' },
                        database: { type: 'string', example: 'connected' },
                        timestamp: { type: 'string', format: 'date-time' }
                      }
                    }
                  }
                }
              }
            }
          },
          '503': { description: 'Database tidak tersedia' }
        }
      }
    },
    '/docs/openapi.json': {
      get: {
        tags: ['Documentation'],
        summary: 'Ambil spesifikasi OpenAPI 3.0 dalam format JSON',
        operationId: 'getOpenApiSpec',
        responses: {
          '200': { description: 'Spesifikasi OpenAPI JSON' }
        }
      }
    },
    '/api/bookings': {
      get: {
        tags: ['Bookings'],
        summary: 'Daftar seluruh booking',
        operationId: 'listBookings',
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['CONFIRMED', 'CANCELLED'] }
          },
          {
            name: 'destinationId',
            in: 'query',
            required: false,
            schema: { type: 'string', format: 'uuid' }
          }
        ],
        responses: {
          '200': {
            description: 'Daftar booking berhasil diambil',
            content: {
              'application/json': {
                example: {
                  success: true,
                  message: 'Daftar booking berhasil diambil',
                  data: [bookingExample]
                }
              }
            }
          },
          '400': { description: 'Query parameter tidak valid' }
        }
      },
      post: {
        tags: ['Bookings'],
        summary: 'Buat pemesanan tiket baru',
        description:
          'Memvalidasi destinasi (GET), mengunci kuota (POST hold), lalu menyimpan booking ke booking_db dengan auto-rollback (DELETE hold) jika penyimpanan gagal.',
        operationId: 'createBooking',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: [
                  'destinationId',
                  'visitorName',
                  'visitorEmail',
                  'visitDate',
                  'quantity'
                ],
                properties: {
                  destinationId: { type: 'string', format: 'uuid' },
                  visitorName: { type: 'string', minLength: 2, maxLength: 120 },
                  visitorEmail: { type: 'string', format: 'email' },
                  visitDate: {
                    type: 'string',
                    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
                    example: '2026-12-20'
                  },
                  quantity: { type: 'integer', minimum: 1, maximum: 50, example: 3 }
                }
              },
              example: {
                destinationId: 'b6d9f7b2-9c88-4c4e-9c71-2a0e1d5f4111',
                visitorName: 'Raka Pratama',
                visitorEmail: 'raka.pratama@example.com',
                visitDate: '2026-12-20',
                quantity: 3
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Pemesanan tiket berhasil dikonfirmasi',
            content: {
              'application/json': {
                example: {
                  success: true,
                  message: 'Pemesanan tiket berhasil dikonfirmasi',
                  data: bookingExample
                }
              }
            }
          },
          '400': { description: 'Validasi payload gagal' },
          '404': { description: 'Destinasi tidak ditemukan' },
          '409': { description: 'Destinasi nonaktif atau kuota tidak mencukupi' },
          '502': { description: 'destination-service gagal dihubungi' },
          '504': { description: 'Timeout menghubungi destination-service (>15s)' }
        }
      }
    },
    '/api/bookings/{id}': {
      get: {
        tags: ['Bookings'],
        summary: 'Detail satu booking berdasarkan UUID',
        operationId: 'getBookingById',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' }
          }
        ],
        responses: {
          '200': {
            description: 'Detail booking berhasil diambil',
            content: {
              'application/json': {
                example: {
                  success: true,
                  message: 'Detail booking berhasil diambil',
                  data: bookingExample
                }
              }
            }
          },
          '400': { description: 'ID booking tidak valid' },
          '404': { description: 'Booking tidak ditemukan' }
        }
      },
      put: {
        tags: ['Bookings'],
        summary: 'Perbarui data pengunjung, tanggal, dan/atau jumlah tiket',
        operationId: 'updateBooking',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' }
          }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  visitorName: { type: 'string', minLength: 2, maxLength: 120 },
                  visitorEmail: { type: 'string', format: 'email' },
                  visitDate: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
                  quantity: { type: 'integer', minimum: 1, maximum: 50 }
                }
              },
              example: {
                visitorName: 'Raka Pratama Putra',
                visitDate: '2026-12-22',
                quantity: 5
              }
            }
          }
        },
        responses: {
          '200': { description: 'Pemesanan tiket berhasil diperbarui' },
          '400': { description: 'Validasi payload gagal' },
          '404': { description: 'Booking atau hold tidak ditemukan' },
          '409': { description: 'Booking sudah dibatalkan atau kuota tidak mencukupi' },
          '502': { description: 'destination-service gagal dihubungi' },
          '504': { description: 'Timeout menghubungi destination-service (>15s)' }
        }
      },
      delete: {
        tags: ['Bookings'],
        summary: 'Batalkan booking (soft-cancel) dan kembalikan kuota',
        operationId: 'cancelBooking',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' }
          }
        ],
        responses: {
          '200': {
            description: 'Booking dibatalkan dan kuota dikembalikan',
            content: {
              'application/json': {
                example: {
                  success: true,
                  message: 'Pemesanan dibatalkan dan kuota wisata dikembalikan',
                  data: {
                    id: bookingExample.id,
                    bookingCode: bookingExample.bookingCode,
                    status: 'CANCELLED',
                    releasedHoldId: bookingExample.holdId,
                    updatedAt: '2026-12-01T10:20:01.000Z'
                  }
                }
              }
            }
          },
          '400': { description: 'ID booking tidak valid' },
          '404': { description: 'Booking tidak ditemukan' },
          '409': { description: 'Booking sudah dibatalkan sebelumnya' },
          '502': { description: 'destination-service gagal dihubungi' },
          '504': { description: 'Timeout menghubungi destination-service (>15s)' }
        }
      }
    }
  }
};

export default swaggerSpec;
