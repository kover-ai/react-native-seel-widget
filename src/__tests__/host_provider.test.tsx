import { createRef } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as pkg from '../index';
import type {
  SeelHostProvider,
  SeelHostRequest,
  SeelHostResponse,
} from '../index';
import { SeelWidgetSDK } from '../core/SeelWidgetSDK';
import { createEvent, createQuote, logger } from '../utils';
import SeelWFPWidget, { type SeelWFPWidgetRef } from '../ui/seel-wfp-widget';
import { SeelWFPTitleView } from '../ui/seel-wfp-title-view';
import { DomainEnum } from '../ui/seel-wfp-info-view';
import { quoteResponse } from '../__fixtures__/quote';
import type { IEvents } from '../dto/IEvents';
import type { IQuotesRequest } from '../dto/IQuotesRequest';

const fetchMock = jest.fn();
const quoteRequest = {
  session_id: 'sess-1',
  line_items: [],
} as unknown as IQuotesRequest;
const eventBody = { event_type: 'ra_checked' } as unknown as IEvents;

const providerWith = (
  send: (r: SeelHostRequest) => Promise<SeelHostResponse>
): SeelHostProvider & { send: jest.Mock } => ({ send: jest.fn(send) });

const ok = (body: string | object) => async () => ({ status: 200, body });

beforeEach(() => {
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
  SeelWidgetSDK.shared.configure({ apiKey: '' });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  SeelWidgetSDK.shared.configure({ apiKey: '' });
});

describe('package exports', () => {
  it('exposes the provider types and the deprecated-key configure shape', () => {
    const provider: SeelHostProvider = { send: ok({}) };
    const request: SeelHostRequest = {
      operation: 'user_config',
      path: '/p',
      body: '{}',
      apiVersion: '2.6.0',
    };
    expect(request.operation).toBe('user_config');
    pkg.SeelWidgetSDK.shared.configure({ provider });
    expect(pkg.SeelWidgetSDK.shared.hostProvider).toBe(provider);
  });
});

describe('configure transitions', () => {
  it('provider alone: configured, no key stored', () => {
    SeelWidgetSDK.shared.configure({ provider: providerWith(ok({})) });
    expect(SeelWidgetSDK.shared.isConfigured).toBe(true);
    expect(SeelWidgetSDK.shared.apiKey).toBe('');
  });

  it('provider plus apiKey: provider wins, key dropped, dev warning', () => {
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => {});
    const provider = providerWith(ok({}));
    SeelWidgetSDK.shared.configure({ provider, apiKey: 'secret-key' });
    expect(SeelWidgetSDK.shared.hostProvider).toBe(provider);
    expect(SeelWidgetSDK.shared.apiKey).toBe('');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('apiKey after a provider clears the provider', () => {
    SeelWidgetSDK.shared.configure({ provider: providerWith(ok({})) });
    SeelWidgetSDK.shared.configure({ apiKey: 'k' });
    expect(SeelWidgetSDK.shared.hostProvider).toBeNull();
    expect(SeelWidgetSDK.shared.apiKey).toBe('k');
    expect(SeelWidgetSDK.shared.isConfigured).toBe(true);
  });

  it('neither provider nor key: not configured', () => {
    SeelWidgetSDK.shared.configure({});
    expect(SeelWidgetSDK.shared.isConfigured).toBe(false);
  });

  it('does not throw in a bundle without the __DEV__ global', () => {
    const g = globalThis as any;
    const saved = g.__DEV__;
    delete g.__DEV__;
    try {
      expect(() =>
        SeelWidgetSDK.shared.configure({ apiKey: 'k' })
      ).not.toThrow();
      expect(() =>
        SeelWidgetSDK.shared.configure({ provider: providerWith(ok({})) })
      ).not.toThrow();
      expect(() =>
        SeelWidgetSDK.shared.configure({
          provider: providerWith(ok({})),
          apiKey: 'k',
        })
      ).not.toThrow();
    } finally {
      g.__DEV__ = saved;
    }
  });
});

describe('provider mode createQuote', () => {
  it('hands send the request shape and never calls fetch', async () => {
    const provider = providerWith(ok(quoteResponse()));
    SeelWidgetSDK.shared.configure({ provider, apiVersion: '9.9.9' });

    await createQuote(quoteRequest);

    expect(provider.send).toHaveBeenCalledWith({
      operation: 'quote',
      path: '/v1/ecommerce/quotes',
      body: JSON.stringify(quoteRequest),
      apiVersion: '9.9.9',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('parses a string body', async () => {
    const q = quoteResponse({ price: 7 });
    SeelWidgetSDK.shared.configure({
      provider: providerWith(ok(JSON.stringify(q))),
    });
    await expect(createQuote(quoteRequest)).resolves.toEqual(q);
  });

  it('uses an object body as is', async () => {
    const q = quoteResponse({ price: 8 });
    SeelWidgetSDK.shared.configure({ provider: providerWith(ok(q)) });
    await expect(createQuote(quoteRequest)).resolves.toEqual(q);
  });

  it('maps a non-2xx status to the key-mode error string', async () => {
    SeelWidgetSDK.shared.configure({
      provider: providerWith(async () => ({ status: 500, body: 'boom' })),
    });
    await expect(createQuote(quoteRequest)).rejects.toThrow(
      new Error('POST request failed: HTTP error! status: 500 - boom')
    );
  });

  it.each([
    ['undefined', undefined, 'status: undefined - boom'],
    ['NaN', NaN, 'status: NaN - boom'],
  ])('treats a %s status as a failure', async (_name, status, tail) => {
    SeelWidgetSDK.shared.configure({
      provider: providerWith(async () => ({ status, body: 'boom' } as any)),
    });
    await expect(createQuote(quoteRequest)).rejects.toThrow(
      new Error(`POST request failed: HTTP error! ${tail}`)
    );
  });

  it('omits the body suffix when the error body is empty', async () => {
    SeelWidgetSDK.shared.configure({
      provider: providerWith(async () => ({ status: 404, body: '' })),
    });
    await expect(createQuote(quoteRequest)).rejects.toThrow(
      /^POST request failed: HTTP error! status: 404$/
    );
  });

  it('stringifies an object error body', async () => {
    SeelWidgetSDK.shared.configure({
      provider: providerWith(async () => ({
        status: 400,
        body: { error: 'merchant not found' },
      })),
    });
    await expect(createQuote(quoteRequest)).rejects.toThrow(
      new Error(
        'POST request failed: HTTP error! status: 400 - {"error":"merchant not found"}'
      )
    );
  });

  it('rejects an unparseable 2xx body with the prefix', async () => {
    SeelWidgetSDK.shared.configure({ provider: providerWith(ok('not json')) });
    await expect(createQuote(quoteRequest)).rejects.toThrow(
      /^POST request failed: /
    );
  });

  it('rejects when send rejects', async () => {
    SeelWidgetSDK.shared.configure({
      provider: providerWith(async () => {
        throw new Error('offline');
      }),
    });
    await expect(createQuote(quoteRequest)).rejects.toThrow(
      new Error('POST request failed: offline')
    );
  });

  it('rejects when send throws synchronously', async () => {
    SeelWidgetSDK.shared.configure({
      provider: {
        send: () => {
          throw new Error('sync boom');
        },
      },
    });
    await expect(createQuote(quoteRequest)).rejects.toThrow(
      new Error('POST request failed: sync boom')
    );
  });
});

describe('provider mode createEvent', () => {
  it('sends the event operation and path without fetch', async () => {
    const provider = providerWith(ok({}));
    SeelWidgetSDK.shared.configure({ provider });
    await createEvent(eventBody);
    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: 'event',
        path: '/v1/ecommerce/events',
        body: JSON.stringify(eventBody),
      })
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('request timeout', () => {
  it('provider mode: honours requestTimeout 1234', async () => {
    jest.useFakeTimers();
    SeelWidgetSDK.shared.configure({
      provider: providerWith(() => new Promise(() => {})),
      requestTimeout: 1234,
    });
    const result = createQuote(quoteRequest);
    const outcome = result.catch((e: Error) => e.message);
    await jest.advanceTimersByTimeAsync(1233);
    expect(jest.getTimerCount()).toBe(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(await outcome).toBe(
      'POST request failed: Request timeout after 1234ms'
    );
  });

  it('key mode: honours requestTimeout 1234 set via configure', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(() => new Promise(() => {}));
    SeelWidgetSDK.shared.configure({ apiKey: 'k', requestTimeout: 1234 });
    const result = createQuote(quoteRequest);
    const outcome = result.catch((e: Error) => e.message);
    await jest.advanceTimersByTimeAsync(1234);
    expect(await outcome).toBe(
      'POST request failed: Request timeout after 1234ms'
    );
  });

  it('provider mode: clears the timer after a settled call', async () => {
    jest.useFakeTimers();
    SeelWidgetSDK.shared.configure({
      provider: providerWith(ok(quoteResponse())),
    });
    await createQuote(quoteRequest);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('provider mode: clears the timer after a failed call', async () => {
    jest.useFakeTimers();
    SeelWidgetSDK.shared.configure({
      provider: providerWith(async () => ({ status: 500, body: 'x' })),
    });
    await expect(createQuote(quoteRequest)).rejects.toThrow();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('key mode: clears the timer after a settled call', async () => {
    jest.useFakeTimers();
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    SeelWidgetSDK.shared.configure({ apiKey: 'k' });
    await createQuote(quoteRequest);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('key mode regression', () => {
  it('sends X-Seel-API-Key and masks the key in the headers log', async () => {
    const info = jest.spyOn(logger, 'info').mockImplementation(() => {});
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    SeelWidgetSDK.shared.configure({ apiKey: 'sk_live_abcd' });

    await createQuote(quoteRequest);

    expect(fetchMock.mock.calls[0][1].headers['X-Seel-API-Key']).toBe(
      'sk_live_abcd'
    );
    const logged = info.mock.calls.find(([label]) => label === 'headers:');
    expect(logged?.[1]).toMatchObject({ 'X-Seel-API-Key': '***abcd' });
    expect(JSON.stringify(info.mock.calls)).not.toContain('sk_live_abcd');
  });
});

describe('widget stale gate with a provider', () => {
  it('renders only the latest quote when the first is answered last', async () => {
    await AsyncStorage.clear();
    const pending: ((r: SeelHostResponse) => void)[] = [];
    SeelWidgetSDK.shared.configure({
      provider: providerWith(
        () => new Promise<SeelHostResponse>((res) => pending.push(res))
      ),
    });
    const ref = createRef<SeelWFPWidgetRef>();
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(
        <SeelWFPWidget
          ref={ref}
          domain={DomainEnum.Idle}
          defaultOptedIn={false}
          onChangeValue={() => {}}
          sendEvents={false}
        />
      );
    });

    await act(async () => {
      ref.current!.setup(quoteRequest);
    });
    await act(async () => {
      ref.current!.setup(quoteRequest);
    });
    expect(pending).toHaveLength(2);

    const answer = (title: string) => ({
      status: 200,
      body: quoteResponse({ extra_info: { widget_title: title } as any }),
    });
    await act(async () => {
      pending[1]!(answer('Second'));
    });
    await act(async () => {
      pending[0]!(answer('First'));
    });

    expect(tree.root.findByType(SeelWFPTitleView).props.title).toBe('Second');
  });
});
