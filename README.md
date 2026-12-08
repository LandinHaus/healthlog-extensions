# healthlog-extensions

healthlog-extensions adds what a self-hosted [HealthLog](https://github.com/MBombeck/HealthLog) lacks for one household's devices and questions. Candidates are a guided morning heart rate variability (HRV) measurement with a Polar H10 chest strap, readings and ECG reports from an OMRON cuff, and personal baselines and experiments where HealthLog's own analysis falls short.

HealthLog stays the record. healthlog-extensions talks to it only through HealthLog's documented interfaces (its REST API, custom metrics and MCP server) and keeps no store of health data of its own.

**healthlog-extensions is a non-commercial personal wellbeing and self-tracking tool, not a medical device.** It does not diagnose, treat or prevent anything. If you feel unwell or are worried about your health, talk to a doctor.

## Status

Planned. Nothing here runs yet. HealthLog is deployed and used first; each gap found in use then gets an issue here.

## Principles

- **Upstream first.** A feature that helps every HealthLog user is proposed to HealthLog, not built here.
- **HealthLog is the record.** Documented interfaces only, never its database or container files. No second dashboard, login or AI layer: HealthLog has them.
- **No code before a gap.** An extension starts from a concrete gap found while using HealthLog.
- **Your data stays home.** No telemetry, no cloud service of its own. Health data never enters this repository, its issues or CI: tests use synthetic data only.

healthlog-extensions is an independent project, not affiliated with or endorsed by the HealthLog project.

## License

Code and docs: [AGPL-3.0-or-later](LICENSE). The license of each file is listed in [REUSE.toml](REUSE.toml). HealthLog itself is licensed separately under the PolyForm Noncommercial License 1.0.0.
