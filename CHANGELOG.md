# Changelog

## Unreleased

### Added

- Provider mode: `SeelWidgetSDK.shared.configure({ provider })` sends every Seel call through a `SeelHostProvider` you implement, so the Seel API key stays on your server. `SeelHostProvider`, `SeelHostRequest`, `SeelHostResponse` and `SeelHostOperation` are exported. `SeelWidgetSDK.shared.hostProvider` returns the configured provider (or `null` in key mode). See the README section "Server-side provider (recommended)".
- The example app runs against a fake provider by default (`USE_FAKE_PROVIDER` in `example/src/App.tsx`).

### Deprecated

- `apiKey` in `configure`. It still works for existing integrations.

### Fixed

- In key mode, `configure({ requestTimeout })` is now honoured (it was frozen at 5000 ms when the module loaded).
- The API key is masked to its last 4 characters in the request headers log.

## 0.3.0

### Breaking

- `@react-native-async-storage/async-storage` is now a peer dependency (`>=2.0.0 <3`) instead of a direct dependency. Apps that only had it through this package must add it themselves: `yarn add @react-native-async-storage/async-storage`.

### Added

- The widget sends `ra_checked` / `ra_unchecked` events when the shopper changes their choice, to `log.seel.com` (`log-test.seel.com` in development), matching the native SDKs. Opt out with the new `sendEvents={false}` prop.
- Each event carries a fresh `event_id`. `client_ip` is left out when unknown.

### Fixed

- `II18N.texts` and line item `final_price` typings.
