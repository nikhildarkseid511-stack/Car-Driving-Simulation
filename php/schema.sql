-- MySQL Database Schema for Realistic Mini Driving Simulator
-- Import into MySQL / phpMyAdmin (XAMPP) before enabling MySQL mode.

CREATE DATABASE IF NOT EXISTS driving_simulator
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE driving_simulator;

CREATE TABLE IF NOT EXISTS players (
    player_id INT AUTO_INCREMENT PRIMARY KEY,
    player_name VARCHAR(32) NOT NULL UNIQUE,
    best_score INT NOT NULL DEFAULT 0,
    total_runs INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS game_sessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    player_id INT NOT NULL,
    vehicle_name VARCHAR(64) NOT NULL DEFAULT 'Civic Sedan CS-3',
    score INT NOT NULL,
    accuracy_percent DECIMAL(5,2) NOT NULL,
    center_offset_meters DECIMAL(6,3) NOT NULL DEFAULT 0.000,
    heading_error_deg DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    collisions INT NOT NULL DEFAULT 0,
    elapsed_seconds DECIMAL(7,2) NOT NULL,
    grade CHAR(2) NOT NULL,
    mission_passed TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_leaderboard (score DESC, elapsed_seconds ASC),
    CONSTRAINT fk_session_player
        FOREIGN KEY (player_id) REFERENCES players(player_id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- Optional initial sample rows
INSERT IGNORE INTO players (player_name, best_score, total_runs) VALUES
('Aarav S.', 1125, 1),
('Diya M.', 1010, 1),
('Rohan K.', 840, 1);
