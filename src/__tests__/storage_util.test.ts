import AsyncStorage from '@react-native-async-storage/async-storage';
import { SeelWidgetSDK } from '../core/SeelWidgetSDK';
import {
  readOptedIn,
  readOptOutExpiredTime,
  writeOptedIn,
} from '../utils/storage_util';

beforeEach(async () => {
  await AsyncStorage.clear();
  SeelWidgetSDK.shared.configure({ apiKey: 'k', optOutExpiredTime: 1000 });
});

describe('opt-in persistence', () => {
  it('reads a never-written value as false', async () => {
    expect(await readOptedIn()).toBe(false);
  });

  it('round-trips an opt-out and stamps the expiry window', async () => {
    const before = Date.now();
    await writeOptedIn(true);
    await writeOptedIn(false);

    expect(await readOptedIn()).toBe(false);
    const expiry = await readOptOutExpiredTime();
    expect(expiry).toBeGreaterThanOrEqual(before + 1000);
  });

  it('round-trips an opt-in', async () => {
    await writeOptedIn(true);
    expect(await readOptedIn()).toBe(true);
  });
});
