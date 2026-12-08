import { SeelEnvironment, SeelWidgetSDK } from '../core/SeelWidgetSDK';
import { sendOptInEvent } from '../utils';
import { quoteResponse } from '../__fixtures__/quote';

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
  (global as any).fetch = fetchMock;
  SeelWidgetSDK.shared.configure({ apiKey: 'test-key' });
});

afterEach(() => {
  SeelWidgetSDK.shared.configure({ apiKey: '' });
});

const lastBody = () => JSON.parse(fetchMock.mock.calls[0][1].body);

describe('sendOptInEvent', () => {
  it('posts ra_checked to /v1/ecommerce/events with the quote ids', async () => {
    await sendOptInEvent(true, quoteResponse());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://log.seel.com/v1/ecommerce/events'
    );
    expect(lastBody()).toMatchObject({
      event_type: 'ra_checked',
      session_id: 'sess-1',
      customer_id: 'cust-1',
      device_id: 'dev-1',
      event_source: 'ios',
    });
    expect(Number(lastBody().event_ts)).toBeGreaterThan(0);
  });

  it('sends a fresh event_id per event and omits client_ip', async () => {
    await sendOptInEvent(true, quoteResponse());
    await sendOptInEvent(true, quoteResponse());

    const [a, b] = fetchMock.mock.calls.map(([, init]) =>
      JSON.parse(init.body)
    );
    expect(a.event_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(a.event_id).not.toBe(b.event_id);
    expect(a).not.toHaveProperty('client_ip');
  });

  it('uses the test log host in the development environment', async () => {
    SeelWidgetSDK.shared.configure({
      apiKey: 'test-key',
      environment: SeelEnvironment.Development,
    });
    await sendOptInEvent(true, quoteResponse());
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://log-test.seel.com/v1/ecommerce/events'
    );
  });

  it('posts ra_unchecked when the shopper opts out', async () => {
    await sendOptInEvent(false, quoteResponse());
    expect(lastBody().event_type).toBe('ra_unchecked');
  });

  it('does nothing without a quote or when the SDK is not configured', async () => {
    await sendOptInEvent(true, undefined);
    SeelWidgetSDK.shared.configure({ apiKey: '' });
    await sendOptInEvent(true, quoteResponse());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('swallows network failures', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    await expect(
      sendOptInEvent(true, quoteResponse())
    ).resolves.toBeUndefined();
  });
});
