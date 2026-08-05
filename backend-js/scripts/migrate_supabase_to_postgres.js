/**
 * One-time data migration: pulls every row out of Supabase and inserts it
 * into the local Postgres database (schema: postgres_schema.sql).
 *
 * Usage: node scripts/migrate_supabase_to_postgres.js
 * Reads SUPABASE_URL / SUPABASE_ANON_KEY from backend-js/.env (source) and
 * connects to local Postgres via PG* env vars / defaults (destination).
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const { createClient } = require('@supabase/supabase-js');
const { Pool } = require('pg');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('Missing SUPABASE_URL / SUPABASE_ANON_KEY in backend-js/.env — nothing to migrate from.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const pg = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT ? parseInt(process.env.PGPORT) : 5432,
  database: process.env.PGDATABASE || 'check_db',
  user: process.env.PGUSER || undefined,
  password: process.env.PGPASSWORD || undefined,
});

const PAGE_SIZE = 1000; // PostgREST's default/max rows-per-request cap

async function fetchAll(table) {
  const rows = [];
  let from = 0;
  while (true) {
    const { data, error } = await supabase.from(table).select('*').range(from, from + PAGE_SIZE - 1);
    if (error) {
      console.warn(`  ⚠️  Could not read '${table}' from Supabase: ${error.message}`);
      return rows;
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return rows;
}

async function migrateTable(table, rows, columns, conflictCol = 'id', jsonbCols = []) {
  if (rows.length === 0) {
    console.log(`  ${table}: 0 rows (nothing to migrate)`);
    return;
  }
  const colList = columns.join(', ');
  const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
  const updateSet = columns.filter(c => c !== conflictCol).map(c => `${c} = EXCLUDED.${c}`).join(', ');

  let inserted = 0;
  for (const row of rows) {
    const values = columns.map(c => {
      const v = row[c];
      if (v === undefined) return null;
      // jsonb columns must arrive as a JSON string — the pg driver sends JS
      // primitives (bare true/false/numbers) using their native wire type,
      // which postgres then rejects as invalid JSON text for a jsonb column.
      if (jsonbCols.includes(c) && v !== null) return JSON.stringify(v);
      return v;
    });
    try {
      await pg.query(
        `INSERT INTO ${table} (${colList}) VALUES (${placeholders})
         ON CONFLICT (${conflictCol}) DO UPDATE SET ${updateSet}`,
        values
      );
      inserted++;
    } catch (e) {
      console.warn(`  ⚠️  Failed to insert row ${row.id} into ${table}: ${e.message}`);
    }
  }
  console.log(`  ${table}: ${inserted}/${rows.length} rows migrated`);
}

async function main() {
  console.log('🔄 Migrating data from Supabase → local Postgres (check_db)\n');

  console.log('Fetching from Supabase...');
  const [messages, scans, channels, alerts, feedback, systemConfig, threatGenomes, threatFamilies, threatMutations] = await Promise.all([
    fetchAll('messages'),
    fetchAll('scans'),
    fetchAll('channels'),
    fetchAll('alerts'),
    fetchAll('feedback'),
    fetchAll('system_config'),
    fetchAll('threat_genomes'),
    fetchAll('threat_families'),
    fetchAll('threat_mutations'),
  ]);

  console.log('\nInserting into local Postgres (respecting FK order)...');

  // Independent / parent tables first
  await migrateTable('messages', messages, ['id', 'channel', 'message', 'source_type', 'metadata', 'timestamp', 'created_at'], 'id', ['metadata']);
  await migrateTable('channels', channels, ['id', 'name', 'type', 'enabled', 'last_sync', 'message_count', 'created_at']);
  await migrateTable('system_config', systemConfig, ['id', 'key', 'value', 'updated_at'], 'key', ['value']);
  await migrateTable('threat_families', threatFamilies, ['id', 'family_id', 'label', 'patient_zero_id', 'member_count', 'avg_risk', 'platforms', 'first_seen', 'last_seen', 'created_at']);

  // Depends on messages
  await migrateTable('scans', scans, ['id', 'message_id', 'risk_score', 'verdict', 'category', 'emotions', 'entities', 'topics', 'legal_analysis', 'ai_response', 'model_used', 'processing_time_ms', 'created_at'], 'id', ['emotions', 'entities', 'legal_analysis', 'ai_response']);

  // Depend on scans
  await migrateTable('alerts', alerts, ['id', 'scan_id', 'severity', 'message', 'acknowledged', 'acknowledged_by', 'acknowledged_at', 'created_at']);
  await migrateTable('feedback', feedback, ['id', 'scan_id', 'user_id', 'original_verdict', 'correct_verdict', 'is_correct', 'notes', 'created_at']);
  await migrateTable('threat_genomes', threatGenomes, ['id', 'genome_id', 'scan_id', 'dna_string', 'feature_vector', 'channel', 'risk_score', 'family_id', 'created_at']);

  // Depends on threat_families
  await migrateTable('threat_mutations', threatMutations, ['id', 'family_id', 'from_genome', 'to_genome', 'mutation_type', 'description', 'detected_at']);

  await pg.end();
  console.log('\n✅ Migration complete.');
}

main().catch(e => {
  console.error('Migration failed:', e);
  process.exit(1);
});
