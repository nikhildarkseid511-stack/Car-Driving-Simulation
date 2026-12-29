/**
 * hud.js
 * Manages the live in-game HUD: analog/digital speedometer, gear readout,
 * mission progress & bay alignment indicator, score/timer/collision counters,
 * mini-radar canvas, and transient toast alerts.
 */

export class HudManager {
    constructor() {
        this.speedValueEl = document.getElementById('hud-speed-value');
        this.gearValueEl = document.getElementById('hud-gear-value');
        this.speedArcEl = document.getElementById('hud-speed-arc');
        this.timerEl = document.getElementById('hud-timer');
        this.scoreEl = document.getElementById('hud-score');
        this.collisionsEl = document.getElementById('hud-collisions');
        this.missionTextEl = document.getElementById('hud-mission-text');
        this.missionSubEl = document.getElementById('hud-mission-sub');
        this.parkProgressBarEl = document.getElementById('hud-park-progress');
        this.parkProgressWrapEl = document.getElementById('hud-park-progress-wrap');
        this.cameraLabelEl = document.getElementById('hud-camera-label');
        this.toastEl = document.getElementById('hud-toast');
        this.radarCanvas = document.getElementById('hud-radar');
        this.radarCtx = this.radarCanvas ? this.radarCanvas.getContext('2d') : null;
        this.toastTimeout = null;
    }

    showToast(message, variant = 'info') {
        if (!this.toastEl) return;
        this.toastEl.textContent = message;
        this.toastEl.className = `hud-toast visible ${variant}`;
        clearTimeout(this.toastTimeout);
        this.toastTimeout = setTimeout(() => {
            this.toastEl.classList.remove('visible');
        }, 2400);
    }

    setCameraLabel(mode) {
        if (!this.cameraLabelEl) return;
        const labels = { chase: 'Chase Cam', hood: 'Hood Cam', overview: 'Overview' };
        this.cameraLabelEl.textContent = labels[mode] || 'Chase Cam';
    }

    update({
        speedKmh,
        maxSpeedKmh,
        gear,
        elapsedSeconds,
        estimatedScore,
        collisions,
        maxCollisions,
        waypointReached,
        distanceToTarget,
        headingErrorDeg,
        holdRatio,
        car,
        mission,
        environment
    }) {
        // Speedometer
        const roundedSpeed = Math.round(speedKmh);
        this.speedValueEl.textContent = String(roundedSpeed);
        this.gearValueEl.textContent = gear;
        this.gearValueEl.dataset.gear = gear;

        // SVG arc dashoffset (total arc length = 220)
        const ratio = Math.min(1, speedKmh / Math.max(20, maxSpeedKmh));
        const maxArc = 220;
        this.speedArcEl.style.strokeDashoffset = String(maxArc * (1 - ratio));

        // Timer MM:SS
        const mins = Math.floor(elapsedSeconds / 60);
        const secs = Math.floor(elapsedSeconds % 60);
        this.timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

        // Live Score & Collisions
        this.scoreEl.textContent = String(Math.max(0, Math.round(estimatedScore)));
        this.collisionsEl.textContent = `${collisions}/${maxCollisions}`;
        this.collisionsEl.classList.toggle('danger', collisions > 0);

        // Mission guidance
        if (!waypointReached) {
            this.missionTextEl.textContent = `Drive to ${mission.waypoint.label}`;
            const distWp = Math.hypot(car.x - mission.waypoint.x, car.z - mission.waypoint.z);
            this.missionSubEl.textContent = `Follow Greenview Blvd east & turn right into Plaza (${distWp.toFixed(1)} m)`;
            this.parkProgressWrapEl.classList.remove('active');
        } else if (holdRatio > 0) {
            this.missionTextEl.textContent = `Hold steady inside ${mission.targetBay.bayId}...`;
            this.missionSubEl.textContent = `Alignment: ${headingErrorDeg.toFixed(1)}° off · Offset: ${distanceToTarget.toFixed(2)} m`;
            this.parkProgressWrapEl.classList.add('active');
            this.parkProgressBarEl.style.width = `${Math.min(100, Math.round(holdRatio * 100))}%`;
        } else {
            this.missionTextEl.textContent = `Park cleanly inside ${mission.targetBay.bayId}`;
            this.missionSubEl.textContent = `Target distance: ${distanceToTarget.toFixed(1)} m · Angle error: ${headingErrorDeg.toFixed(0)}°`;
            this.parkProgressWrapEl.classList.remove('active');
            this.parkProgressBarEl.style.width = '0%';
        }

        this._drawRadar(car, mission, environment, waypointReached);
    }

    _drawRadar(car, mission, environment, waypointReached) {
        if (!this.radarCtx) return;
        const ctx = this.radarCtx;
        const w = this.radarCanvas.width;
        const h = this.radarCanvas.height;
        const scale = 1.25; // world meters -> pixels

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.translate(w / 2, h / 2);

        const toPx = (wx, wz) => [
            (wx - car.x) * scale,
            (wz - car.z) * scale
        ];

        // Roads
        ctx.fillStyle = '#334155';
        for (const r of environment.roads) {
            const [rx, rz] = toPx(r.x - r.width / 2, r.z - r.length / 2);
            ctx.fillRect(rx, rz, r.width * scale, r.length * scale);
        }

        // Parking lot
        const lot = environment.parkingLot;
        const [lx, lz] = toPx(lot.centerX - lot.width / 2, lot.centerZ - lot.length / 2);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(lx, lz, lot.width * scale, lot.length * scale);

        // Buildings
        ctx.fillStyle = '#475569';
        for (const b of environment.buildings) {
            const [bx, bz] = toPx(b.x - b.width / 2, b.z - b.depth / 2);
            ctx.fillRect(bx, bz, b.width * scale, b.depth * scale);
        }

        // Target Bay
        const tb = mission.targetBay;
        const [tx, tz] = toPx(tb.x - tb.width / 2, tb.z - tb.length / 2);
        ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 1.5;
        ctx.fillRect(tx, tz, tb.width * scale, tb.length * scale);
        ctx.strokeRect(tx, tz, tb.width * scale, tb.length * scale);

        // Waypoint marker if not yet reached
        if (!waypointReached) {
            const [wpx, wpz] = toPx(mission.waypoint.x, mission.waypoint.z);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(wpx, wpz, 5, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Player car triangle at center (rotated by heading; +Z is down on canvas, +X is right? Wait: world +X is East, +Z is South)
        // To match world top-down (+X right, +Z down): heading=0 faces +Z (down), heading=90 faces +X (right)
        ctx.save();
        ctx.rotate(-car.headingRad);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(0, 7);
        ctx.lineTo(-4.5, -5);
        ctx.lineTo(4.5, -5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.restore();
    }
}
