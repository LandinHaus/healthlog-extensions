import { closeSync, constants, openSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

// Naming: a timestamp column ends in `_ms` (UTC milliseconds since the epoch), a value column ends in its unit.
// `day` is the local calendar date as YYYY-MM-DD, the upsert key of the daily tables.
// Bounds 2000-01-01 and 2100-01-01 UTC reject timestamps written in seconds or microseconds.
const MIN_MS = 946684800000;
const MAX_MS = 4102444800000;
const bounds = (column: string) => `CHECK (${column} BETWEEN ${MIN_MS} AND ${MAX_MS})`;
const ms = (column: string) => `${column} INTEGER NOT NULL ${bounds(column)}`;
// IS, not =: date() returns NULL for an impossible date, and a NULL check passes.
const day = 'day TEXT NOT NULL CHECK (date(day) IS day)';
const provenance = `source_id INTEGER NOT NULL REFERENCES source (id),
  import_run_id INTEGER NOT NULL REFERENCES import_run (id),
  ${ms('updated_ms')}`;

// Applied in order; PRAGMA user_version counts the applied ones. Never edit a shipped migration, append a new one.
export const MIGRATIONS: readonly string[] = [
  `
CREATE TABLE source (
  id INTEGER PRIMARY KEY,
  vendor TEXT NOT NULL,
  device TEXT NOT NULL,
  firmware TEXT NOT NULL,
  ${ms('from_ms')},
  UNIQUE (vendor, device, firmware, from_ms)
) STRICT;

CREATE TABLE import_run (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('garmin_api', 'garmin_archive')),
  status TEXT NOT NULL CHECK (status IN ('running', 'ok', 'failed')),
  ${ms('started_ms')},
  finished_ms INTEGER ${bounds('finished_ms')} CHECK (finished_ms >= started_ms)
) STRICT;

CREATE TABLE daily_summary (
  ${day} PRIMARY KEY,
  steps_count INTEGER CHECK (steps_count >= 0),
  distance_m REAL CHECK (distance_m >= 0),
  active_energy_kcal REAL CHECK (active_energy_kcal >= 0),
  resting_heart_rate_bpm INTEGER CHECK (resting_heart_rate_bpm > 0),
  ${provenance}
) STRICT;

CREATE TABLE sleep_session (
  ${day} PRIMARY KEY,
  ${ms('start_ms')},
  ${ms('end_ms')},
  deep_s INTEGER CHECK (deep_s >= 0),
  light_s INTEGER CHECK (light_s >= 0),
  rem_s INTEGER CHECK (rem_s >= 0),
  awake_s INTEGER CHECK (awake_s >= 0),
  ${provenance},
  CHECK (end_ms > start_ms)
) STRICT;

CREATE TABLE night_metric (
  ${day} PRIMARY KEY,
  hrv_rmssd_ms REAL CHECK (hrv_rmssd_ms > 0),
  resting_heart_rate_bpm INTEGER CHECK (resting_heart_rate_bpm > 0),
  respiration_brpm REAL CHECK (respiration_brpm > 0),
  spo2_pct REAL CHECK (spo2_pct BETWEEN 0 AND 100),
  ${provenance}
) STRICT;

CREATE TABLE heart_rate_sample (
  source_id INTEGER NOT NULL REFERENCES source (id),
  ${ms('at_ms')},
  heart_rate_bpm INTEGER NOT NULL CHECK (heart_rate_bpm > 0),
  PRIMARY KEY (source_id, at_ms)
) STRICT, WITHOUT ROWID;

CREATE TABLE activity (
  id INTEGER PRIMARY KEY,
  external_id TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  ${ms('start_ms')},
  ${ms('end_ms')},
  distance_m REAL CHECK (distance_m >= 0),
  energy_kcal REAL CHECK (energy_kcal >= 0),
  avg_heart_rate_bpm INTEGER CHECK (avg_heart_rate_bpm > 0),
  ${provenance},
  CHECK (end_ms > start_ms)
) STRICT;

CREATE TABLE tag (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  ${ms('start_ms')},
  end_ms INTEGER ${bounds('end_ms')} CHECK (end_ms > start_ms),
  ${ms('created_ms')}
) STRICT;

CREATE TABLE hint (
  id INTEGER PRIMARY KEY,
  ${day},
  rule TEXT NOT NULL,
  rule_version INTEGER NOT NULL CHECK (rule_version > 0),
  message_id TEXT NOT NULL,
  ${ms('created_ms')},
  UNIQUE (day, rule, rule_version)
) STRICT;
`,
];

export function migrate(db: DatabaseSync, migrations: readonly string[] = MIGRATIONS): void {
  const applied = Number(db.prepare('PRAGMA user_version').get()?.user_version);
  if (applied < 0 || applied > migrations.length) {
    throw new Error(`Store schema version ${applied} is not one this build knows (0 to ${migrations.length}).`);
  }
  for (const [index, sql] of migrations.slice(applied).entries()) {
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${applied + index + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      // SQLite rolls back by itself on some errors (full disk); a second ROLLBACK would hide the cause.
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }
}

// Foreign keys are on by the DatabaseSync default. Migrating before WAL leaves a refused newer store untouched.
export function openStore(path: string): DatabaseSync {
  // The store holds health data: create it readable by its owner only. SQLite gives -wal and -shm the same mode.
  if (path !== ':memory:') {
    try {
      closeSync(openSync(path, constants.O_CREAT | constants.O_EXCL | constants.O_RDWR, 0o600));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
  const db = new DatabaseSync(path);
  try {
    migrate(db);
    const mode = db.prepare('PRAGMA journal_mode = WAL').get()?.journal_mode;
    if (mode !== 'wal') throw new Error(`The store needs WAL mode, but its journal mode stays ${mode}.`);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

export interface SourceObservation {
  vendor: string;
  device: string;
  firmware: string;
  /** When the import saw this device and firmware, in UTC milliseconds. */
  atMs: number;
}

/**
 * Returns the source row, one per baseline segment, for an observed device and firmware.
 * A device or firmware change starts a new segment from `atMs`; a reading belongs to the
 * segment of its vendor with the latest `from_ms` at or before the reading's time.
 */
// shortcut: segments follow observation order; an archive import that adds older observations later needs a split rule.
export function recordSource(db: DatabaseSync, { vendor, device, firmware, atMs }: SourceObservation): number {
  if (!Number.isSafeInteger(atMs) || atMs < MIN_MS || atMs > MAX_MS) {
    throw new RangeError('atMs must be an integer of UTC milliseconds between 2000 and 2100.');
  }
  // id breaks the tie when a change is seen at the same instant as the segment it ends.
  const current = db
    .prepare(
      'SELECT id, device, firmware FROM source WHERE vendor = ? AND from_ms <= ? ORDER BY from_ms DESC, id DESC LIMIT 1',
    )
    .get(vendor, atMs);
  if (current?.device === device && current.firmware === firmware) return Number(current.id);
  const inserted = db
    .prepare('INSERT INTO source (vendor, device, firmware, from_ms) VALUES (?, ?, ?, ?) RETURNING id')
    .get(vendor, device, firmware, atMs);
  return Number(inserted?.id);
}
