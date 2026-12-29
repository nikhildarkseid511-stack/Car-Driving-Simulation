/**
 * main.js
 * Entry point for Realistic Mini Driving Simulator.
 * Coordinates XML configuration loading, Three.js WebGL renderer setup,
 * game state machine (menu -> playing -> paused -> complete),
 * keyboard controls, parking validation, Java scoring & PHP persistence.
 */
import * as THREE from '../vendor/three/three.module.js';
import { loadAllXmlConfigs } from './xmlLoader.js';
import { buildWorld } from './world.js';
import { CarController } from './car.js';
import { ChaseCamera } from './camera.js';
import { HudManager } from './hud.js';
import { BackendClient } from './backendClient.js';

function normalizeAngleDeg(deg) {
    let a = ((deg + 180) % 360 + 360) % 360 - 180;
    return Math.abs(a);
}

class DrivingSimulatorApp {
    constructor() {
        this.state = 'loading'; // 'loading' | 'menu' | 'playing' | 'paused' | 'complete'
        this.configs = null;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.worldData = null;
        this.car = null;
        this.chaseCamera = null;
        this.hud = new HudManager();
        this.backend = new BackendClient();

        this.input = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            brake: false
        };

        // Mission run metrics
        this.playerName = 'Student Driver';
        this.elapsedSeconds = 0;
        this.collisions = 0;
        this.waypointReached = false;
        this.holdTimer = 0;
        this.lastFrameTime = performance.now();
        this.menuOrbitAngle = 0;

        this._cacheDom();
        this._bindUiEvents();
        this._bindKeyboardEvents();
    }

    _cacheDom() {
        this.canvasContainer = document.getElementById('canvas-container');
        this.menuScreen = document.getElementById('screen-menu');
        this.hudScreen = document.getElementById('screen-hud');
        this.pauseModal = document.getElementById('modal-pause');
        this.instructionsModal = document.getElementById('modal-instructions');
        this.leaderboardModal = document.getElementById('modal-leaderboard');
        this.xmlModal = document.getElementById('modal-xml');
        this.completeModal = document.getElementById('modal-complete');

        this.playerNameInput = document.getElementById('player-name-input');
        this.menuMetaEl = document.getElementById('menu-xml-meta');
        this.statusJavaEl = document.getElementById('status-java');
        this.statusPhpEl = document.getElementById('status-php');
    }

    _bindUiEvents() {
        document.getElementById('btn-start').addEventListener('click', () => this.startGame());
        document.getElementById('btn-instructions').addEventListener('click', () => this._toggleModal(this.instructionsModal, true));
        document.getElementById('btn-close-instructions').addEventListener('click', () => this._toggleModal(this.instructionsModal, false));
        document.getElementById('btn-leaderboard').addEventListener('click', () => this.openLeaderboard());
        document.getElementById('btn-close-leaderboard').addEventListener('click', () => this._toggleModal(this.leaderboardModal, false));
        document.getElementById('btn-xml-viewer').addEventListener('click', () => this.openXmlViewer());
        document.getElementById('btn-close-xml').addEventListener('click', () => this._toggleModal(this.xmlModal, false));

        // HUD controls
        document.getElementById('btn-hud-pause').addEventListener('click', () => this.togglePause());
        document.getElementById('btn-hud-restart').addEventListener('click', () => this.restartMission());
        document.getElementById('btn-hud-camera').addEventListener('click', () => {
            if (this.chaseCamera) {
                const mode = this.chaseCamera.cycleMode();
                this.hud.setCameraLabel(mode);
            }
        });

        // Pause modal
        document.getElementById('btn-resume').addEventListener('click', () => this.togglePause(false));
        document.getElementById('btn-pause-restart').addEventListener('click', () => {
            this._toggleModal(this.pauseModal, false);
            this.restartMission();
        });
        document.getElementById('btn-pause-menu').addEventListener('click', () => this.returnToMenu());

        // Completion modal
        document.getElementById('btn-complete-restart').addEventListener('click', () => {
            this._toggleModal(this.completeModal, false);
            this.restartMission();
        });
        document.getElementById('btn-complete-leaderboard').addEventListener('click', () => this.openLeaderboard());
        document.getElementById('btn-complete-menu').addEventListener('click', () => this.returnToMenu());
    }

    _bindKeyboardEvents() {
        const updateKey = (code, pressed, event) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) && this.state === 'playing') {
                event.preventDefault();
            }
            switch (code) {
                case 'KeyW':
                case 'ArrowUp':
                    this.input.forward = pressed;
                    break;
                case 'KeyS':
                case 'ArrowDown':
                    this.input.backward = pressed;
                    break;
                case 'KeyA':
                case 'ArrowLeft':
                    this.input.left = pressed;
                    break;
                case 'KeyD':
                case 'ArrowRight':
                    this.input.right = pressed;
                    break;
                case 'Space':
                    this.input.brake = pressed;
                    break;
                default:
                    break;
            }
        };

        window.addEventListener('keydown', (e) => {
            if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

            if ((e.code === 'KeyP' || e.code === 'Escape') && (this.state === 'playing' || this.state === 'paused')) {
                this.togglePause();
                return;
            }
            if (e.code === 'KeyR' && this.state === 'playing') {
                this.restartMission();
                return;
            }
            if (e.code === 'KeyC' && this.state === 'playing' && this.chaseCamera) {
                const mode = this.chaseCamera.cycleMode();
                this.hud.setCameraLabel(mode);
                return;
            }
            updateKey(e.code, true, e);
        });

        window.addEventListener('keyup', (e) => updateKey(e.code, false, e));
        window.addEventListener('blur', () => {
            this.input = { forward: false, backward: false, left: false, right: false, brake: false };
        });
    }

    _toggleModal(el, show) {
        if (!el) return;
        el.classList.toggle('active', show);
    }

    async init() {
        try {
            this.configs = await loadAllXmlConfigs();
            this._initThreeScene();
            this._updateMenuMetadata();
            this._refreshBackendStatus();

            this.state = 'menu';
            this.menuScreen.classList.add('active');
            document.getElementById('loading-banner')?.classList.add('hidden');
            requestAnimationFrame((t) => this._loop(t));
        } catch (err) {
            console.error(err);
            const banner = document.getElementById('loading-banner');
            if (banner) {
                banner.textContent = `Initialization error: ${err.message}. Serve the project via a local HTTP/PHP server.`;
                banner.classList.add('error');
            }
        }
    }

    _initThreeScene() {
        const { vehicle, environment, mission } = this.configs;

        this.scene = new THREE.Scene();

        this.camera = new THREE.PerspectiveCamera(
            vehicle.camera.fov,
            window.innerWidth / window.innerHeight,
            0.2,
            340
        );

        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.06;

        this.canvasContainer.innerHTML = '';
        this.canvasContainer.appendChild(this.renderer.domElement);

        this.worldData = buildWorld(this.scene, environment, mission);
        this.car = new CarController(this.scene, vehicle, mission.spawn);
        this.chaseCamera = new ChaseCamera(this.camera, vehicle.camera);
        this.chaseCamera.reset(this.car);

        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    _updateMenuMetadata() {
        const { vehicle, environment, mission } = this.configs;
        this.menuMetaEl.textContent =
            `${vehicle.metadata.name} (${vehicle.physics.maxSpeedKmh} km/h max) · ${environment.world.name} · Target ${mission.targetBay.bayId}`;
    }

    async _refreshBackendStatus() {
        const health = await this.backend.checkHealth();
        if (this.statusJavaEl) {
            this.statusJavaEl.textContent = health.javaOnline ? 'Java API: Connected' : 'Java API: Offline Fallback';
            this.statusJavaEl.className = `status-pill ${health.javaOnline ? 'online' : 'offline'}`;
        }
        if (this.statusPhpEl) {
            this.statusPhpEl.textContent = health.phpOnline ? `PHP: ${health.phpStorageMode}` : 'PHP: LocalStorage Fallback';
            this.statusPhpEl.className = `status-pill ${health.phpOnline ? 'online' : 'offline'}`;
        }
    }

    startGame() {
        const rawName = (this.playerNameInput.value || '').trim();
        this.playerName = rawName.length >= 2 ? rawName.slice(0, 24) : 'Student Driver';

        this.menuScreen.classList.remove('active');
        this._toggleModal(this.instructionsModal, false);
        this._toggleModal(this.leaderboardModal, false);
        this._toggleModal(this.xmlModal, false);
        this._toggleModal(this.completeModal, false);
        this.hudScreen.classList.add('active');

        this.restartMission();
    }

    restartMission() {
        this.elapsedSeconds = 0;
        this.collisions = 0;
        this.waypointReached = false;
        this.holdTimer = 0;
        this.input = { forward: false, backward: false, left: false, right: false, brake: false };

        this.car.reset();
        this.chaseCamera.reset(this.car);
        this.hud.setCameraLabel(this.chaseCamera.mode);
        this.state = 'playing';
        this.hud.showToast(`Mission Started: Park inside ${this.configs.mission.targetBay.bayId}`, 'info');
    }

    togglePause(forceState = null) {
        if (this.state !== 'playing' && this.state !== 'paused') return;
        const shouldPause = forceState !== null ? forceState : this.state === 'playing';
        this.state = shouldPause ? 'paused' : 'playing';
        this._toggleModal(this.pauseModal, shouldPause);
        if (shouldPause) {
            this.input = { forward: false, backward: false, left: false, right: false, brake: false };
        }
    }

    returnToMenu() {
        this._toggleModal(this.pauseModal, false);
        this._toggleModal(this.completeModal, false);
        this.hudScreen.classList.remove('active');
        this.menuScreen.classList.add('active');
        this.car.reset();
        this.state = 'menu';
        this._refreshBackendStatus();
    }

    _computeLiveEstimate(centerOffset, headingError) {
        const sc = this.configs.scoring.parameters;
        const tol = this.configs.mission.tolerances;
        const posRatio = Math.max(0, 1 - centerOffset / Math.max(0.01, tol.maxCenterOffsetMeters));
        const angRatio = Math.max(0, 1 - headingError / Math.max(0.1, tol.maxHeadingErrorDeg));
        const perfBonus = this.waypointReached ? (posRatio * 200 + angRatio * 100) : 0;
        return Math.max(0, sc.baseScore + perfBonus - this.collisions * sc.collisionPenalty);
    }

    async _finishMission(centerOffset, headingError, timedOut = false) {
        if (this.state === 'complete') return;
        this.state = 'complete';
        this.input = { forward: false, backward: false, left: false, right: false, brake: false };

        const { scoring, mission, vehicle } = this.configs;
        const result = await this.backend.evaluateMission(
            {
                centerOffsetMeters: centerOffset,
                headingErrorDeg: headingError,
                collisions: this.collisions,
                elapsedSeconds: this.elapsedSeconds,
                timedOut
            },
            scoring,
            mission
        );

        const saveRes = await this.backend.submitScore({
            playerName: this.playerName,
            score: result.finalScore,
            accuracyPercent: result.accuracyPercent,
            centerOffsetMeters: Number(centerOffset.toFixed(3)),
            headingErrorDeg: Number(headingError.toFixed(2)),
            collisions: this.collisions,
            elapsedSeconds: Number(this.elapsedSeconds.toFixed(2)),
            grade: result.grade,
            missionPassed: result.missionPassed,
            vehicleName: vehicle.metadata.name
        });

        // Populate Mission Completion Modal
        const titleEl = document.getElementById('complete-title');
        const subtitleEl = document.getElementById('complete-subtitle');
        const gradeEl = document.getElementById('complete-grade');

        titleEl.textContent = result.missionPassed ? 'Parking Mission Complete!' : 'Mission Failed';
        titleEl.className = result.missionPassed ? 'complete-title pass' : 'complete-title fail';
        subtitleEl.textContent = result.missionPassed
            ? `${result.gradeLabel} · Parked cleanly in ${mission.targetBay.bayId}`
            : (result.failureReason || 'Try aligning closer to the center of the bay.');

        gradeEl.textContent = result.grade;
        gradeEl.className = `grade-badge grade-${result.grade.toLowerCase()}`;

        document.getElementById('res-final-score').textContent = String(result.finalScore);
        document.getElementById('res-accuracy').textContent = `${result.accuracyPercent}%`;
        document.getElementById('res-offset').textContent = `${centerOffset.toFixed(2)} m`;
        document.getElementById('res-angle').textContent = `${headingError.toFixed(1)}°`;
        document.getElementById('res-time').textContent = `${this.elapsedSeconds.toFixed(1)} s`;
        document.getElementById('res-collisions').textContent = String(this.collisions);
        document.getElementById('res-time-bonus').textContent = `+${result.timeBonus}`;
        document.getElementById('res-penalty').textContent = `-${result.collisionDeduction}`;
        document.getElementById('res-eval-source').textContent = result.evaluatedBy;
        document.getElementById('res-save-status').textContent = saveRes.ok
            ? `Saved to PHP Backend (${saveRes.storage})`
            : `Saved locally (${saveRes.storage})`;

        this._toggleModal(this.completeModal, true);
        this._refreshBackendStatus();
    }

    async openLeaderboard() {
        this._toggleModal(this.leaderboardModal, true);
        const tbody = document.getElementById('leaderboard-body');
        const statsEl = document.getElementById('leaderboard-stats');
        const sourceEl = document.getElementById('leaderboard-source');
        tbody.innerHTML = '<tr><td colspan="6">Loading leaderboard...</td></tr>';

        const data = await this.backend.getLeaderboard(10);
        sourceEl.textContent = `Source: ${data.storage}`;

        if (data.stats) {
            statsEl.innerHTML = `
                <div class="stat-chip"><span>Total Runs</span><strong>${data.stats.total_runs}</strong></div>
                <div class="stat-chip"><span>Pass Rate</span><strong>${data.stats.total_runs ? Math.round((data.stats.passed_runs / data.stats.total_runs) * 100) : 0}%</strong></div>
                <div class="stat-chip"><span>Avg Score</span><strong>${data.stats.average_score}</strong></div>
                <div class="stat-chip"><span>Best Score</span><strong>${data.stats.best_score}</strong></div>
            `;
        }

        if (!data.entries.length) {
            tbody.innerHTML = '<tr><td colspan="6">No scores recorded yet.</td></tr>';
            return;
        }

        tbody.innerHTML = data.entries.map((row, idx) => `
            <tr>
                <td>#${idx + 1}</td>
                <td>${this._escapeHtml(row.player_name)}</td>
                <td><strong>${row.score}</strong></td>
                <td>${Number(row.accuracy_percent).toFixed(1)}%</td>
                <td>${row.collisions}</td>
                <td><span class="mini-grade grade-${String(row.grade || 'c').toLowerCase()}">${this._escapeHtml(row.grade || '-')}</span></td>
            </tr>
        `).join('');
    }

    openXmlViewer() {
        if (!this.configs) return;
        const container = document.getElementById('xml-summary-grid');
        const { vehicle, environment, mission, scoring } = this.configs;
        container.innerHTML = `
            <div class="xml-card">
                <h4>vehicle.xml</h4>
                <ul>
                    <li>Model: <strong>${this._escapeHtml(vehicle.metadata.name)}</strong></li>
                    <li>Dimensions: <strong>${vehicle.dimensions.length}m × ${vehicle.dimensions.width}m</strong></li>
                    <li>Max Speed: <strong>${vehicle.physics.maxSpeedKmh} km/h</strong></li>
                    <li>Max Steer: <strong>${vehicle.physics.maxSteerAngleDeg}°</strong></li>
                    <li>Body Color: <strong>${vehicle.appearance.bodyColor}</strong></li>
                </ul>
            </div>
            <div class="xml-card">
                <h4>environment.xml</h4>
                <ul>
                    <li>District: <strong>${this._escapeHtml(environment.world.name)}</strong></li>
                    <li>Roads: <strong>${environment.roads.length} segments</strong></li>
                    <li>Buildings: <strong>${environment.buildings.length} structures</strong></li>
                    <li>Trees / Lights: <strong>${environment.trees.length} / ${environment.streetlights.length}</strong></li>
                    <li>Shadow Map: <strong>${environment.atmosphere.shadowMapSize}px</strong></li>
                </ul>
            </div>
            <div class="xml-card">
                <h4>mission.xml</h4>
                <ul>
                    <li>Mission: <strong>${this._escapeHtml(mission.title)}</strong></li>
                    <li>Target Bay: <strong>${mission.targetBay.bayId}</strong></li>
                    <li>Center Tolerance: <strong>±${mission.tolerances.maxCenterOffsetMeters} m</strong></li>
                    <li>Angle Tolerance: <strong>±${mission.tolerances.maxHeadingErrorDeg}°</strong></li>
                    <li>Hold Steady: <strong>${mission.tolerances.holdDurationSeconds} s</strong></li>
                </ul>
            </div>
            <div class="xml-card">
                <h4>scoring.xml</h4>
                <ul>
                    <li>Base Score: <strong>${scoring.parameters.baseScore}</strong></li>
                    <li>Weights (Pos/Ang): <strong>${scoring.parameters.positionWeight}/${scoring.parameters.angleWeight}</strong></li>
                    <li>Time Bonus Max: <strong>+${scoring.parameters.timeBonusMax}</strong></li>
                    <li>Collision Penalty: <strong>-${scoring.parameters.collisionPenalty}</strong></li>
                    <li>Min Pass Score: <strong>${scoring.parameters.minPassScore}</strong></li>
                </ul>
            </div>
        `;
        this._toggleModal(this.xmlModal, true);
    }

    _escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch]));
    }

    _loop(now) {
        const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
        this.lastFrameTime = now;
        const timeSec = now / 1000;

        if (this.state === 'menu') {
            // Gentle showcase orbit around the plaza while in Main Menu
            this.menuOrbitAngle += dt * 0.14;
            const radius = 26;
            this.camera.position.set(
                Math.sin(this.menuOrbitAngle) * radius,
                11.5,
                Math.cos(this.menuOrbitAngle) * radius - 4
            );
            this.camera.lookAt(0, 1.5, -2);
            this.worldData.updateVisuals(timeSec, false, 0);
        } else if (this.state === 'playing') {
            this.elapsedSeconds += dt;
            const collisionLabel = this.car.update(dt, this.input, this.worldData);

            if (collisionLabel) {
                this.collisions += 1;
                this.hud.showToast(
                    `Collision with ${collisionLabel} (-${this.configs.scoring.parameters.collisionPenalty} pts)`,
                    'danger'
                );
                if (this.collisions > this.configs.scoring.parameters.maxAllowedCollisions) {
                    const tb = this.configs.mission.targetBay;
                    const offset = Math.hypot(this.car.x - tb.x, this.car.z - tb.z);
                    const angErr = normalizeAngleDeg(THREE.MathUtils.radToDeg(this.car.headingRad) - tb.headingDeg);
                    this._finishMission(offset, angErr, false);
                }
            }

            // Check waypoint
            const wp = this.configs.mission.waypoint;
            if (!this.waypointReached && Math.hypot(this.car.x - wp.x, this.car.z - wp.z) <= wp.radius) {
                this.waypointReached = true;
                this.hud.showToast(`Plaza entered! Proceed to ${this.configs.mission.targetBay.bayId}`, 'success');
            }

            // Check parking bay alignment & hold duration
            const tb = this.configs.mission.targetBay;
            const tol = this.configs.mission.tolerances;
            const centerOffset = Math.hypot(this.car.x - tb.x, this.car.z - tb.z);
            const carHeadingDeg = THREE.MathUtils.radToDeg(this.car.headingRad);
            // Allow either nose-in (0 deg) or clean reverse-in (180 deg) if aligned parallel, OR prioritize exact bay heading:
            // Actually check exact bay heading so the driver follows the painted entry arrow cleanly, while showing live angle!
            const headingError = normalizeAngleDeg(carHeadingDeg - tb.headingDeg);
            const speedKmh = this.car.getSpeedKmh();

            const insideAndStopped =
                centerOffset <= tol.maxCenterOffsetMeters &&
                headingError <= tol.maxHeadingErrorDeg &&
                speedKmh <= tol.maxStopSpeedKmh;

            if (insideAndStopped) {
                this.waypointReached = true;
                this.holdTimer += dt;
                if (this.holdTimer >= tol.holdDurationSeconds) {
                    this._finishMission(centerOffset, headingError, false);
                }
            } else {
                this.holdTimer = Math.max(0, this.holdTimer - dt * 2);
            }

            // Timeout check
            if (this.elapsedSeconds >= this.configs.mission.timing.maxMissionTimeSeconds) {
                this._finishMission(centerOffset, headingError, true);
            }

            const holdRatio = Math.min(1, this.holdTimer / tol.holdDurationSeconds);
            this.worldData.updateVisuals(timeSec, this.waypointReached, holdRatio);
            this.chaseCamera.update(dt, this.car);

            this.hud.update({
                speedKmh,
                maxSpeedKmh: this.configs.vehicle.physics.maxSpeedKmh,
                gear: this.car.getGearLabel(this.input),
                elapsedSeconds: this.elapsedSeconds,
                estimatedScore: this._computeLiveEstimate(centerOffset, headingError),
                collisions: this.collisions,
                maxCollisions: this.configs.scoring.parameters.maxAllowedCollisions,
                waypointReached: this.waypointReached,
                distanceToTarget: centerOffset,
                headingErrorDeg: headingError,
                holdRatio,
                car: this.car,
                mission: this.configs.mission,
                environment: this.configs.environment
            });
        }

        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }

        requestAnimationFrame((t) => this._loop(t));
    }
}

const app = new DrivingSimulatorApp();
app.init();
