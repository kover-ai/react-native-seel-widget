import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SeelWidgetSDK } from '../core/SeelWidgetSDK';
import SeelWFPWidget from '../ui/seel-wfp-widget';
import { SeelWFPTitleView } from '../ui/seel-wfp-title-view';
import { DomainEnum } from '../ui/seel-wfp-info-view';
import { quoteResponse } from '../__fixtures__/quote';
import type { IQuotesRequest } from '../dto/IQuotesRequest';

const fetchMock = jest.fn();
const request = {
  session_id: 'sess-1',
  line_items: [],
} as unknown as IQuotesRequest;

const flush = () => act(async () => {});

const mount = async (props: Record<string, unknown> = {}) => {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <SeelWFPWidget
        domain={DomainEnum.Idle}
        defaultOptedIn={false}
        onChangeValue={() => {}}
        request={request}
        autoFetch
        debounceMs={0}
        {...props}
      />
    );
  });
  await flush();
  return tree;
};

const eventCalls = () =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/events'));

beforeEach(async () => {
  await AsyncStorage.clear();
  fetchMock.mockReset();
  // The real API echoes is_default_on, and the widget refetches after each toggle.
  fetchMock.mockImplementation(async (url: string, init: { body: string }) => ({
    ok: true,
    json: async () =>
      String(url).endsWith('/quotes')
        ? quoteResponse({ is_default_on: JSON.parse(init.body).is_default_on })
        : {},
  }));
  (global as any).fetch = fetchMock;
  SeelWidgetSDK.shared.configure({ apiKey: 'test-key' });
});

describe('SeelWFPWidget', () => {
  it('fetches a quote and renders the title view', async () => {
    const tree = await mount();
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.seel.com/v1/ecommerce/quotes'
    );
    expect(tree.root.findAllByType(SeelWFPTitleView)).toHaveLength(1);
  });

  it('sends ra_checked then ra_unchecked as the shopper toggles', async () => {
    const tree = await mount();
    const title = () => tree.root.findByType(SeelWFPTitleView);

    await act(async () => {
      await title().props.onChangeOptedInValue(true);
    });
    await act(async () => {
      await title().props.onChangeOptedInValue(false);
    });

    const types = eventCalls().map(
      ([, init]) => JSON.parse(init.body).event_type
    );
    expect(types).toEqual(['ra_checked', 'ra_unchecked']);
  });

  it('does not re-send when the shopper re-confirms the current choice', async () => {
    const tree = await mount();
    const title = () => tree.root.findByType(SeelWFPTitleView);

    await act(async () => {
      await title().props.onChangeOptedInValue(true);
    });
    await act(async () => {
      await title().props.onChangeOptedInValue(true);
    });

    expect(eventCalls()).toHaveLength(1);
  });

  it('sends one event when the shopper double-taps before the write resolves', async () => {
    const tree = await mount();
    const onChange =
      tree.root.findByType(SeelWFPTitleView).props.onChangeOptedInValue;

    await act(async () => {
      await Promise.all([onChange(true), onChange(true)]);
    });

    expect(eventCalls()).toHaveLength(1);
  });

  it('still sends the event when the shopper retries after a failed write', async () => {
    const tree = await mount();
    const onChange = () =>
      tree.root.findByType(SeelWFPTitleView).props.onChangeOptedInValue;
    jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('disk full'));

    await act(async () => {
      await onChange()(true).catch(() => {});
    });
    await act(async () => {
      await onChange()(true);
    });

    expect(eventCalls()).toHaveLength(1);
  });

  it('sends no events when sendEvents is false', async () => {
    const tree = await mount({ sendEvents: false });
    await act(async () => {
      await tree.root
        .findByType(SeelWFPTitleView)
        .props.onChangeOptedInValue(true);
    });
    expect(eventCalls()).toHaveLength(0);
  });
});
