import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { after, test } from 'node:test';
import { MIGRATIONS, migrate, openStore, recordSource } from './store.ts';

type Row = Record<string, SQLInputValue>;
const fixture: Record<string, Row[]> = JSON.parse(
  readFileSync(new URL('./fixtures/synthetic/rows.json', import.meta.url), 'utf8'),
);
const TABLES = [
  'activity',
  'daily_summary',
  'heart_rate_sample',
  'hint',
  'import_run',
  'night_metric',
  'sleep_session',
  'source',
  'tag',
];

const dir = mkdtempSync(join(tmpdir(), 'ownpulse-store-'));
after(() => rmSync(dir, { recursive: true, force: true }));
let stores = 0;
const storePath = () => join(dir, `store-${++stores}.sqlite`);

function insert(db: DatabaseSync, table: string, row: Row) {
  const columns = Object.keys(row);
  db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(
    ...Object.values(row),
  );
}
const insertAll = (db: DatabaseSync) => {
  for (const table of ['source', 'import_run', ...TABLES.filter((t) => t !== 'source' && t !== 'import_run')]) {
    for (const row of fixture[table] ?? []) insert(db, table, row);
  }
};
const rows = (db: DatabaseSync, table: string) =>
  db
    .prepare(`SELECT * FROM ${table} ORDER BY 1, 2`)
    .all()
    .map((row) => ({ ...row }));
const schema = (db: DatabaseSync) => db.prepare('SELECT type, name, sql FROM sqlite_schema ORDER BY name').all();
const pragma = (db: DatabaseSync, name: string) => Object.values(db.prepare(`PRAGMA ${name}`).get() ?? {})[0];

test('the store has the data model as STRICT tables', () => {
  const db = openStore(storePath());
  const tables = db
    .prepare(
      "SELECT name, strict FROM pragma_table_list WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all();
  assert.deepEqual(
    tables.map((t) => t.name),
    TABLES,
  );
  for (const table of tables) assert.equal(table.strict, 1, `${table.name} is STRICT`);
  db.close();
});

test('every column is an id, a timestamp in ms, a value with its unit or a named text', () => {
  const db = openStore(storePath());
  const text = ['day', 'vendor', 'device', 'firmware', 'kind', 'status', 'type', 'label', 'rule', 'message_id'];
  const suffix = /(^id|_id|_version|_ms|_s|_m|_kcal|_bpm|_brpm|_pct|_count)$/;
  for (const table of TABLES) {
    for (const column of db.prepare(`SELECT name, type FROM pragma_table_info('${table}')`).all()) {
      const name = String(column.name);
      if (column.type === 'TEXT') assert.ok(text.includes(name) || name.endsWith('_id'), `${table}.${name}`);
      else assert.match(name, suffix, `${table}.${name}`);
      // hrv_rmssd_ms is a duration, not a timestamp.
      if (name.endsWith('_ms') && name !== 'hrv_rmssd_ms') assert.equal(column.type, 'INTEGER', `${table}.${name}`);
    }
  }
  db.close();
});

test('timestamp columns refuse seconds and text', () => {
  const db = openStore(storePath());
  for (const table of ['source', 'import_run']) for (const row of fixture[table] ?? []) insert(db, table, row);
  for (const table of TABLES) {
    const { id: _, ...row } = fixture[table]?.[0] ?? {};
    // hrv_rmssd_ms is a duration, not a timestamp.
    const columns = Object.keys(row).filter((c) => c.endsWith('_ms') && c !== 'hrv_rmssd_ms');
    assert.ok(columns.length > 0, `timestamps in the ${table} fixture`);
    for (const column of columns) {
      const value = Number(row[column]);
      for (const wrong of [Math.floor(value / 1000), value * 1000, '2026-01-01T00:00:00Z']) {
        assert.throws(
          () => insert(db, table, { ...row, [column]: wrong }),
          /CHECK constraint failed|cannot store TEXT/,
          `${table}.${column} = ${wrong}`,
        );
      }
    }
  }
  db.close();
});

test('the store runs in WAL mode with foreign keys on, readable by its owner only', () => {
  const path = storePath();
  const db = openStore(path);
  assert.equal(pragma(db, 'journal_mode'), 'wal');
  assert.equal(pragma(db, 'foreign_keys'), 1);
  insertAll(db);
  for (const file of [path, `${path}-wal`]) assert.equal(statSync(file).mode & 0o777, 0o600, `${file} is owner-only`);
  const night = { ...fixture.night_metric?.[0], day: '2026-01-03', source_id: 99 };
  assert.throws(() => insert(db, 'night_metric', night), /FOREIGN KEY/);
  db.close();
});

test('synthetic rows survive a reopen, and a reopen migrates nothing', () => {
  const path = storePath();
  const db = openStore(path);
  insertAll(db);
  const before = schema(db);
  db.close();

  const reopened = openStore(path);
  assert.equal(pragma(reopened, 'user_version'), MIGRATIONS.length);
  assert.deepEqual(schema(reopened), before);
  for (const table of TABLES) assert.deepEqual(rows(reopened, table), fixture[table], table);
  reopened.close();
});

test('a store from a newer build is refused and left as it was', () => {
  const path = storePath();
  openStore(path).close();
  const db = openStore(path);
  db.exec('PRAGMA journal_mode = DELETE');
  db.exec(`PRAGMA user_version = ${MIGRATIONS.length + 1}`);
  db.close();

  assert.throws(() => openStore(path), /not one this build knows/);
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  const raw = new DatabaseSync(path);
  assert.equal(pragma(raw, 'journal_mode'), 'delete');
  assert.equal(pragma(raw, 'user_version'), MIGRATIONS.length + 1);
  raw.close();
});

test('a store with a negative version is refused', () => {
  const path = storePath();
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  const raw = new DatabaseSync(path);
  raw.exec('PRAGMA user_version = -1');
  raw.close();
  assert.throws(() => openStore(path), /not one this build knows/);
});

test('a store that cannot run in WAL mode is refused', () => {
  assert.throws(() => openStore(':memory:'), /needs WAL mode/);
});

test('an impossible day is refused', () => {
  const db = openStore(storePath());
  const hint = fixture.hint?.[0] ?? {};
  for (const day of ['2026-02-30', '2026-13-01', '2026-1-5', '20260101']) {
    assert.throws(() => insert(db, 'hint', { ...hint, day }), /CHECK constraint failed/, day);
  }
  db.close();
});

test('a migration that ends its own transaction keeps its original error', () => {
  const db = openStore(storePath());
  assert.throws(() => migrate(db, [...MIGRATIONS, 'COMMIT; SELECT * FROM missing;']), /no such table: missing/);
  db.close();
});

test('a failing migration leaves the version and the schema unchanged', () => {
  const db = openStore(storePath());
  const before = schema(db);
  assert.throws(() => migrate(db, [...MIGRATIONS, 'CREATE TABLE extra (x INTEGER) STRICT; SELECT * FROM missing;']));
  assert.equal(pragma(db, 'user_version'), MIGRATIONS.length);
  assert.deepEqual(schema(db), before);
  assert.equal(db.isTransaction, false);
  db.close();
});

test('a device or firmware change starts a new baseline segment', () => {
  const db = openStore(storePath());
  const day = 86_400_000;
  const start = 1_767_225_600_000;
  const seen = (device: string, firmware: string, days: number) =>
    recordSource(db, { vendor: 'garmin', device, firmware, atMs: start + days * day });

  const first = seen('Test Watch 1', '1.00', 0);
  assert.equal(seen('Test Watch 1', '1.00', 1), first, 'same device and firmware stays in the segment');
  const firmware = seen('Test Watch 1', '1.01', 2);
  assert.notEqual(firmware, first, 'a firmware change starts a segment');
  const device = seen('Test Watch 2', '1.01', 3);
  assert.notEqual(device, firmware, 'a device change starts a segment');
  const back = seen('Test Watch 1', '1.01', 4);
  assert.ok(![first, firmware, device].includes(back), 'a change back starts a segment too');
  assert.equal(seen('Test Watch 1', '1.00', 1), first, 'an observation inside a segment finds it');
  const sameInstant = seen('Test Watch 1', '1.02', 4);
  assert.notEqual(sameInstant, back, 'a change seen at the same instant starts a segment');
  assert.equal(seen('Test Watch 1', '1.02', 4), sameInstant, 'and stays the current one');
  const otherDevice = seen('Test Watch 2', '1.02', 4);
  const backAgain = seen('Test Watch 1', '1.02', 4);
  assert.ok(![sameInstant, otherDevice].includes(backAgain), 'a change back at the same instant starts a segment');
  for (const atMs of [start + 0.5, Number.POSITIVE_INFINITY, start / 1000]) {
    assert.throws(
      () => recordSource(db, { vendor: 'garmin', device: 'Test Watch 1', firmware: '1.02', atMs }),
      RangeError,
    );
  }
  db.close();
});
