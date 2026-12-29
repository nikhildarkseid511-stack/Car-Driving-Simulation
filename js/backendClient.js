/**
 * backendClient.js
 * Integrates the JavaScript simulator with:
 * 1) Java Scoring Engine HTTP API (default http://localhost:8081/api/evaluate)
 *    with optional PHP->Java bridge fallback (./php/evaluate.php)
 * 2) PHP Backend API (./php/api.php) for saving scores, statistics, and leaderboard
 * Gracefully falls back to local computation / localStorage when servers are offline
 * so the game remains 100% playable while reporting live connection status.
 */

const JAVA_BASE_URL = 'http://localhost:8081';
const PHP_API_URL = './php/api.php';
const PHP_JAVA_BRIDGE_URL = './php/evaluate.php';
const LOCAL_SCORES_KEY = 'rmds_local_leaderboard_v1';

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 2200) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { ...options, signal: controller.signal });
        const text = await res.text();
        // Guard against static servers serving raw .php source code
        if (text.trimStart().startsWith('<?php')) {
            throw new Error('PHP source returned unexecuted (no PHP server running)');
        }
        const data = JSON.parse(text);
        if (!res.ok) {
            throw new Error(data.error || `HTTP ${res.status}`);
        }
        return data;
    } finally {
        clearTimeout(timer);
    }
}

export class BackendClient {
    constructor() {
        this.javaOnline = false;
        this.phpOnline = false;
        this.phpStorageMode = 'Local Fallback';
    }

    async checkHealth() {
        const [javaOk, phpInfo] = await Promise.all([
            fetchJsonWithTimeout(`${JAVA_BASE_URL}/api/health`, {}, 1400)
                .then(d => Boolean(d && d.status === 'ok'))
                .catch(() => false),
            fetchJsonWithTimeout(`${PHP_API_URL}?action=health`, {}, 1400)
                .catch(() => null)
        ]);

        this.javaOnline = javaOk;
        this.phpOnline = Boolean(phpInfo && phpInfo.status === 'ok');
        this.phpStorageMode = phpInfo?.storage || 'Local Fallback';

        return {
            javaOnline: this.javaOnline,
            phpOnline: this.phpOnline,
            phpStorageMode: this.phpStorageMode
        };
    }

    /**
     * Evaluates mission outcome via Java ScoringServer (or PHP->Java bridge, or JS parity fallback).
     */
    async evaluateMission(telemetry, scoringConfig, missionConfig) {
        const payload = {
            centerOffsetMeters: Number(telemetry.centerOffsetMeters.toFixed(4)),
            headingErrorDeg: Number(telemetry.headingErrorDeg.toFixed(3)),
            collisions: telemetry.collisions,
            elapsedSeconds: Number(telemetry.elapsedSeconds.toFixed(2)),
            timedOut: Boolean(telemetry.timedOut),
            maxCenterOffsetMeters: missionConfig.tolerances.maxCenterOffsetMeters,
            maxHeadingErrorDeg: missionConfig.tolerances.maxHeadingErrorDeg,
            baseScore: scoringConfig.parameters.baseScore,
            positionWeight: scoringConfig.parameters.positionWeight,
            angleWeight: scoringConfig.parameters.angleWeight,
            timeBonusMax: scoringConfig.parameters.timeBonusMax,
            parTimeSeconds: scoringConfig.parameters.parTimeSeconds,
            collisionPenalty: scoringConfig.parameters.collisionPenalty,
            maxAllowedCollisions: scoringConfig.parameters.maxAllowedCollisions,
            minPassScore: scoringConfig.parameters.minPassScore
        };

        // 1. Direct Java HTTP Scoring API
        try {
            const res = await fetchJsonWithTimeout(`${JAVA_BASE_URL}/api/evaluate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            this.javaOnline = true;
            return { ...res, evaluatedBy: 'Java ScoringEngine (HTTP :8081)' };
        } catch (_) {
            this.javaOnline = false;
        }

        // 2. PHP -> Java CLI/HTTP bridge
        try {
            const res = await fetchJsonWithTimeout(PHP_JAVA_BRIDGE_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res && typeof res.finalScore === 'number') {
                return { ...res, evaluatedBy: res.evaluatedBy || 'Java ScoringEngine (via PHP Bridge)' };
            }
        } catch (_) {
            // Fall through to deterministic browser mirror
        }

        // 3. Deterministic Browser Parity Fallback (mirrors ScoringEngine.java formulas)
        return this._evaluateLocally(payload, scoringConfig.grades);
    }

    _evaluateLocally(p, grades) {
        const posRatio = Math.max(0, 1 - (p.centerOffsetMeters / Math.max(0.01, p.maxCenterOffsetMeters)));
        const angRatio = Math.max(0, 1 - (p.headingErrorDeg / Math.max(0.1, p.maxHeadingErrorDeg)));
        const accuracyRatio = posRatio * p.positionWeight + angRatio * p.angleWeight;
        const accuracyPercent = Math.round(Math.max(0, Math.min(100, accuracyRatio * 100)) * 10) / 10;

        const baseEarned = Math.round(p.baseScore * accuracyRatio);
        let timeBonus = 0;
        if (!p.timedOut && p.elapsedSeconds <= p.parTimeSeconds) {
            timeBonus = Math.round(p.timeBonusMax * (1 - p.elapsedSeconds / Math.max(1, p.parTimeSeconds) * 0.5));
        } else if (!p.timedOut) {
            const overtime = p.elapsedSeconds - p.parTimeSeconds;
            timeBonus = Math.max(0, Math.round(p.timeBonusMax * 0.5 - overtime * 3));
        }

        const collisionDeduction = p.collisions * p.collisionPenalty;
        const finalScore = p.timedOut ? 0 : Math.max(0, baseEarned + timeBonus - collisionDeduction);

        const withinTolerance =
            !p.timedOut &&
            p.centerOffsetMeters <= p.maxCenterOffsetMeters &&
            p.headingErrorDeg <= p.maxHeadingErrorDeg &&
            p.collisions <= p.maxAllowedCollisions;

        const missionPassed = withinTolerance && finalScore >= p.minPassScore;

        let grade = 'F';
        let gradeLabel = 'Needs Practice';
        if (missionPassed) {
            const sorted = [...grades].sort((a, b) => b.minScore - a.minScore);
            for (const g of sorted) {
                if (finalScore >= g.minScore) {
                    grade = g.letter;
                    gradeLabel = g.label;
                    break;
                }
            }
        }

        let failureReason = '';
        if (!missionPassed) {
            if (p.timedOut) failureReason = 'Mission timer expired before parking.';
            else if (p.collisions > p.maxAllowedCollisions) failureReason = 'Exceeded maximum allowed collisions.';
            else if (!withinTolerance) failureReason = 'Vehicle was outside bay alignment tolerances.';
            else failureReason = 'Score fell below minimum passing threshold.';
        }

        return {
            accuracyPercent,
            baseEarned,
            timeBonus,
            collisionDeduction,
            finalScore,
            missionPassed,
            grade,
            gradeLabel,
            failureReason,
            evaluatedBy: 'Browser Scoring Mirror (Java server offline)'
        };
    }

    async submitScore(record) {
        try {
            const res = await fetchJsonWithTimeout(`${PHP_API_URL}?action=submit_score`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(record)
            });
            this.phpOnline = true;
            this.phpStorageMode = res.storage || this.phpStorageMode;
            return { ok: true, storage: this.phpStorageMode, id: res.id };
        } catch (_) {
            this.phpOnline = false;
            this._saveLocalScore(record);
            return { ok: false, storage: 'Browser LocalStorage (PHP server offline)' };
        }
    }

    async getLeaderboard(limit = 10) {
        try {
            const res = await fetchJsonWithTimeout(`${PHP_API_URL}?action=leaderboard&limit=${limit}`);
            this.phpOnline = true;
            this.phpStorageMode = res.storage || this.phpStorageMode;
            return {
                entries: res.leaderboard || [],
                stats: res.stats || null,
                storage: this.phpStorageMode
            };
        } catch (_) {
            this.phpOnline = false;
            return this._loadLocalLeaderboard(limit);
        }
    }

    _saveLocalScore(record) {
        const list = this._readLocalRaw();
        list.push({
            ...record,
            created_at: new Date().toISOString().replace('T', ' ').slice(0, 19)
        });
        list.sort((a, b) => b.score - a.score || a.elapsed_seconds - b.elapsed_seconds);
        localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(list.slice(0, 30)));
    }

    _readLocalRaw() {
        try {
            const raw = localStorage.getItem(LOCAL_SCORES_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) {
            // ignore
        }
        return [
            { player_name: 'Aarav S.', score: 1125, accuracy_percent: 94.2, collisions: 0, elapsed_seconds: 29.4, grade: 'S', created_at: '2026-12-28 10:15:00' },
            { player_name: 'Diya M.', score: 1010, accuracy_percent: 88.5, collisions: 0, elapsed_seconds: 38.1, grade: 'A', created_at: '2026-12-28 11:20:00' },
            { player_name: 'Rohan K.', score: 840, accuracy_percent: 81.0, collisions: 1, elapsed_seconds: 44.8, grade: 'B', created_at: '2026-12-28 14:05:00' }
        ];
    }

    _loadLocalLeaderboard(limit) {
        const list = this._readLocalRaw().slice(0, limit);
        const totalRuns = list.length;
        const avgScore = totalRuns ? Math.round(list.reduce((s, r) => s + r.score, 0) / totalRuns) : 0;
        const bestScore = totalRuns ? Math.max(...list.map(r => r.score)) : 0;
        return {
            entries: list,
            stats: {
                total_runs: totalRuns,
                passed_runs: list.filter(r => r.score >= 500).length,
                average_score: avgScore,
                best_score: bestScore
            },
            storage: 'Browser LocalStorage (PHP server offline)'
        };
    }
}
