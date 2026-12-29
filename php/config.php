<?php
/**
 * config.php
 * Central configuration for PHP backend, MySQL PDO, JSON fallback storage,
 * and Java ScoringServer integration.
 */

return [
    'db' => [
        'enabled'  => true, // Automatically falls back to JSON if MySQL is unreachable
        'host'     => getenv('RMDS_DB_HOST') ?: '127.0.0.1',
        'port'     => getenv('RMDS_DB_PORT') ?: '3306',
        'name'     => getenv('RMDS_DB_NAME') ?: 'driving_simulator',
        'user'     => getenv('RMDS_DB_USER') ?: 'root',
        'password' => getenv('RMDS_DB_PASS') ?: '',
        'charset'  => 'utf8mb4',
    ],
    'storage' => [
        'leaderboard_file' => __DIR__ . '/storage/leaderboard.json',
        'stats_file'       => __DIR__ . '/storage/stats.json',
    ],
    'java' => [
        'http_url'    => 'http://localhost:8081/api/evaluate',
        'classes_dir' => realpath(__DIR__ . '/../java/out') ?: (__DIR__ . '/../java/out'),
    ],
];
