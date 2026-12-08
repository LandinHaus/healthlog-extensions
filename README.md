<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/LandinHaus/brand/main/ownpulse/ownpulse-dark.svg">
  <img src="https://raw.githubusercontent.com/LandinHaus/brand/main/ownpulse/ownpulse-light.svg" width="360" alt="ownpulse">
</picture>

ownpulse shows your wearable data against your own past. Each morning it imports last night's values from your Garmin account, compares them with your usual range and tells you in plain sentences what changed and what in your day coincided with it. It runs on your own server, keeps your whole history in one file you own and sends your data to no one.

**ownpulse is a non-commercial personal wellbeing and self-tracking tool, not a medical device.** It does not diagnose, treat or prevent anything. If you feel unwell or are worried about your health, talk to a doctor.

## Status

The workspace builds, but no feature exists yet. The first release is planned in the issues of this repository. Nothing here is ready to run.

## What it is planned to do

First release (v0.1), Garmin and the morning view:

- Imports each morning from Garmin's official Personal API, without any action from you, and once from the Garmin account export archive for your history.
- Shows last night against your usual range: overnight heart rate, heart rate variability (HRV), respiration, sleep duration, bedtime and wake time. Your usual range is the median of your own last 60 valid nights.
- Explains a short or unusual night from your own data (a hard workout late in the day, a later bedtime, a tag you set), each sentence traceable to a number.
- Lets you tag a day with one tap (alcohol, caffeine after 14:00, late meal, stressful day, travel), so the explanations can use it.
- Collects the week on one page in the app. No push notifications.
- Exports all your data as one versioned file.

Second release (v0.2): a guided morning HRV test with a Polar H10 chest strap in the browser, blood pressure readings from an OMRON cuff, and ECG reports kept as the device's own PDF (never read or interpreted by ownpulse).

## Your data

- Your data stays on your server. ownpulse has no account system, cloud service or telemetry of its own; its only outbound connection is to the data sources you set up.
- Health data never goes into this repository, its issues, pull requests or CI. Tests use synthetic data only.

## Docs

- [ARCHITECTURE.md](ARCHITECTURE.md): the stack and how the parts fit.
- [AGENTS.md](AGENTS.md): the data and text rules every change follows.
- [deploy/](deploy/): a Compose example that runs the image behind a reverse proxy with forward auth.
- [SECURITY.md](SECURITY.md): how to report a vulnerability.

## License

Code and docs: [AGPL-3.0-or-later](LICENSE). The license of each file is listed in [REUSE.toml](REUSE.toml).
