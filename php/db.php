<?php
/**
 * db.php
 * Database access layer supporting MySQL (PDO with prepared statements)
 * and automatic JSON file fallback when MySQL is unavailable.
 */

class SimulatorStorage {
    private array $config;
    private ?PDO $pdo = null;
    private string $mode = 'JSON Fallback';

    public function __construct(array $config) {
        $this->config = $config;
        $this->connectIfEnabled();
    }

    private function connectIfEnabled(): void {
        if (empty($this->config['db']['enabled']) || !extension_loaded('pdo_mysql')) {
            return;
        }

        $db = $this->config['db'];
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=%s',
            $db['host'],
            $db['port'],
            $db['name'],
            $db['charset']
        );

        try {
            $this->pdo = new PDO($dsn, $db['user'], $db['password'], [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
                PDO::ATTR_TIMEOUT            => 2,
            ]);
            $this->mode = 'MySQL (PDO)';
        } catch (Throwable $e) {
            // Gracefully fall back to JSON file storage
            $this->pdo = null;
            $this->mode = 'PHP JSON Fallback';
        }
    }

    public function getMode(): string {
        return $this->mode;
    }

    public function saveScore(array $record): array {
        if ($this->pdo !== null) {
            return $this->saveScoreMySql($record);
        }
        return $this->saveScoreJson($record);
    }

    public function getLeaderboard(int $limit = 10): array {
        $limit = max(1, min(50, $limit));
        if ($this->pdo !== null) {
            return $this->getLeaderboardMySql($limit);
        }
        return $this->getLeaderboardJson($limit);
    }

    public function getStats(): array {
        if ($this->pdo !== null) {
            return $this->getStatsMySql();
        }
        return $this->getStatsJson();
    }

    private function saveScoreMySql(array $r): array {
        $this->pdo->beginTransaction();
        try {
            // Upsert player using prepared statement
            $stmtPlayer = $this->pdo->prepare(
                'INSERT INTO players (player_name, best_score, total_runs)
                 VALUES (:name, :score, 1)
                 ON DUPLICATE KEY UPDATE
                    best_score = GREATEST(best_score, VALUES(best_score)),
                    total_runs = total_runs + 1'
            );
            $stmtPlayer->execute([
                ':name'  => $r['player_name'],
                ':score' => $r['score'],
            ]);

            $stmtId = $this->pdo->prepare('SELECT player_id FROM players WHERE player_name = :name');
            $stmtId->execute([':name' => $r['player_name']]);
            $playerId = (int) $stmtId->fetchColumn();

            $stmtSession = $this->pdo->prepare(
                'INSERT INTO game_sessions (
                    player_id, vehicle_name, score, accuracy_percent,
                    center_offset_meters, heading_error_deg, collisions,
                    elapsed_seconds, grade, mission_passed
                 ) VALUES (
                    :player_id, :vehicle_name, :score, :accuracy_percent,
                    :center_offset_meters, :heading_error_deg, :collisions,
                    :elapsed_seconds, :grade, :mission_passed
                 )'
            );
            $stmtSession->execute([
                ':player_id'            => $playerId,
                ':vehicle_name'         => $r['vehicle_name'],
                ':score'                => $r['score'],
                ':accuracy_percent'     => $r['accuracy_percent'],
                ':center_offset_meters' => $r['center_offset_meters'],
                ':heading_error_deg'    => $r['heading_error_deg'],
                ':collisions'           => $r['collisions'],
                ':elapsed_seconds'      => $r['elapsed_seconds'],
                ':grade'                => $r['grade'],
                ':mission_passed'       => $r['mission_passed'] ? 1 : 0,
            ]);

            $insertId = (int) $this->pdo->lastInsertId();
            $this->pdo->commit();
            return ['id' => $insertId];
        } catch (Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }

    private function getLeaderboardMySql(int $limit): array {
        $stmt = $this->pdo->prepare(
            'SELECT p.player_name, gs.score, gs.accuracy_percent, gs.collisions,
                    gs.elapsed_seconds, gs.grade, gs.mission_passed, gs.created_at
             FROM game_sessions gs
             INNER JOIN players p ON p.player_id = gs.player_id
             ORDER BY gs.score DESC, gs.elapsed_seconds ASC
             LIMIT :lim'
        );
        $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    private function getStatsMySql(): array {
        $stmt = $this->pdo->query(
            'SELECT
                COUNT(*) AS total_runs,
                COALESCE(SUM(mission_passed), 0) AS passed_runs,
                COALESCE(ROUND(AVG(score)), 0) AS average_score,
                COALESCE(MAX(score), 0) AS best_score
             FROM game_sessions'
        );
        $row = $stmt->fetch();
        return [
            'total_runs'    => (int) ($row['total_runs'] ?? 0),
            'passed_runs'   => (int) ($row['passed_runs'] ?? 0),
            'average_score' => (int) ($row['average_score'] ?? 0),
            'best_score'    => (int) ($row['best_score'] ?? 0),
        ];
    }

    private function saveScoreJson(array $r): array {
        $lbFile = $this->config['storage']['leaderboard_file'];
        $statsFile = $this->config['storage']['stats_file'];

        $entries = $this->readJsonArray($lbFile);
        $id = count($entries) + 1;
        $entries[] = [
            'id'                   => $id,
            'player_name'          => $r['player_name'],
            'vehicle_name'         => $r['vehicle_name'],
            'score'                => $r['score'],
            'accuracy_percent'     => $r['accuracy_percent'],
            'center_offset_meters' => $r['center_offset_meters'],
            'heading_error_deg'    => $r['heading_error_deg'],
            'collisions'           => $r['collisions'],
            'elapsed_seconds'      => $r['elapsed_seconds'],
            'grade'                => $r['grade'],
            'mission_passed'       => $r['mission_passed'],
            'created_at'           => date('Y-m-d H:i:s'),
        ];

        usort($entries, static function (array $a, array $b): int {
            if ($b['score'] !== $a['score']) {
                return $b['score'] <=> $a['score'];
            }
            return $a['elapsed_seconds'] <=> $b['elapsed_seconds'];
        });
        $entries = array_slice($entries, 0, 100);
        $this->writeJsonFile($lbFile, $entries);

        // Update aggregate stats
        $stats = $this->readJsonArray($statsFile);
        $totalRuns = (int) ($stats['total_runs'] ?? 0) + 1;
        $passedRuns = (int) ($stats['passed_runs'] ?? 0) + ($r['mission_passed'] ? 1 : 0);
        $totalScoreSum = (int) ($stats['total_score_sum'] ?? 0) + $r['score'];
        $bestScore = max((int) ($stats['best_score'] ?? 0), $r['score']);

        $newStats = [
            'total_runs'      => $totalRuns,
            'passed_runs'     => $passedRuns,
            'total_score_sum' => $totalScoreSum,
            'average_score'   => (int) round($totalScoreSum / max(1, $totalRuns)),
            'best_score'      => $bestScore,
        ];
        $this->writeJsonFile($statsFile, $newStats);

        return ['id' => $id];
    }

    private function getLeaderboardJson(int $limit): array {
        $entries = $this->readJsonArray($this->config['storage']['leaderboard_file']);
        return array_slice($entries, 0, $limit);
    }

    private function getStatsJson(): array {
        $stats = $this->readJsonArray($this->config['storage']['stats_file']);
        return [
            'total_runs'    => (int) ($stats['total_runs'] ?? 0),
            'passed_runs'   => (int) ($stats['passed_runs'] ?? 0),
            'average_score' => (int) ($stats['average_score'] ?? 0),
            'best_score'    => (int) ($stats['best_score'] ?? 0),
        ];
    }

    private function readJsonArray(string $path): array {
        if (!file_exists($path)) return [];
        $raw = file_get_contents($path);
        $decoded = json_decode($raw ?: '[]', true);
        return is_array($decoded) ? $decoded : [];
    }

    private function writeJsonFile(string $path, array $data): void {
        $dir = dirname($path);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        file_put_contents($path, json_encode($data, JSON_PRETTY_PRINT), LOCK_EX);
    }
}
