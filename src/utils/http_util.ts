import { SeelWidgetSDK } from '../core/SeelWidgetSDK';
import type {
  SeelHostOperation,
  SeelHostProvider,
  SeelHostResponse,
} from '../core/SeelHostProvider';
import type { IEvents } from '../dto/IEvents';
import type { IQuotesRequest } from '../dto/IQuotesRequest';
import type { IQuotesResponse } from '../dto/IQuotesResponse';
import { post } from '../network';
import { logger } from './logger';

export enum NetworkErrorEnum {
  InvalidURL,
  NoData,
  DecodingError,
  NetworkError,
  ServerError,
  /**
   * Configuration error
   */
  ConfigError,
  Unknown,
}

const sendViaProvider = async <T>(
  provider: SeelHostProvider,
  operation: SeelHostOperation,
  path: string,
  data: unknown
): Promise<T> => {
  const timeoutMs = SeelWidgetSDK.shared.requestTimeout;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Request timeout after ${timeoutMs}ms`)),
        timeoutMs
      );
    });
    // Wrapped so a synchronous throw from send() becomes a rejection too.
    const call = (async (): Promise<SeelHostResponse> =>
      provider.send({
        operation,
        path,
        body: JSON.stringify(data),
        apiVersion: SeelWidgetSDK.shared.apiVersion,
      }))();
    const response = await Promise.race([call, timeout]);

    const raw = response.body;
    // A non-numeric status (e.g. a JS host returning statusCode) would pass both range checks.
    if (
      !Number.isFinite(response.status) ||
      response.status < 200 ||
      response.status >= 300
    ) {
      const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
      throw new Error(
        `HTTP error! status: ${response.status}${text ? ` - ${text}` : ''}`
      );
    }
    return (typeof raw === 'string' ? JSON.parse(raw) : raw) as T;
  } catch (error) {
    if (error instanceof Error) {
      logger.error('POST request failed:', error.message);
      throw new Error(`POST request failed: ${error.message}`);
    }
    throw new Error('POST request failed: Unknown error');
  } finally {
    clearTimeout(timer);
  }
};

export const createQuote = (body: IQuotesRequest) => {
  // Validate SDK configuration
  if (!SeelWidgetSDK.shared.isConfigured) {
    logger.error(
      'SeelWidgetSDK is not configured. Call SeelWidgetSDK.shared.configure() first.'
    );
    return Promise.reject(new Error('SDK not configured'));
  }

  const provider = SeelWidgetSDK.shared.hostProvider;
  if (provider) {
    return sendViaProvider<IQuotesResponse>(
      provider,
      'quote',
      '/v1/ecommerce/quotes',
      body
    );
  }

  const url = SeelWidgetSDK.shared.baseURL + '/v1/ecommerce/quotes';

  // Log request for debugging (only in development)
  logger.debug('createQuote request:', {
    url,
    apiKey: SeelWidgetSDK.shared.apiKey
      ? '***' + SeelWidgetSDK.shared.apiKey.slice(-4)
      : 'NOT SET',
    apiVersion: SeelWidgetSDK.shared.apiVersion,
    session_id: body.session_id,
    line_items_count: body.line_items?.length ?? 0,
  });

  return post<IQuotesResponse>(url, body, {});
};

export const createEvent = (body: IEvents) => {
  // Validate SDK configuration
  if (!SeelWidgetSDK.shared.isConfigured) {
    logger.error(
      'SeelWidgetSDK is not configured. Call SeelWidgetSDK.shared.configure() first.'
    );
    return Promise.reject(new Error('SDK not configured'));
  }

  const provider = SeelWidgetSDK.shared.hostProvider;
  if (provider) {
    return sendViaProvider<IQuotesResponse>(
      provider,
      'event',
      '/v1/ecommerce/events',
      body
    );
  }

  const url = SeelWidgetSDK.shared.logBaseURL + '/v1/ecommerce/events';
  return post<IQuotesResponse>(url, body, {});
};
