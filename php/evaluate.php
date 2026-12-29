<?php
/**
 * evaluate.php
 * Optional PHP -> Java integration bridge.
 * Attempts to evaluate mission telemetry using:
 *   1) Running Java ScoringServer HTTP endpoint (localhost:8081)
 *   2) Java CLI invocation via proc_open if compiled classes exist
 */

header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Use POST']);
    exit;
}

$config = require __DIR__ . '/config.php';
$rawBody = file_get_contents('php://input') ?: '{}';

// 1. Try Java HTTP ScoringServer
$ctx = stream_context_create([
    'http' => [
        'method'  => 'POST',
        'header'  => "Content-Type: application/json\r\n",
        'content' => $rawBody,
        'timeout' => 2.0,
    ],
]);

$httpResponse = @file_get_contents($config['java']['http_url'], false, $ctx);
if ($httpResponse !== false) {
    $decoded = json_decode($httpResponse, true);
    if (is_array($decoded)) {
        $decoded['evaluatedBy'] = 'Java ScoringServer (via PHP HTTP Bridge)';
        echo json_encode($decoded);
        exit;
    }
}

// 2. Try Java CLI if compiled and java binary is available
$classesDir = $config['java']['classes_dir'];
if (is_dir($classesDir) && function_exists('proc_open')) {
    $cmd = sprintf(
        'java -cp %s com.driving.scoring.ScoringCLI --json %s',
        escapeshellarg($classesDir),
        escapeshellarg($rawBody)
    );
    $descriptors = [
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w'],
    ];
    $proc = @proc_open($cmd, $descriptors, $pipes, dirname(__DIR__));
    if (is_resource($proc)) {
        $stdout = stream_get_contents($pipes[1]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        $exitCode = proc_close($proc);
        if ($exitCode === 0) {
            $decoded = json_decode($stdout ?: '', true);
            if (is_array($decoded)) {
                $decoded['evaluatedBy'] = 'Java ScoringCLI (via PHP proc_open)';
                echo json_encode($decoded);
                exit;
            }
        }
    }
}

http_response_code(503);
echo json_encode(['error' => 'Java ScoringEngine is not running or not compiled.']);
