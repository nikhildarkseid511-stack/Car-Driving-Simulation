/**
 * camera.js
 * Smoothly damped chase camera (with optional hood/top-down toggle via 'C')
 * parameterized from vehicle.xml camera settings.
 */
import * as THREE from '../vendor/three/three.module.js';

export class ChaseCamera {
    constructor(camera, cameraCfg) {
        this.camera = camera;
        this.cfg = cameraCfg;
        this.mode = 'chase'; // 'chase' | 'hood' | 'overview'
        this.currentPos = new THREE.Vector3();
        this.currentLook = new THREE.Vector3();
        this.initialized = false;
    }

    cycleMode() {
        const modes = ['chase', 'hood', 'overview'];
        const idx = modes.indexOf(this.mode);
        this.mode = modes[(idx + 1) % modes.length];
        return this.mode;
    }

    reset(car) {
        this.initialized = false;
        this.update(1, car);
    }

    update(dt, car) {
        const sinH = Math.sin(car.headingRad);
        const cosH = Math.cos(car.headingRad);

        let desiredPos;
        let desiredLook;

        if (this.mode === 'hood') {
            desiredPos = new THREE.Vector3(
                car.x + sinH * 0.55,
                1.42,
                car.z + cosH * 0.55
            );
            desiredLook = new THREE.Vector3(
                car.x + sinH * 14,
                1.05,
                car.z + cosH * 14
            );
        } else if (this.mode === 'overview') {
            desiredPos = new THREE.Vector3(
                car.x - sinH * 12,
                16.5,
                car.z - cosH * 12
            );
            desiredLook = new THREE.Vector3(car.x, 0.5, car.z);
        } else {
            // Pull back slightly as car speeds up for dynamic sense of speed
            const speedBoost = Math.min(1.4, Math.abs(car.speed) * 0.08);
            const dist = this.cfg.chaseDistance + speedBoost;
            desiredPos = new THREE.Vector3(
                car.x - sinH * dist,
                this.cfg.chaseHeight,
                car.z - cosH * dist
            );
            desiredLook = new THREE.Vector3(
                car.x + sinH * this.cfg.lookAheadDistance,
                1.0,
                car.z + cosH * this.cfg.lookAheadDistance
            );
        }

        if (!this.initialized) {
            this.currentPos.copy(desiredPos);
            this.currentLook.copy(desiredLook);
            this.initialized = true;
        } else {
            const posAlpha = this.mode === 'hood' ? 1 : 1 - Math.exp(-this.cfg.positionDamping * dt);
            const lookAlpha = this.mode === 'hood' ? 1 : 1 - Math.exp(-this.cfg.rotationDamping * dt);
            this.currentPos.lerp(desiredPos, posAlpha);
            this.currentLook.lerp(desiredLook, lookAlpha);
        }

        this.camera.position.copy(this.currentPos);
        this.camera.lookAt(this.currentLook);
    }
}
