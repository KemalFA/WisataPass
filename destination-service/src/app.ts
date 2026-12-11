import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { SWAGGER_UI_CDN_BASE, swaggerSpec } from './config/swagger';
import prisma from './lib/prisma';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import destinationRoutes from './modules/destinations/destination.routes';
import holdRoutes from './modules/holds/hold.routes';

const app = express();

app.disable('x-powered-by');

const allowedOrigins =
  env.CORS_ORIGIN === '*'
    ? '*'
    : env.CORS_ORIGIN.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: env.CORS_ORIGIN !== '*'
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

/**
 * Health check: memastikan proses Node dan koneksi Neon PostgreSQL hidup.
 */
app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: 'Service sehat',
      data: {
        service: 'destination-service',
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('[destination-service] Health check gagal:', error);

    res.status(503).json({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Koneksi ke database gagal',
        details:
          env.NODE_ENV === 'production'
            ? []
            : [{ message: error instanceof Error ? error.message : String(error) }]
      }
    });
  }
});

/**
 * Aset bawaan swagger-ui-express diarahkan ke CDN publik. Ini membuat
 * GET /docs tetap berfungsi pada Vercel Serverless yang tidak menyertakan
 * file statis dari node_modules.
 */
app.get('/docs/swagger-ui.css', (_req, res) => {
  res.redirect(302, `${SWAGGER_UI_CDN_BASE}/swagger-ui.min.css`);
});
app.get('/docs/swagger-ui-bundle.js', (_req, res) => {
  res.redirect(302, `${SWAGGER_UI_CDN_BASE}/swagger-ui-bundle.min.js`);
});
app.get('/docs/swagger-ui-standalone-preset.js', (_req, res) => {
  res.redirect(302, `${SWAGGER_UI_CDN_BASE}/swagger-ui-standalone-preset.min.js`);
});

app.get('/docs/openapi.json', (_req, res) => {
  res.status(200).json(swaggerSpec);
});

app.use(
  '/docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'WisataPass Destination Service API',
    customCssUrl: `${SWAGGER_UI_CDN_BASE}/swagger-ui.min.css`,
    swaggerOptions: {
      docExpansion: 'list',
      filter: true,
      persistAuthorization: true,
      displayRequestDuration: true,
      tagsSorter: 'alpha',
      operationsSorter: 'method'
    }
  })
);

app.use('/api/destinations', destinationRoutes);
app.use('/api/destinations/:id/holds', holdRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export { app };
export default app;
