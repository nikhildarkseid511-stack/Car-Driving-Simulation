/**
 * car.js
 * Constructs a realistic multi-part 3D sedan from vehicle.xml and simulates
 * smooth car driving physics (acceleration, braking, reverse, Ackermann-style
 * steering, suspension pitch/roll, wheel rotation, and OBB collision response).
 */
import * as THREE from '../vendor/three/three.module.js';

export class CarController {
    constructor(scene, vehicleConfig, spawnConfig) {
        this.cfg = vehicleConfig;
        this.spawn = spawnConfig;

        this.root = new THREE.Group();
        this.chassisGroup = new THREE.Group();
        this.root.add(this.chassisGroup);

        this.frontWheelPivots = [];
        this.wheelMeshes = [];
        this.brakeLightMeshes = [];
        this.reverseLightMeshes = [];

        this._buildCarModel();
        scene.add(this.root);

        this.reset();
    }

    _buildCarModel() {
        const { dimensions: d, appearance: a } = this.cfg;

        const paintMat = new THREE.MeshStandardMaterial({
            color: a.bodyColor,
            roughness: 0.26,
            metalness: 0.58
        });
        const trimMat = new THREE.MeshStandardMaterial({
            color: a.secondaryColor,
            roughness: 0.58,
            metalness: 0.22
        });
        const glassMat = new THREE.MeshStandardMaterial({
            color: a.glassColor,
            roughness: 0.1,
            metalness: 0.72,
            transparent: true,
            opacity: 0.88
        });
        const chromeMat = new THREE.MeshStandardMaterial({
            color: a.rimColor,
            roughness: 0.2,
            metalness: 0.88
        });
        const headlightMat = new THREE.MeshStandardMaterial({
            color: a.headlightColor,
            emissive: a.headlightColor,
            emissiveIntensity: 0.7,
            roughness: 0.2
        });
        this.brakeMat = new THREE.MeshStandardMaterial({
            color: a.taillightColor,
            emissive: '#7f1111',
            emissiveIntensity: 0.4,
            roughness: 0.25
        });
        this.reverseMat = new THREE.MeshStandardMaterial({
            color: '#d8dde3',
            emissive: '#ffffff',
            emissiveIntensity: 0.0,
            roughness: 0.3
        });

        // Ground contact soft shadow
        const shadowGeo = new THREE.PlaneGeometry(d.width + 0.55, d.length + 0.65);
        const shadowCanvas = document.createElement('canvas');
        shadowCanvas.width = 128;
        shadowCanvas.height = 128;
        const sctx = shadowCanvas.getContext('2d');
        const sgrad = sctx.createRadialGradient(64, 64, 16, 64, 64, 62);
        sgrad.addColorStop(0, 'rgba(0,0,0,0.52)');
        sgrad.addColorStop(0.7, 'rgba(0,0,0,0.22)');
        sgrad.addColorStop(1, 'rgba(0,0,0,0)');
        sctx.fillStyle = sgrad;
        sctx.fillRect(0, 0, 128, 128);
        const shadowMat = new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(shadowCanvas),
            transparent: true,
            depthWrite: false
        });
        const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
        contactShadow.rotation.x = -Math.PI / 2;
        contactShadow.position.y = 0.068;
        this.root.add(contactShadow);

        // Lower body sill & main chassis (local +Z is front)
        const lowerSkirt = new THREE.Mesh(
            new THREE.BoxGeometry(d.width * 0.96, 0.22, d.length * 0.96),
            trimMat
        );
        lowerSkirt.position.y = d.groundClearance + 0.11;
        lowerSkirt.castShadow = true;
        this.chassisGroup.add(lowerSkirt);

        const mainBody = new THREE.Mesh(
            new THREE.BoxGeometry(d.width, 0.56, d.length),
            paintMat
        );
        mainBody.position.y = d.groundClearance + 0.44;
        mainBody.castShadow = true;
        mainBody.receiveShadow = true;
        this.chassisGroup.add(mainBody);

        // Sloped hood detail
        const hood = new THREE.Mesh(
            new THREE.BoxGeometry(d.width * 0.9, 0.1, d.length * 0.30),
            paintMat
        );
        hood.position.set(0, d.groundClearance + 0.72, d.length * 0.28);
        hood.rotation.x = 0.06;
        hood.castShadow = true;
        this.chassisGroup.add(hood);

        // Cabin greenhouse
        const cabinLength = d.length * 0.50;
        const cabinWidth = d.width * 0.84;
        const cabinHeight = 0.52;
        const cabinZ = -d.length * 0.05;

        const roof = new THREE.Mesh(
            new THREE.BoxGeometry(cabinWidth * 0.94, 0.08, cabinLength * 0.74),
            paintMat
        );
        roof.position.set(0, d.groundClearance + 0.72 + cabinHeight, cabinZ - 0.05);
        roof.castShadow = true;
        this.chassisGroup.add(roof);

        const glassCabin = new THREE.Mesh(
            new THREE.BoxGeometry(cabinWidth, cabinHeight - 0.04, cabinLength),
            glassMat
        );
        glassCabin.position.set(0, d.groundClearance + 0.72 + cabinHeight / 2 - 0.02, cabinZ);
        this.chassisGroup.add(glassCabin);

        // Front & rear windshields angled visually via tilted plates
        const windshield = new THREE.Mesh(
            new THREE.BoxGeometry(cabinWidth * 0.92, 0.05, 0.74),
            glassMat
        );
        windshield.position.set(0, d.groundClearance + 0.96, cabinZ + cabinLength * 0.5 + 0.14);
        windshield.rotation.x = 0.68;
        this.chassisGroup.add(windshield);

        const rearWindow = new THREE.Mesh(
            new THREE.BoxGeometry(cabinWidth * 0.92, 0.05, 0.70),
            glassMat
        );
        rearWindow.position.set(0, d.groundClearance + 0.96, cabinZ - cabinLength * 0.5 - 0.12);
        rearWindow.rotation.x = -0.62;
        this.chassisGroup.add(rearWindow);

        // Side mirrors
        for (const side of [-1, 1]) {
            const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), paintMat);
            mirror.position.set(side * (d.width / 2 + 0.08), d.groundClearance + 0.76, d.length * 0.13);
            mirror.castShadow = true;
            this.chassisGroup.add(mirror);
        }

        // Front grille & bumpers
        const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(d.width * 1.01, 0.24, 0.14), trimMat);
        frontBumper.position.set(0, d.groundClearance + 0.20, d.length / 2 + 0.03);
        this.chassisGroup.add(frontBumper);

        const grille = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.52, 0.22, 0.06), chromeMat);
        grille.position.set(0, d.groundClearance + 0.45, d.length / 2 + 0.02);
        this.chassisGroup.add(grille);

        const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(d.width * 1.01, 0.24, 0.14), trimMat);
        rearBumper.position.set(0, d.groundClearance + 0.20, -d.length / 2 - 0.03);
        this.chassisGroup.add(rearBumper);

        // Headlights (+Z front) & Taillights / Reverse lights (-Z rear)
        for (const side of [-1, 1]) {
            const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), headlightMat);
            hl.position.set(side * (d.width * 0.34), d.groundClearance + 0.50, d.length / 2 + 0.01);
            this.chassisGroup.add(hl);

            const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.06), this.brakeMat);
            tl.position.set(side * (d.width * 0.33), d.groundClearance + 0.52, -d.length / 2 - 0.01);
            this.chassisGroup.add(tl);
            this.brakeLightMeshes.push(tl);

            const rl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.06), this.reverseMat);
            rl.position.set(side * (d.width * 0.16), d.groundClearance + 0.52, -d.length / 2 - 0.01);
            this.chassisGroup.add(rl);
            this.reverseLightMeshes.push(rl);
        }

        // License plate (rear)
        const plate = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, 0.12, 0.03),
            new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.4 })
        );
        plate.position.set(0, d.groundClearance + 0.34, -d.length / 2 - 0.04);
        this.chassisGroup.add(plate);

        // 4 Wheels (Front pair steers around Y; all 4 roll around X)
        const halfWheelbase = d.wheelbase / 2;
        const halfTrack = d.trackWidth / 2;

        const tireMat = new THREE.MeshStandardMaterial({ color: '#181b1f', roughness: 0.85, metalness: 0.05 });
        const tireGeo = new THREE.CylinderGeometry(d.wheelRadius, d.wheelRadius, d.wheelWidth, 24);
        tireGeo.rotateZ(Math.PI / 2);

        const rimGeo = new THREE.CylinderGeometry(d.wheelRadius * 0.62, d.wheelRadius * 0.62, d.wheelWidth + 0.015, 16);
        rimGeo.rotateZ(Math.PI / 2);

        const spokeGeo = new THREE.BoxGeometry(d.wheelWidth + 0.025, d.wheelRadius * 1.1, 0.045);

        const positions = [
            { x: halfTrack, z: halfWheelbase, isFront: true },
            { x: -halfTrack, z: halfWheelbase, isFront: true },
            { x: halfTrack, z: -halfWheelbase, isFront: false },
            { x: -halfTrack, z: -halfWheelbase, isFront: false }
        ];

        for (const p of positions) {
            const steerPivot = new THREE.Group();
            steerPivot.position.set(p.x, d.wheelRadius, p.z);

            const spinGroup = new THREE.Group();
            const tire = new THREE.Mesh(tireGeo, tireMat);
            tire.castShadow = true;
            spinGroup.add(tire);

            const rim = new THREE.Mesh(rimGeo, chromeMat);
            spinGroup.add(rim);

            // Visual 2 crossed spokes so wheel spin is clearly visible
            const spoke1 = new THREE.Mesh(spokeGeo, trimMat);
            const spoke2 = new THREE.Mesh(spokeGeo, trimMat);
            spoke2.rotation.x = Math.PI / 2;
            spinGroup.add(spoke1, spoke2);

            steerPivot.add(spinGroup);
            this.root.add(steerPivot);

            this.wheelMeshes.push(spinGroup);
            if (p.isFront) {
                this.frontWheelPivots.push(steerPivot);
            }
        }
    }

    reset() {
        this.x = this.spawn.x;
        this.z = this.spawn.z;
        this.headingRad = THREE.MathUtils.degToRad(this.spawn.headingDeg);
        this.speed = 0; // m/s (positive = forward)
        this.steerAngle = 0; // radians (positive = left)
        this.wheelSpin = 0;
        this.pitch = 0;
        this.roll = 0;
        this.collisionCooldown = 0;
        this.syncTransform();
    }

    getSpeedKmh() {
        return Math.abs(this.speed) * 3.6;
    }

    getGearLabel(input) {
        if (this.speed < -0.25 || (Math.abs(this.speed) <= 0.25 && input.backward && !input.forward)) {
            return 'R';
        }
        if (Math.abs(this.speed) < 0.2 && !input.forward && !input.backward) {
            return 'N';
        }
        return 'D';
    }

    /**
     * Checks car oriented bounding box corners & edge midpoints against world AABB colliders.
     */
    _checkCollisions(testX, testZ, testHeading, worldData) {
        const hw = (this.cfg.dimensions.width * 0.92) / 2;
        const hl = (this.cfg.dimensions.length * 0.94) / 2;
        const sinH = Math.sin(testHeading);
        const cosH = Math.cos(testHeading);

        // Local sample points covering corners and bumpers/sides
        const samples = [
            [-hw, hl], [0, hl], [hw, hl],
            [-hw, 0], [hw, 0],
            [-hw, -hl], [0, -hl], [hw, -hl]
        ];

        for (const [lx, lz] of samples) {
            const wx = testX + lx * cosH + lz * sinH;
            const wz = testZ - lx * sinH + lz * cosH;

            // World perimeter boundary
            if (
                wx < worldData.bounds.minX || wx > worldData.bounds.maxX ||
                wz < worldData.bounds.minZ || wz > worldData.bounds.maxZ
            ) {
                return { hit: true, label: 'District Perimeter' };
            }

            // Static buildings, trees, signs, streetlights, parked NPC cars
            for (const box of worldData.colliders) {
                if (wx >= box.minX && wx <= box.maxX && wz >= box.minZ && wz <= box.maxZ) {
                    return { hit: true, label: box.label };
                }
            }
        }
        return { hit: false, label: null };
    }

    update(dt, input, worldData) {
        const p = this.cfg.physics;
        const d = this.cfg.dimensions;
        const maxFwd = p.maxSpeedKmh / 3.6;
        const maxRev = p.maxReverseKmh / 3.6;
        const maxSteer = THREE.MathUtils.degToRad(p.maxSteerAngleDeg);

        if (this.collisionCooldown > 0) {
            this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
        }

        // 1. Steering input
        const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
        if (steerInput !== 0) {
            // Slight speed-sensitive steer damping for high-speed stability
            const speedFactor = 1.0 - 0.35 * Math.min(1, Math.abs(this.speed) / maxFwd);
            this.steerAngle += steerInput * p.steerSpeed * speedFactor * dt;
            this.steerAngle = THREE.MathUtils.clamp(this.steerAngle, -maxSteer, maxSteer);
        } else {
            // Natural caster return-to-center (stronger while rolling)
            const returnRate = p.steerReturnSpeed * (0.45 + 0.55 * Math.min(1, Math.abs(this.speed) / 4));
            if (Math.abs(this.steerAngle) <= returnRate * dt) {
                this.steerAngle = 0;
            } else {
                this.steerAngle -= Math.sign(this.steerAngle) * returnRate * dt;
            }
        }

        // 2. Throttle / Brake / Reverse
        let accel = 0;
        let isBraking = false;

        if (input.brake) {
            isBraking = true;
            if (Math.abs(this.speed) <= p.brakeDeceleration * 1.3 * dt) {
                this.speed = 0;
            } else {
                this.speed -= Math.sign(this.speed) * p.brakeDeceleration * 1.3 * dt;
            }
        } else if (input.forward && !input.backward) {
            if (this.speed < -0.1) {
                // Braking while moving in reverse
                isBraking = true;
                accel = p.brakeDeceleration;
            } else {
                accel = p.acceleration;
            }
        } else if (input.backward && !input.forward) {
            if (this.speed > 0.1) {
                // Braking while moving forward
                isBraking = true;
                accel = -p.brakeDeceleration;
            } else {
                accel = -p.reverseAcceleration;
            }
        } else {
            // Natural rolling drag
            if (Math.abs(this.speed) <= p.coastDrag * dt) {
                this.speed = 0;
            } else {
                this.speed -= Math.sign(this.speed) * p.coastDrag * dt;
            }
        }

        const prevSpeed = this.speed;
        this.speed = THREE.MathUtils.clamp(this.speed + accel * dt, -maxRev, maxFwd);

        // 3. Bicycle kinematic steering integration
        let nextHeading = this.headingRad;
        if (Math.abs(this.speed) > 0.03) {
            const angularVel = (this.speed / d.wheelbase) * Math.tan(this.steerAngle);
            nextHeading += angularVel * dt;
        }

        const nextX = this.x + Math.sin(nextHeading) * this.speed * dt;
        const nextZ = this.z + Math.cos(nextHeading) * this.speed * dt;

        // 4. Collision resolution (with axis-sliding attempt for smooth wall scrapes)
        let collidedWith = null;
        const fullCheck = this._checkCollisions(nextX, nextZ, nextHeading, worldData);
        if (!fullCheck.hit) {
            this.x = nextX;
            this.z = nextZ;
            this.headingRad = nextHeading;
        } else {
            collidedWith = fullCheck.label;
            // Try sliding along X or Z independently so car doesn't glue to walls
            const slideX = this._checkCollisions(nextX, this.z, this.headingRad, worldData);
            const slideZ = this._checkCollisions(this.x, nextZ, this.headingRad, worldData);
            if (!slideX.hit) {
                this.x = nextX;
                this.speed *= 0.45;
            } else if (!slideZ.hit) {
                this.z = nextZ;
                this.speed *= 0.45;
            } else {
                // Bounce slightly opposite travel direction
                this.speed = -this.speed * 0.28;
            }
        }

        let newCollisionEvent = null;
        if (collidedWith && this.collisionCooldown <= 0 && Math.abs(prevSpeed) > 0.5) {
            this.collisionCooldown = 0.85;
            newCollisionEvent = collidedWith;
        }

        // 5. Visual wheel spin, steering angles, suspension pitch/roll, and lights
        this.wheelSpin += (this.speed * dt) / d.wheelRadius;
        for (const pivot of this.frontWheelPivots) {
            pivot.rotation.y = this.steerAngle;
        }
        for (const w of this.wheelMeshes) {
            w.rotation.x = this.wheelSpin;
        }

        const longAccel = (this.speed - prevSpeed) / Math.max(dt, 0.001);
        const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0025 * (p.suspensionPitchFactor / 0.025), -0.045, 0.045);
        const targetRoll = THREE.MathUtils.clamp(
            -Math.sin(this.steerAngle) * (this.speed / maxFwd) * p.suspensionRollFactor * 1.8,
            -0.06,
            0.06
        );
        this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);
        this.roll += (targetRoll - this.roll) * Math.min(1, dt * 10);

        this.brakeMat.emissiveIntensity = isBraking ? 2.1 : 0.35;
        this.reverseMat.emissiveIntensity = this.speed < -0.15 ? 1.8 : 0.0;

        this.syncTransform();
        return newCollisionEvent;
    }

    syncTransform() {
        this.root.position.set(this.x, 0, this.z);
        this.root.rotation.y = this.headingRad;
        this.chassisGroup.rotation.x = this.pitch;
        this.chassisGroup.rotation.z = this.roll;
    }
}
