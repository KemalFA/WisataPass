export interface AppErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

/**
 * Operational error yang membawa status HTTP dan error code sesuai kontrak API.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: unknown[];
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details: unknown[] = []
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }

  static badRequest(message = 'Permintaan tidak valid', details: unknown[] = []): AppError {
    return new AppError(400, 'VALIDATION_ERROR', message, details);
  }

  static notFound(message = 'Resource tidak ditemukan'): AppError {
    return new AppError(404, 'NOT_FOUND', message);
  }

  static conflict(message = 'Terjadi konflik pada data', details: unknown[] = []): AppError {
    return new AppError(409, 'CONFLICT', message, details);
  }

  static quotaExceeded(message = 'Kuota destinasi tidak mencukupi'): AppError {
    return new AppError(409, 'QUOTA_EXCEEDED', message);
  }

  static invalidState(message = 'Status resource tidak mengizinkan operasi ini'): AppError {
    return new AppError(409, 'INVALID_STATE', message);
  }

  static badGateway(
    message = 'Layanan destination-service gagal dihubungi atau mengembalikan error',
    details: unknown[] = []
  ): AppError {
    return new AppError(502, 'BAD_GATEWAY', message, details);
  }

  static gatewayTimeout(
    message = 'Layanan destination-service tidak merespons dalam batas waktu 15 detik'
  ): AppError {
    return new AppError(504, 'GATEWAY_TIMEOUT', message);
  }

  static internal(message = 'Terjadi kesalahan internal pada server'): AppError {
    return new AppError(500, 'INTERNAL_SERVER_ERROR', message);
  }
}

export default AppError;
