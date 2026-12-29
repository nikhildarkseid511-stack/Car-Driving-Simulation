# Entity-Relationship (ER) Diagram

The MySQL database (`driving_simulator` defined in `php/schema.sql`) uses a normalized two-table design tracking unique drivers (`players`) and individual driving runs (`game_sessions`).

```mermaid
erDiagram
    PLAYERS ||--o{ GAME_SESSIONS : "completes"

    PLAYERS {
        INT player_id PK "AUTO_INCREMENT"
        VARCHAR player_name UK "NOT NULL, max 32 chars"
        INT best_score "DEFAULT 0"
        INT total_runs "DEFAULT 0"
        TIMESTAMP created_at "DEFAULT CURRENT_TIMESTAMP"
    }

    GAME_SESSIONS {
        INT session_id PK "AUTO_INCREMENT"
        INT player_id FK "REFERENCES players(player_id)"
        VARCHAR vehicle_name "DEFAULT Civic Sedan CS-3"
        INT score "NOT NULL"
        DECIMAL accuracy_percent "DECIMAL(5,2)"
        DECIMAL center_offset_meters "DECIMAL(6,3)"
        DECIMAL heading_error_deg "DECIMAL(6,2)"
        INT collisions "DEFAULT 0"
        DECIMAL elapsed_seconds "DECIMAL(7,2)"
        CHAR grade "S, A, B, C, or F"
        TINYINT mission_passed "1 = Pass, 0 = Fail"
        TIMESTAMP created_at "DEFAULT CURRENT_TIMESTAMP"
    }
```

## Schema Highlights
- **Referential Integrity:** `game_sessions.player_id` references `players.player_id` with `ON DELETE CASCADE`.
- **Leaderboard Indexing:** Composite index `idx_leaderboard (score DESC, elapsed_seconds ASC)` accelerates top-driver queries.
- **SQL Injection Prevention:** All queries in `php/db.php` use `PDO::prepare()` with disabled emulation (`PDO::ATTR_EMULATE_PREPARES => false`).
- **Fallback Parity:** When MySQL is offline, `php/db.php` stores the same session attributes in `php/storage/leaderboard.json` and maintains aggregate counters in `php/storage/stats.json`.
