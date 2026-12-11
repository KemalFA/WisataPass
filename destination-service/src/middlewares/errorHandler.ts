import { Prisma } from '@prisma/client';
import { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/appError';

interface ErrorPayload {
  statusCode: number;
  code: string;
  message: string;
  details: unknown[];
}

const isProduction = env.NODE_ENV === 'production';

const mapZodError = (error: ZodError): ErrorPayload => ({
  statusCode: 400,
  code: 'VALIDATION_ERROR',
  message: 'Validasi data gagal',
  details: error.issues.map((issue) => ({
    field: issue.path.length ? issue.path.join('.') : undefined,
    message: issue.message,
    code: issue.code
  }))
});

const mapPrismaError = (error: Prisma.PrismaClientKnownRequestError): ErrorPayload => {
  switch (error.code) {
    case 'P2025':
      return {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Resource tidak ditemukan',
        details: []
      };
    case 'P2002': {
      const target = error.meta?.target;
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'Data melanggar constraint unik',
        details: target ? [{ target }] : []
      };
    }
    case 'P2003':
      return {
        statusCode: 409,
        code: 'INVALID_STATE',
        message: 'Data masih direferensikan oleh resource lain',
        details: []
      };
    default:
      return {
        statusCode: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Terjadi kesalahan pada database',
        details: isProduction ? [] : [{ prismaCode: error.code }]
      };
  }
};

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  let payload: ErrorPayload = {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Terjadi kesalahan internal pada server',
    details: []
  };

  if (error instanceof ZodError) {
    payload = mapZodError(error);
  } else if (error instanceof AppError) {
    payload = {
      statusCode: error.statusCode,
      code: error.code,
      message: error.message,
      details: error.details
    };
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    payload = mapPrismaError(error);
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    payload = {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Data yang dikirim tidak valid untuk operasi database',
      details: isProduction ? [] : [{ message: error.message }]
    };
  } else if (error instanceof SyntaxError && 'body' in error) {
    payload = {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Payload JSON tidak valid',
      details: []
    };
  } else if (!isProduction) {
    payload.details = [
      {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      }
    ];
  }

  if (payload.statusCode >= 500) {
    console.error('[destination-service] Unhandled error:', error);
  }

  res.status(payload.statusCode).json({
    success: false,
    error: {
      code: payload.code,
      message: payload.message,
      details: payload.details
    }
  });
};

export default errorHandler;
