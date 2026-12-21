# Changelog

## 0.1.5 — 2026-12-21

- Put the current reading and its target side by side on each chemistry
  tile so the comparison is readable at a glance.

## 0.1.4 — 2026-12-21

- Made the chemistry range bars visible and moved dosing advice into
  the alert list so each tile stays readable.

## 0.1.3 — 2026-12-21

- Added a Pool chemistry Lovelace card that shows each reading next to
  its target, good range, alerts, and dosing advice.

## 0.1.2 — 2026-12-21

- Read chemistry targets from the Sense3 measurement payload (`target` on
  each reading). Older accounts that still put the target in `cfg` keep
  working.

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
