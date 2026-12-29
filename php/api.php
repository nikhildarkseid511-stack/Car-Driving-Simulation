<?php
/**
 * api.php
 * RESTful JSON endpoint for Realistic Mini Driving Simulator.
 * Handles:
 *   GET  ?action=health
 *   GET  ?action=leaderboard&limit=10
 *   GET  ?action=stats
 *   POST ?action=submit_score
 */

header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$config = require __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

$storage = new SimulatorStorage($config);
$action = $_GET['action'] ?? 'health';

function respond(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

function sanitizePlayerName(string $raw): string {
    $clean = trim(strip_tags($raw));
    $clean = preg_replace('/[^\p{L}\p{N}\s._-]/u', '', $clean) ?? '';
    $clean = mb_substr($clean, 0, 24);
    return mb_strlen($clean) >= 2 ? $clean : 'Anonymous Driver';
}

try {
    if ($action === 'health') {
        respond(200, [
            'status'  => 'ok',
            'service' => 'PHP Driving Simulator API',
            'storage' => $storage->getMode(),
        ]);
    }

    if ($action === 'leaderboard') {
        $limit = isset($_GET['limit']) ? (int) $_GET['limit'] : 10;
        respond(200, [
            'status'      => 'ok',
            'storage'     => $storage->getMode(),
            'leaderboard' => $storage->getLeaderboard($limit),
            'stats'       => $storage->getStats(),
        ]);
    }

    if ($action === 'stats') {
        respond(200, [
            'status'  => 'ok',
            'storage' => $storage->getMode(),
            'stats'   => $storage->getStats(),
        ]);
    }

    if ($action === 'submit_score') {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            respond(405, ['error' => 'Method not allowed. Use POST.']);
        }

        $body = file_get_contents('php://input');
        $input = json_decode($body ?: '', true);
        if (!is_array($input)) {
            respond(400, ['error' => 'Invalid JSON payload.']);
        }

        // Strict input validation & range clamping
        $score = filter_var($input['score'] ?? null, FILTER_VALIDATE_INT);
        $collisions = filter_var($input['collisions'] ?? 0, FILTER_VALIDATE_INT);
        $accuracy = filter_var($input['accuracyPercent'] ?? null, FILTER_VALIDATE_FLOAT);
        $elapsed = filter_var($input['elapsedSeconds'] ?? null, FILTER_VALIDATE_FLOAT);

        if ($score === false || $accuracy === false || $elapsed === false || $collisions === false) {
            respond(422, ['error' => 'Missing or invalid numeric score fields.']);
        }

        $grade = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', (string) ($input['grade'] ?? 'C')), 0, 1));
        if (!in_array($grade, ['S', 'A', 'B', 'C', 'F'], true)) {
            $grade = 'C';
        }

        $record = [
            'player_name'          => sanitizePlayerName((string) ($input['playerName'] ?? 'Driver')),
            'vehicle_name'         => substr(trim((string) ($input['vehicleName'] ?? 'Civic Sedan CS-3')), 0, 64),
            'score'                => max(0, min(5000, (int) $score)),
            'accuracy_percent'     => max(0.0, min(100.0, round((float) $accuracy, 2))),
            'center_offset_meters' => max(0.0, min(50.0, round((float) ($input['centerOffsetMeters'] ?? 0), 3))),
            'heading_error_deg'    => max(0.0, min(180.0, round((float) ($input['headingErrorDeg'] ?? 0), 2))),
            'collisions'           => max(0, min(100, (int) $collisions)),
            'elapsed_seconds'      => max(0.1, min(3600.0, round((float) $elapsed, 2))),
            'grade'                => $grade,
            'mission_passed'       => !empty($input['missionPassed']),
        ];

        $saved = $storage->saveScore($record);
        respond(201, [
            'status'  => 'saved',
            'id'      => $saved['id'],
            'storage' => $storage->getMode(),
        ]);
    }

    respond(404, ['error' => 'Unknown API action.']);
} catch (Throwable $e) {
    respond(500, ['error' => 'Server error: ' . $e->getMessage()]);
}
