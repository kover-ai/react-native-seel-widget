import { Platform } from 'react-native';
import { EventTypeEnum, type IEvents } from '../dto/IEvents';
import type { IQuotesResponse } from '../dto/IQuotesResponse';
import { SeelWidgetSDK } from '../core/SeelWidgetSDK';
import { createEvent } from './http_util';
import { logger } from './logger';

/**
 * Reports an opt-in/out toggle to /v1/ecommerce/events. Never throws: analytics
 * must not break checkout, and the host can switch it off via `sendEvents`.
 */
export const sendOptInEvent = async (
  optedIn: boolean,
  quote?: IQuotesResponse
): Promise<void> => {
  if (!SeelWidgetSDK.shared.isConfigured || !quote?.session_id) {
    return;
  }
  const event: IEvents = {
    client_ip: '',
    customer_id: quote.customer?.customer_id ?? '',
    device_id: quote.device_id || undefined,
    event_source: Platform.OS,
    event_ts: String(Date.now()),
    event_type: optedIn ? EventTypeEnum.ra_checked : EventTypeEnum.ra_unchecked,
    session_id: quote.session_id,
  };
  try {
    await createEvent(event);
  } catch (error) {
    logger.warn('Failed to send opt-in event:', error);
  }
};
