-- =============================================================
-- C.H.E.C.K. SUPABASE SCHEMA
-- Run this SQL in your Supabase SQL Editor
-- =============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================
-- MESSAGES TABLE - Stores raw intercepted messages
-- =============================================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  channel TEXT NOT NULL,
  message TEXT NOT NULL,
  source_type TEXT DEFAULT 'telegram', -- telegram, rss, web, manual
  metadata JSONB DEFAULT '{}',
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(channel, message)
);

-- =============================================================
-- SCANS TABLE - Stores analysis results for each message
-- =============================================================
CREATE TABLE IF NOT EXISTS scans (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
  risk_score REAL DEFAULT 0,
  verdict TEXT DEFAULT 'Safe',
  category TEXT, -- Violence, Scam, Propaganda, etc.
  emotions JSONB DEFAULT '{}',
  entities JSONB DEFAULT '{}',
  topics TEXT[],
  legal_analysis JSONB DEFAULT '{}',
  ai_response JSONB DEFAULT '{}',
  model_used TEXT DEFAULT 'NEXUS-9',
  processing_time_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- CHANNELS TABLE - Monitored Telegram/RSS channels
-- =============================================================
CREATE TABLE IF NOT EXISTS channels (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  type TEXT DEFAULT 'telegram', -- telegram, rss, web
  enabled BOOLEAN DEFAULT true,
  last_sync TIMESTAMPTZ,
  message_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- FEEDBACK TABLE - User corrections for model training
-- =============================================================
CREATE TABLE IF NOT EXISTS feedback (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  original_verdict TEXT,
  correct_verdict TEXT,
  is_correct BOOLEAN,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- SYSTEM_CONFIG TABLE - Application configuration
-- =============================================================
CREATE TABLE IF NOT EXISTS system_config (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default config
INSERT INTO system_config (key, value) VALUES 
  ('sensitivity', '0.8'),
  ('auto_ban', 'true'),
  ('deep_scan', 'false'),
  ('model', '"NEXUS-9"'),
  ('active_agents', '["prosecutor", "judge", "profiler", "sentinel"]')
ON CONFLICT (key) DO NOTHING;

-- =============================================================
-- ALERTS TABLE - High-priority threat alerts
-- =============================================================
CREATE TABLE IF NOT EXISTS alerts (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
  severity TEXT DEFAULT 'high', -- critical, high, medium
  message TEXT,
  acknowledged BOOLEAN DEFAULT false,
  acknowledged_by UUID REFERENCES auth.users(id),
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================
-- INDEXES FOR PERFORMANCE
-- =============================================================
CREATE INDEX IF NOT EXISTS idx_scans_risk ON scans(risk_score);
CREATE INDEX IF NOT EXISTS idx_scans_verdict ON scans(verdict);
CREATE INDEX IF NOT EXISTS idx_scans_created ON scans(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages(channel);
CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity);
CREATE INDEX IF NOT EXISTS idx_alerts_unacked ON alerts(acknowledged) WHERE acknowledged = false;

-- =============================================================
-- ROW LEVEL SECURITY (Optional - Enable if using Supabase Auth)
-- =============================================================
-- ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all data
-- CREATE POLICY "Allow read access" ON messages FOR SELECT TO authenticated USING (true);
-- CREATE POLICY "Allow read access" ON scans FOR SELECT TO authenticated USING (true);

-- =============================================================
-- VIEWS FOR DASHBOARD
-- =============================================================
CREATE OR REPLACE VIEW dashboard_stats AS
SELECT 
  (SELECT COUNT(*) FROM messages) as total_messages,
  (SELECT COUNT(*) FROM scans) as total_scans,
  (SELECT COUNT(*) FROM scans WHERE risk_score > 0.7) as critical_threats,
  (SELECT COUNT(*) FROM scans WHERE risk_score > 0.5 AND risk_score <= 0.7) as high_risk,
  (SELECT COUNT(*) FROM scans WHERE risk_score > 0.3 AND risk_score <= 0.5) as moderate_risk,
  (SELECT COUNT(*) FROM scans WHERE risk_score <= 0.3) as safe,
  (SELECT AVG(risk_score) FROM scans) as average_risk,
  (SELECT COUNT(*) FROM channels WHERE enabled = true) as active_channels;

-- =============================================================
-- FUNCTIONS
-- =============================================================

-- Function to get hourly scan counts for timeline
CREATE OR REPLACE FUNCTION get_timeline(hours_back INT DEFAULT 24)
RETURNS TABLE (
  hour TIMESTAMPTZ,
  total BIGINT,
  critical BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    date_trunc('hour', s.created_at) as hour,
    COUNT(*) as total,
    COUNT(*) FILTER (WHERE s.risk_score > 0.7) as critical
  FROM scans s
  WHERE s.created_at > NOW() - (hours_back || ' hours')::INTERVAL
  GROUP BY date_trunc('hour', s.created_at)
  ORDER BY hour DESC;
END;
$$ LANGUAGE plpgsql;
