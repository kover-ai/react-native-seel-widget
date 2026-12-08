# Changelog

## 0.3.0

### Breaking

- `@react-native-async-storage/async-storage` is now a peer dependency (`>=2.0.0 <3`) instead of a direct dependency. Apps that only had it through this package must add it themselves: `yarn add @react-native-async-storage/async-storage`.

### Added

- The widget sends `ra_checked` / `ra_unchecked` events when the shopper changes their choice, to `log.seel.com` (`log-test.seel.com` in development), matching the native SDKs. Opt out with the new `sendEvents={false}` prop.
- Each event carries a fresh `event_id`. `client_ip` is left out when unknown.

### Fixed

- `II18N.texts` and line item `final_price` typings.
