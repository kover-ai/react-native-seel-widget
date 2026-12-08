import type { IQuotesResponse } from '../dto/IQuotesResponse';

export const quoteResponse = (
  overrides: Partial<IQuotesResponse> = {}
): IQuotesResponse =>
  ({
    quote_id: 'q-1',
    cart_id: 'c-1',
    merchant_id: 'm-1',
    device_id: 'dev-1',
    session_id: 'sess-1',
    created_ts: '1',
    status: 'accepted',
    type: 'wfp',
    device_category: 'mobile',
    device_platform: 'ios',
    is_default_on: false,
    currency: 'USD',
    price: 2.5,
    customer: {
      customer_id: 'cust-1',
      email: 'a@b.c',
      first_name: 'A',
      last_name: 'B',
    },
    extra_info: { widget_title: 'Seel Protect' },
    ...overrides,
  } as IQuotesResponse);
