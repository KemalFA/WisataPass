import { env } from '../config/env';
import { AppError } from '../utils/appError';

export interface DestinationDto {
  id: string;
  name: string;
  location: string;
  description: string;
  ticketPrice: number;
  dailyQuota: number;
  availableQuota: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuotaHoldDto {
  id: string;
  destinationId: string;
  quantity: number;
  status: 'ACTIVE' | 'RELEASED';
  remainingQuota: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpdatedQuotaHoldDto {
  id: string;
  destinationId: string;
  previousQuantity: number;
  quantity: number;
  status: 'ACTIVE' | 'RELEASED';
  remainingQuota: number;
  updatedAt: string;
}

export interface ReleasedQuotaHoldDto {
  id: string;
  destinationId: string;
  releasedQuantity: number;
  status: 'RELEASED';
  remainingQuota: number;
}

interface ServiceSuccessEnvelope<T> {
  success: true;
  message?: string;
  data: T;
}

interface ServiceErrorEnvelope {
  success: false;
  error?: {
    code?: string;
    message?: string;
    details?: unknown[];
  };
}

const requestDestinationService = async <T>(
  path: string,
  init: RequestInit = {}
): Promise<T> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.HTTP_CLIENT_TIMEOUT_MS);
  const url = `${env.DESTINATION_SERVICE_URL}${path}`;

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers
      }
    });

    const rawBody = await response.text();
    let parsedBody: ServiceSuccessEnvelope<T> | ServiceErrorEnvelope | null = null;

    if (rawBody) {
      try {
        parsedBody = JSON.parse(rawBody) as ServiceSuccessEnvelope<T> | ServiceErrorEnvelope;
      } catch {
        parsedBody = null;
      }
    }

    if (!response.ok) {
      if (response.status >= 500) {
        throw AppError.badGateway(
          `Layanan destination-service mengembalikan error ${response.status}`
        );
      }

      const downstreamError =
        parsedBody && 'error' in parsedBody ? parsedBody.error : undefined;
      const code =
        downstreamError?.code ??
        (response.status === 404
          ? 'NOT_FOUND'
          : response.status === 409
            ? 'CONFLICT'
            : 'VALIDATION_ERROR');
      const message =
        downstreamError?.message ??
        `Permintaan ke destination-service gagal dengan status ${response.status}`;

      throw new AppError(response.status, code, message, downstreamError?.details ?? []);
    }

    if (!parsedBody || !('data' in parsedBody)) {
      throw AppError.badGateway('Respons dari destination-service tidak sesuai format');
    }

    return parsedBody.data;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw AppError.gatewayTimeout(
        `Layanan destination-service tidak merespons dalam batas waktu ${Math.round(
          env.HTTP_CLIENT_TIMEOUT_MS / 1000
        )} detik`
      );
    }

    throw AppError.badGateway('Gagal menghubungi layanan destination-service');
  } finally {
    clearTimeout(timeoutId);
  }
};

export const destinationClient = {
  /**
   * GET /api/destinations/:id
   */
  getDestinationById: (destinationId: string): Promise<DestinationDto> =>
    requestDestinationService<DestinationDto>(`/api/destinations/${destinationId}`, {
      method: 'GET'
    }),

  /**
   * POST /api/destinations/:id/holds
   */
  createHold: (destinationId: string, quantity: number): Promise<QuotaHoldDto> =>
    requestDestinationService<QuotaHoldDto>(`/api/destinations/${destinationId}/holds`, {
      method: 'POST',
      body: JSON.stringify({ quantity })
    }),

  /**
   * PUT /api/destinations/:id/holds/:holdId
   */
  updateHold: (
    destinationId: string,
    holdId: string,
    quantity: number
  ): Promise<UpdatedQuotaHoldDto> =>
    requestDestinationService<UpdatedQuotaHoldDto>(
      `/api/destinations/${destinationId}/holds/${holdId}`,
      {
        method: 'PUT',
        body: JSON.stringify({ quantity })
      }
    ),

  /**
   * DELETE /api/destinations/:id/holds/:holdId
   */
  releaseHold: (destinationId: string, holdId: string): Promise<ReleasedQuotaHoldDto> =>
    requestDestinationService<ReleasedQuotaHoldDto>(
      `/api/destinations/${destinationId}/holds/${holdId}`,
      {
        method: 'DELETE'
      }
    )
};

export default destinationClient;
