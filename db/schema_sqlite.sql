-- Expresar SQLite Database Schema

CREATE TABLE IF NOT EXISTS system_preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    system_name TEXT NOT NULL DEFAULT 'Expresar AI Console',
    default_voice TEXT NOT NULL DEFAULT 'Emily',
    ai_model TEXT NOT NULL DEFAULT 'Deepgram',
    profile_retention TEXT NOT NULL DEFAULT '90 Days',
    sample_retention TEXT NOT NULL DEFAULT '90 Days'
);

CREATE TABLE IF NOT EXISTS voice_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    voice_status TEXT NOT NULL DEFAULT 'Empty',
    output_preference TEXT NOT NULL DEFAULT 'Text',
    language_preference TEXT NOT NULL DEFAULT 'English (US)',
    image_path TEXT,
    voice_sample_path TEXT,
    voice_embedding TEXT, -- JSON array of floats for speaker footprint
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed default preferences if not exists
INSERT INTO system_preferences (id, system_name, default_voice, ai_model, profile_retention, sample_retention)
SELECT 1, 'Expresar AI Console', 'Emily', 'Deepgram', '90 Days', '90 Days'
WHERE NOT EXISTS (SELECT 1 FROM system_preferences WHERE id = 1);
