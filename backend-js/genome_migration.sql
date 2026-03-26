-- =============================================================
-- THREAT DNA GENOME MAPPER - Database Migration
-- Run this SQL in your Supabase SQL Editor
-- =============================================================

-- Threat Genomes table - stores encoded threat genomes
CREATE TABLE IF NOT EXISTS threat_genomes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  genome_id TEXT UNIQUE NOT NULL,
  scan_id UUID REFERENCES scans(id) ON DELETE SET NULL,
  dna_string TEXT NOT NULL,
  feature_vector REAL[],
  channel TEXT,
  risk_score REAL DEFAULT 0,
  family_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Threat Families table - stores detected threat families/clades
CREATE TABLE IF NOT EXISTS threat_families (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  family_id TEXT UNIQUE NOT NULL,
  label TEXT,
  patient_zero_id TEXT,
  member_count INTEGER DEFAULT 0,
  avg_risk REAL DEFAULT 0,
  platforms TEXT[],
  first_seen TIMESTAMPTZ,
  last_seen TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Threat Mutations table - tracks evolutionary changes
CREATE TABLE IF NOT EXISTS threat_mutations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  family_id TEXT REFERENCES threat_families(family_id) ON DELETE CASCADE,
  from_genome TEXT NOT NULL,
  to_genome TEXT NOT NULL,
  mutation_type TEXT NOT NULL,
  description TEXT,
  detected_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_genomes_family ON threat_genomes(family_id);
CREATE INDEX IF NOT EXISTS idx_genomes_channel ON threat_genomes(channel);
CREATE INDEX IF NOT EXISTS idx_genomes_risk ON threat_genomes(risk_score);
CREATE INDEX IF NOT EXISTS idx_genomes_created ON threat_genomes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mutations_family ON threat_mutations(family_id);
CREATE INDEX IF NOT EXISTS idx_mutations_type ON threat_mutations(mutation_type);
