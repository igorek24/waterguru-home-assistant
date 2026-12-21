# Changelog

## 0.1.9 — 2026-12-21

- Read chemistry targets from the Sense3 measurement payload (`target` on
  each reading). Older accounts that still put the target in `cfg` keep
  working.
- Added a Pool chemistry Lovelace card that shows each reading next to
  its target, good range, alerts, and dosing advice.
- The card can follow a chosen pool when an account has more than one
  body of water, and it shows last measured from the timestamp sensor.
- New measurements and pods that appear after the first refresh now get
  entities without reloading the integration.
- The card can show an optional notify-phone picker on the footer row
  with flow, cassette, and battery when `notify_entity` points at an
  `input_select`.

## 0.1.0 — 2026-07-31

Initial release. Verified against a live account with two SENSE pods.

- Cognito SRP authentication + SigV4 Lambda invocation, fully async
- Token caching and refresh (no re-login on every poll)
- Sensors: free chlorine, pH, skimmer flow, water temperature, status,
  last measurement; per pod: cassette, battery, Wi-Fi signal, last connection
- Binary sensors: water problem, cassette low, battery low
- Alerts and WaterGuru's chemical dosing advice exposed as attributes
- Multiple water bodies and multiple pods per account
- Config flow with re-auth, options (polling interval, temperature unit),
  `waterguru.refresh` service, diagnostics

## 0.1.1 — 2026-07-31

- Water temperature now defaults to the unit your pods report instead of
  being converted to the Home Assistant system unit
- Added `..._water_temperature_degf` and `..._degc` sensors that always
  show their own unit, plus `fahrenheit`/`celsius` attributes on the main
  temperature sensor
- Clarified that the "Temperature unit" option is the source unit
