import type {
  IQuotesResponse,
  SeelHostProvider,
  SeelHostRequest,
  SeelHostResponse,
} from '../../src';

// Echo the request ids and is_default_on: the widget overwrites its opted-in state with the response value.
const buildQuote = (request: SeelHostRequest): IQuotesResponse => {
  const sent = JSON.parse(request.body) as Partial<IQuotesResponse>;
  return {
    quote_id: 'fake-quote-1',
    cart_id: sent.cart_id ?? 'fake-cart',
    merchant_id: sent.merchant_id ?? 'fake-merchant',
    device_id: sent.device_id ?? 'fake-device',
    session_id: sent.session_id ?? 'fake-session',
    created_ts: new Date().toISOString(),
    status: 'accepted',
    type: sent.type ?? 'checkout',
    device_category: sent.device_category ?? 'mobile',
    device_platform: sent.device_platform ?? 'ios',
    is_default_on: sent.is_default_on ?? false,
    currency: 'USD',
    price: 4.99,
    extra_info: {
      widget_title: 'Worry-Free Purchase',
      display_widget_text: ['Covers lost, damaged or stolen packages.'],
      coverage_details_text: ['Free returns', 'Fast refunds'],
      terms_url: 'https://example.com/terms',
      privacy_policy_url: 'https://example.com/privacy',
    },
  };
};

export const fakeHostProvider: SeelHostProvider = {
  send: async (request): Promise<SeelHostResponse> => {
    if (request.operation === 'quote') {
      return { status: 200, body: JSON.stringify(buildQuote(request)) };
    }
    return { status: 200, body: '{}' };
  },
};
