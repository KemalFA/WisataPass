export const SWAGGER_UI_VERSION = '5.17.14';

/** Aset Swagger UI diambil dari CDN publik agar aman di lingkungan serverless. */
export const SWAGGER_UI_CDN_BASE = `https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/${SWAGGER_UI_VERSION}`;

const destinationExample = {
  id: 'b6d9f7b2-9c88-4c4e-9c71-2a0e1d5f4111',
  name: 'Candi Borobudur',
  location: 'Magelang, Jawa Tengah',
  description:
    'Kompleks candi Buddha terbesar di dunia dengan zona naik struktur candi.',
  ticketPrice: 120000,
  dailyQuota: 100,
  availableQuota: 97,
  isActive: true,
  createdAt: '2026-12-01T10:05:00.000Z',
  updatedAt: '2026-12-01T10:05:00.000Z'
};

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'WisataPass Destination Service API',
    version: '1.0.0',
    description:
      'Service A WisataPass: katalog destinasi wisata serta pengelolaan kuota ' +
      'transaksional (quota hold). Seluruh response menggunakan envelope ' +
      '`success`, `message`, dan `data` dengan penamaan camelCase.'
  },
  servers: [
    {
      url: '/',
      description: 'Host aktif (lokal, Render/Railway, atau Vercel)'
    }
  ],
  tags: [
    { name: 'Health', description: 'Status service dan koneksi database' },
    { name: 'Destinations', description: 'CRUD destinasi wisata' },
    { name: 'Holds', description: 'Penguncian kuota transaksional (inter-service)' },
    { name: 'Documentation', description: 'Dokumentasi OpenAPI' }
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek kesehatan service dan database',
        description: 'Menjalankan SELECT 1 melalui prisma.$queryRaw untuk memastikan database Neon dapat diakses.',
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
                        service: { type: 'string', example: 'destination-service' },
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
          '503': { $ref: '#/components/responses/ServiceUnavailable' }
        }
      }
    },
    '/docs': {
      get: {
        tags: ['Documentation'],
        summary: 'Swagger UI interaktif',
        description: 'Menampilkan Swagger UI dengan aset CSS/JS dari CDN publik.',
        operationId: 'getDocs',
        responses: {
          '200': {
            description: 'HTML Swagger UI',
            content: {
              'text/html': {
                schema: { type: 'string' }
              }
            }
          }
        }
      }
    },
    '/api/destinations': {
      get: {
        tags: ['Destinations'],
        summary: 'Daftar destinasi wisata',
        operationId: 'listDestinations',
        parameters: [
          {
            name: 'isActive',
            in: 'query',
            required: false,
            description: 'Filter destinasi aktif atau nonaktif',
            schema: { type: 'boolean' }
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            description: 'Pencarian case-insensitive pada name dan location',
            schema: { type: 'string', maxLength: 120 }
          }
        ],
        responses: {
          '200': {
            description: 'Daftar destinasi berhasil diambil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Daftar destinasi berhasil diambil' },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Destination' }
                    }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '500': { $ref: '#/components/responses/InternalError' }
        }
      },
      post: {
        tags: ['Destinations'],
        summary: 'Tambah destinasi baru',
        description: '`availableQuota` otomatis diisi sama dengan `dailyQuota`.',
        operationId: 'createDestination',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/DestinationInput' },
              example: {
                name: 'Candi Borobudur',
                location: 'Magelang, Jawa Tengah',
                description:
                  'Kompleks candi Buddha terbesar di dunia dengan zona naik struktur candi.',
                ticketPrice: 120000,
                dailyQuota: 100
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Destinasi berhasil dibuat',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Destinasi berhasil dibuat' },
                    data: { $ref: '#/components/schemas/Destination' }
                  }
                },
                example: {
                  success: true,
                  message: 'Destinasi berhasil dibuat',
                  data: destinationExample
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '409': { $ref: '#/components/responses/Conflict' },
          '500': { $ref: '#/components/responses/InternalError' }
        }
      }
    },
    '/api/destinations/{id}': {
      get: {
        tags: ['Destinations'],
        summary: 'Detail destinasi',
        operationId: 'getDestination',
        parameters: [{ $ref: '#/components/parameters/DestinationId' }],
        responses: {
          '200': {
            description: 'Detail destinasi berhasil diambil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Detail destinasi berhasil diambil' },
                    data: { $ref: '#/components/schemas/Destination' }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '404': { $ref: '#/components/responses/NotFound' },
          '500': { $ref: '#/components/responses/InternalError' }
        }
      },
      put: {
        tags: ['Destinations'],
        summary: 'Perbarui destinasi',
        description:
          'Jika `dailyQuota` diubah, `availableQuota` dihitung ulang menjadi ' +
          '`dailyQuota - total quantity hold ACTIVE`. Perubahan ditolak `409` ' +
          'bila `dailyQuota` baru lebih kecil dari total hold ACTIVE.',
        operationId: 'updateDestination',
        parameters: [{ $ref: '#/components/parameters/DestinationId' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/DestinationUpdateInput' }
            }
          }
        },
        responses: {
          '200': {
            description: 'Destinasi berhasil diperbarui',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Destinasi berhasil diperbarui' },
                    data: { $ref: '#/components/schemas/Destination' }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '404': { $ref: '#/components/responses/NotFound' },
          '409': { $ref: '#/components/responses/QuotaExceeded' },
          '500': { $ref: '#/components/responses/InternalError' }
        }
      },
      delete: {
        tags: ['Destinations'],
        summary: 'Hapus destinasi',
        description:
          'Ditolak `409 INVALID_STATE` bila destinasi masih memiliki `QuotaHold` ' +
          'berstatus `ACTIVE`. Riwayat hold `RELEASED` ikut dibersihkan.',
        operationId: 'deleteDestination',
        parameters: [{ $ref: '#/components/parameters/DestinationId' }],
        responses: {
          '200': {
            description: 'Destinasi berhasil dihapus',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Destinasi berhasil dihapus' },
                    data: {
                      type: 'object',
                      properties: {
                        id: { type: 'string', format: 'uuid' }
                      }
                    }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '404': { $ref: '#/components/responses/NotFound' },
          '409': { $ref: '#/components/responses/InvalidState' },
          '500': { $ref: '#/components/responses/InternalError' }
        }
      }
    },
    '/api/destinations/{id}/holds': {
      post: {
        tags: ['Holds'],
        summary: 'Kunci kuota destinasi',
        description:
          'Berjalan dalam `prisma.$transaction`: cek destinasi aktif, cek kuota, ' +
          'decrement `availableQuota`, lalu membuat `QuotaHold` berstatus ACTIVE.',
        operationId: 'createHold',
        parameters: [{ $ref: '#/components/parameters/DestinationId' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/HoldInput' },
              example: { quantity: 3 }
            }
          }
        },
        responses: {
          '201': {
            description: 'Kuota berhasil dikunci',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Kuota berhasil dikunci' },
                    data: { $ref: '#/components/schemas/QuotaHold' }
                  }
                },
                example: {
                  success: true,
                  message: 'Kuota berhasil dikunci',
                  data: {
                    id: 'e1a2b3c4-1111-4222-8333-444455556666',
                    destinationId: destinationExample.id,
                    quantity: 3,
                    status: 'ACTIVE',
                    remainingQuota: 97,
                    createdAt: '2026-12-01T10:10:00.000Z',
                    updatedAt: '2026-12-01T10:10:00.000Z'
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '404': { $ref: '#/components/responses/NotFound' },
          '409': { $ref: '#/components/responses/QuotaExceeded' },
          '500': { $ref: '#/components/responses/InternalError' }
        }
      }
    },
    '/api/destinations/{id}/holds/{holdId}': {
      put: {
        tags: ['Holds'],
        summary: 'Ubah jumlah kuota yang dikunci',
        description:
          'Berjalan dalam `prisma.$transaction` dengan perhitungan delta. ' +
          'Penambahan ditolak `409 QUOTA_EXCEEDED` bila sisa kuota tidak cukup.',
        operationId: 'updateHold',
        parameters: [
          { $ref: '#/components/parameters/DestinationId' },
          { $ref: '#/components/parameters/HoldId' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/HoldInput' },
              example: { quantity: 5 }
            }
          }
        },
        responses: {
          '200': {
            description: 'Jumlah kuota terkunci berhasil diperbarui',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: {
                      type: 'string',
                      example: 'Jumlah kuota terkunci berhasil diperbarui'
                    },
                    data: { $ref: '#/components/schemas/QuotaHoldUpdate' }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '404': { $ref: '#/components/responses/NotFound' },
          '409': { $ref: '#/components/responses/QuotaExceeded' },
          '500': { $ref: '#/components/responses/InternalError' }
        }
      },
      delete: {
        tags: ['Holds'],
        summary: 'Lepas kuota yang dikunci',
        description:
          'Berjalan dalam `prisma.$transaction`: set status `RELEASED` dan ' +
          'increment `availableQuota` sebesar quantity hold.',
        operationId: 'releaseHold',
        parameters: [
          { $ref: '#/components/parameters/DestinationId' },
          { $ref: '#/components/parameters/HoldId' }
        ],
        responses: {
          '200': {
            description: 'Hold kuota dilepas dan kuota dikembalikan',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: {
                      type: 'string',
                      example: 'Hold kuota dilepas dan kuota dikembalikan'
                    },
                    data: { $ref: '#/components/schemas/QuotaHoldRelease' }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '404': { $ref: '#/components/responses/NotFound' },
          '409': { $ref: '#/components/responses/InvalidState' },
          '500': { $ref: '#/components/responses/InternalError' }
        }
      }
    }
  },
  components: {
    parameters: {
      DestinationId: {
        name: 'id',
        in: 'path',
        required: true,
        description: 'UUID destinasi',
        schema: { type: 'string', format: 'uuid' }
      },
      HoldId: {
        name: 'holdId',
        in: 'path',
        required: true,
        description: 'UUID quota hold',
        schema: { type: 'string', format: 'uuid' }
      }
    },
    schemas: {
      Destination: {
        type: 'object',
        required: [
          'id',
          'name',
          'location',
          'description',
          'ticketPrice',
          'dailyQuota',
          'availableQuota',
          'isActive',
          'createdAt',
          'updatedAt'
        ],
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Candi Borobudur' },
          location: { type: 'string', example: 'Magelang, Jawa Tengah' },
          description: { type: 'string' },
          ticketPrice: { type: 'integer', example: 120000 },
          dailyQuota: { type: 'integer', example: 100 },
          availableQuota: { type: 'integer', example: 97 },
          isActive: { type: 'boolean', example: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' }
        }
      },
      DestinationInput: {
        type: 'object',
        required: ['name', 'location', 'description', 'ticketPrice', 'dailyQuota'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 150 },
          location: { type: 'string', minLength: 2, maxLength: 150 },
          description: { type: 'string', minLength: 10, maxLength: 2000 },
          ticketPrice: { type: 'integer', minimum: 0 },
          dailyQuota: { type: 'integer', minimum: 1 },
          isActive: { type: 'boolean', default: true }
        }
      },
      DestinationUpdateInput: {
        type: 'object',
        minProperties: 1,
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 150 },
          location: { type: 'string', minLength: 2, maxLength: 150 },
          description: { type: 'string', minLength: 10, maxLength: 2000 },
          ticketPrice: { type: 'integer', minimum: 0 },
          dailyQuota: { type: 'integer', minimum: 1 },
          isActive: { type: 'boolean' }
        }
      },
      HoldInput: {
        type: 'object',
        required: ['quantity'],
        properties: {
          quantity: { type: 'integer', minimum: 1, example: 3 }
        }
      },
      QuotaHold: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          destinationId: { type: 'string', format: 'uuid' },
          quantity: { type: 'integer', example: 3 },
          status: { type: 'string', enum: ['ACTIVE', 'RELEASED'], example: 'ACTIVE' },
          remainingQuota: { type: 'integer', example: 97 },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' }
        }
      },
      QuotaHoldUpdate: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          destinationId: { type: 'string', format: 'uuid' },
          previousQuantity: { type: 'integer', example: 3 },
          quantity: { type: 'integer', example: 5 },
          status: { type: 'string', enum: ['ACTIVE', 'RELEASED'], example: 'ACTIVE' },
          remainingQuota: { type: 'integer', example: 95 },
          updatedAt: { type: 'string', format: 'date-time' }
        }
      },
      QuotaHoldRelease: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          destinationId: { type: 'string', format: 'uuid' },
          releasedQuantity: { type: 'integer', example: 5 },
          status: { type: 'string', enum: ['RELEASED'], example: 'RELEASED' },
          remainingQuota: { type: 'integer', example: 100 }
        }
      },
      ErrorEnvelope: {
        type: 'object',
        required: ['success', 'error'],
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            required: ['code', 'message', 'details'],
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Validasi data gagal' },
              details: {
                type: 'array',
                items: { type: 'object', additionalProperties: true }
              }
            }
          }
        }
      }
    },
    responses: {
      ValidationError: {
        description: 'Payload, query, atau path parameter tidak valid',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
            example: {
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Validasi data gagal',
                details: [{ field: 'quantity', message: 'quantity minimal 1', code: 'too_small' }]
              }
            }
          }
        }
      },
      NotFound: {
        description: 'Destinasi atau hold tidak ditemukan',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
            example: {
              success: false,
              error: {
                code: 'NOT_FOUND',
                message: 'Destinasi dengan id ... tidak ditemukan',
                details: []
              }
            }
          }
        }
      },
      Conflict: {
        description: 'Terjadi konflik data (mis. constraint unik)',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
            example: {
              success: false,
              error: { code: 'CONFLICT', message: 'Data melanggar constraint unik', details: [] }
            }
          }
        }
      },
      QuotaExceeded: {
        description: 'Kuota destinasi tidak mencukupi',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
            example: {
              success: false,
              error: {
                code: 'QUOTA_EXCEEDED',
                message: 'Kuota tidak mencukupi. Tersedia: 2, diminta: 3',
                details: []
              }
            }
          }
        }
      },
      InvalidState: {
        description: 'Status resource tidak mengizinkan operasi',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
            example: {
              success: false,
              error: {
                code: 'INVALID_STATE',
                message: 'Destinasi sedang tidak aktif atau hold sudah RELEASED',
                details: []
              }
            }
          }
        }
      },
      InternalError: {
        description: 'Error tak terduga pada server',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
            example: {
              success: false,
              error: {
                code: 'INTERNAL_SERVER_ERROR',
                message: 'Terjadi kesalahan internal pada server',
                details: []
              }
            }
          }
        }
      },
      ServiceUnavailable: {
        description: 'Koneksi database gagal',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
            example: {
              success: false,
              error: {
                code: 'DATABASE_UNAVAILABLE',
                message: 'Koneksi ke database gagal',
                details: []
              }
            }
          }
        }
      }
    }
  }
};

export default swaggerSpec;
