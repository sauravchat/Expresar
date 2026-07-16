-- Expresar MySQL Database Schema

CREATE DATABASE IF NOT EXISTS expresar_db;
USE expresar_db;

CREATE TABLE IF NOT EXISTS system_preferences (
    id INT PRIMARY KEY AUTO_INCREMENT,
    system_name VARCHAR(255) NOT NULL DEFAULT 'Expresar AI Console',
    default_voice VARCHAR(100) NOT NULL DEFAULT 'Emily',
    ai_model VARCHAR(100) NOT NULL DEFAULT 'Deepgram',
    profile_retention VARCHAR(50) NOT NULL DEFAULT '90 Days',
    sample_retention VARCHAR(50) NOT NULL DEFAULT '90 Days'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS voice_profiles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    voice_status VARCHAR(50) NOT NULL DEFAULT 'Empty',
    output_preference VARCHAR(50) NOT NULL DEFAULT 'Text',
    language_preference VARCHAR(100) NOT NULL DEFAULT 'English (US)',
    image_path VARCHAR(500),
    voice_sample_path VARCHAR(500),
    voice_embedding LONGTEXT, -- Stores the JSON array of floats for speaker footprint
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed default preferences if not exists
INSERT INTO system_preferences (id, system_name, default_voice, ai_model, profile_retention, sample_retention)
SELECT 1, 'Expresar AI Console', 'Emily', 'Deepgram', '90 Days', '90 Days'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM system_preferences WHERE id = 1);
