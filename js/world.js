/**
 * world.js
 * Builds the daytime 3D driving environment from environment.xml & mission.xml:
 * - Procedural sky dome, sunlight shadows, hemisphere/ambient lighting, atmospheric fog
 * - Asphalt roads with lane markings, crosswalks, curbs, and plaza parking lot
 * - Architectural buildings, trees, streetlights, traffic signs, and parked NPC cars
 * - Target parking bay visual highlight + guiding beacon ring
 * - Axis-aligned bounding boxes (colliders) for collision physics
 */
import * as THREE from '../vendor/three/three.module.js';
import {
    createAsphaltTexture,
    createGrassTexture,
    createSidewalkTexture,
    createBuildingFacadeTexture,
    createSignTexture
} from './textures.js';

function createSkyDome(topColorHex, horizonColorHex) {
    const geo = new THREE.SphereGeometry(260, 32, 20);
    const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
            topColor: { value: new THREE.Color(topColorHex) },
            bottomColor: { value: new THREE.Color(horizonColorHex) },
            offset: { value: 12 },
            exponent: { value: 0.65 }
        },
        vertexShader: `
            varying vec3 vWorldPosition;
            void main() {
                vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                vWorldPosition = worldPosition.xyz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 topColor;
            uniform vec3 bottomColor;
            uniform float offset;
            uniform float exponent;
            varying vec3 vWorldPosition;
            void main() {
                float h = normalize(vWorldPosition + offset).y;
                gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
            }
        `
    });
    return new THREE.Mesh(geo, mat);
}

function createParkedNpcCar(colorHex) {
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.35,
        metalness: 0.45
    });
    const darkMat = new THREE.MeshStandardMaterial({
        color: '#1e2329',
        roughness: 0.6,
        metalness: 0.2
    });
    const glassMat = new THREE.MeshStandardMaterial({
        color: '#1a2733',
        roughness: 0.15,
        metalness: 0.6
    });
    const rimMat = new THREE.MeshStandardMaterial({
        color: '#c9d0d6',
        roughness: 0.3,
        metalness: 0.7
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.62, 4.25), bodyMat);
    chassis.position.y = 0.52;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 2.2), bodyMat);
    cabin.position.set(0, 1.06, -0.15);
    cabin.castShadow = true;
    group.add(cabin);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.42, 2.04), glassMat);
    glass.position.set(0, 1.05, -0.15);
    group.add(glass);

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.22, 0.18), darkMat);
    bumperF.position.set(0, 0.30, 2.12);
    group.add(bumperF);

    const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.22, 0.18), darkMat);
    bumperR.position.set(0, 0.30, -2.12);
    group.add(bumperR);

    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.23, 12);
    hubGeo.rotateZ(Math.PI / 2);

    const wheelOffsets = [
        [-0.84, 0.32, 1.32],
        [0.84, 0.32, 1.32],
        [-0.84, 0.32, -1.32],
        [0.84, 0.32, -1.32]
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
        const tire = new THREE.Mesh(wheelGeo, darkMat);
        tire.position.set(wx, wy, wz);
        tire.castShadow = true;
        group.add(tire);

        const hub = new THREE.Mesh(hubGeo, rimMat);
        hub.position.set(wx, wy, wz);
        group.add(hub);
    }

    return group;
}

export function buildWorld(scene, envConfig, missionConfig) {
    const colliders = [];
    const { world, atmosphere, roads, parkingLot, buildings, trees, streetlights, trafficSigns } = envConfig;

    // 1. Sky, Fog & Realistic Daytime Lighting
    scene.background = new THREE.Color(atmosphere.skyHorizonColor);
    scene.fog = new THREE.Fog(atmosphere.fogColor, atmosphere.fogNear, atmosphere.fogFar);
    scene.add(createSkyDome(atmosphere.skyTopColor, atmosphere.skyHorizonColor));

    const hemiLight = new THREE.HemisphereLight(
        atmosphere.hemisphereSkyColor,
        atmosphere.hemisphereGroundColor,
        atmosphere.ambientIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(atmosphere.sunColor, atmosphere.sunIntensity);
    sunLight.position.set(atmosphere.sunPosition.x, atmosphere.sunPosition.y, atmosphere.sunPosition.z);
    sunLight.castShadow = true;
    const shadowSize = atmosphere.shadowMapSize || 2048;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 180;
    const d = 68;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // 2. Ground Plane (Natural Grass)
    const grassTex = createGrassTexture(world.grassColor);
    const groundMat = new THREE.MeshStandardMaterial({
        map: grassTex,
        roughness: 0.94,
        metalness: 0.0
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(world.groundSize, world.groundSize), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // 3. Sidewalk Plaza Aprons & Roads
    const asphaltTex = createAsphaltTexture(world.asphaltColor);
    const roadMat = new THREE.MeshStandardMaterial({
        map: asphaltTex,
        roughness: 0.86,
        metalness: 0.05
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
        map: createSidewalkTexture(world.sidewalkColor),
        roughness: 0.9,
        metalness: 0.02
    });
    const lineWhiteMat = new THREE.MeshStandardMaterial({ color: '#e6e8ea', roughness: 0.7 });
    const lineYellowMat = new THREE.MeshStandardMaterial({ color: '#d9a938', roughness: 0.7 });

    // Plaza concrete surround around parking lot
    const plazaPad = new THREE.Mesh(
        new THREE.BoxGeometry(parkingLot.width + 6, 0.04, parkingLot.length + 6),
        sidewalkMat
    );
    plazaPad.position.set(parkingLot.centerX, 0.015, parkingLot.centerZ);
    plazaPad.receiveShadow = true;
    scene.add(plazaPad);

    // Roads from XML
    for (const seg of roads) {
        const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(seg.width, 0.05, seg.length), roadMat);
        roadMesh.position.set(seg.x, 0.025, seg.z);
        roadMesh.receiveShadow = true;
        scene.add(roadMesh);

        // Dashed yellow centerline along the longer axis
        const isHorizontal = seg.width >= seg.length;
        const span = isHorizontal ? seg.width - 6 : seg.length - 6;
        const dashCount = Math.floor(span / 4.2);
        for (let i = 0; i < dashCount; i++) {
            const offset = -span / 2 + 2.1 + i * 4.2;
            const dash = new THREE.Mesh(
                new THREE.BoxGeometry(isHorizontal ? 2.1 : 0.14, 0.01, isHorizontal ? 0.14 : 2.1),
                lineYellowMat
            );
            dash.position.set(
                seg.x + (isHorizontal ? offset : 0),
                0.055,
                seg.z + (isHorizontal ? 0 : offset)
            );
            scene.add(dash);
        }
    }

    // Crosswalk stripes near main_blvd & plaza driveway intersection
    for (let i = -3; i <= 3; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.01, 2.2), lineWhiteMat);
        stripe.position.set(i * 1.1, 0.056, -18.2);
        scene.add(stripe);
    }

    // 4. Parking Lot Surface & Painted Bays
    const lotMesh = new THREE.Mesh(
        new THREE.BoxGeometry(parkingLot.width, 0.06, parkingLot.length),
        roadMat
    );
    lotMesh.position.set(parkingLot.centerX, 0.03, parkingLot.centerZ);
    lotMesh.receiveShadow = true;
    scene.add(lotMesh);

    // Concrete wheel stops & painted bay lines
    const curbMat = new THREE.MeshStandardMaterial({ color: '#c4c7c9', roughness: 0.85 });
    const targetBayHighlightMat = new THREE.MeshStandardMaterial({
        color: '#22c55e',
        emissive: '#16a34a',
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.28,
        roughness: 0.5
    });

    let targetBayVisual = null;
    for (const bay of parkingLot.bays) {
        const isTarget = bay.id === missionConfig.targetBay.bayId;
        const lineMat = isTarget ? new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.5 }) : lineWhiteMat;

        const halfW = bay.width / 2;
        const halfL = bay.length / 2;

        // Left, right, and rear bay stripes
        const leftLine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.01, bay.length), lineMat);
        leftLine.position.set(bay.x - halfW, 0.065, bay.z);
        scene.add(leftLine);

        const rightLine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.01, bay.length), lineMat);
        rightLine.position.set(bay.x + halfW, 0.065, bay.z);
        scene.add(rightLine);

        const backLine = new THREE.Mesh(new THREE.BoxGeometry(bay.width + 0.12, 0.01, 0.12), lineMat);
        backLine.position.set(bay.x, 0.065, bay.z + halfL);
        scene.add(backLine);

        // Low rubber/concrete wheel stop near rear of bay
        const wheelStop = new THREE.Mesh(new THREE.BoxGeometry(bay.width * 0.65, 0.11, 0.22), curbMat);
        wheelStop.position.set(bay.x, 0.11, bay.z + halfL - 0.55);
        wheelStop.castShadow = true;
        wheelStop.receiveShadow = true;
        scene.add(wheelStop);

        if (isTarget) {
            const pad = new THREE.Mesh(
                new THREE.PlaneGeometry(bay.width - 0.2, bay.length - 0.2),
                targetBayHighlightMat
            );
            pad.rotation.x = -Math.PI / 2;
            pad.position.set(bay.x, 0.072, bay.z);
            scene.add(pad);

            // Animated corner beacon ring
            const beaconGeo = new THREE.RingGeometry(1.15, 1.38, 32);
            const beaconMat = new THREE.MeshBasicMaterial({
                color: '#4ade80',
                transparent: true,
                opacity: 0.7,
                side: THREE.DoubleSide
            });
            const beacon = new THREE.Mesh(beaconGeo, beaconMat);
            beacon.rotation.x = -Math.PI / 2;
            beacon.position.set(bay.x, 0.085, bay.z);
            scene.add(beacon);

            // Entry directional arrow painted on asphalt in front of target bay
            const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 3), lineMat);
            arrow.rotation.x = Math.PI / 2;
            arrow.position.set(bay.x, 0.08, bay.z - halfL - 1.1);
            scene.add(arrow);

            targetBayVisual = { pad, beacon, material: targetBayHighlightMat };
        }

        // Occupied parked cars in neighboring bays
        if (bay.occupied) {
            const npcCar = createParkedNpcCar(bay.carColor);
            npcCar.position.set(bay.x, 0.06, bay.z - 0.15);
            npcCar.rotation.y = THREE.MathUtils.degToRad(bay.headingDeg);
            scene.add(npcCar);

            colliders.push({
                label: `Parked Car (${bay.id})`,
                minX: bay.x - 0.95,
                maxX: bay.x + 0.95,
                minZ: bay.z - 0.15 - 2.18,
                maxZ: bay.z - 0.15 + 2.18
            });
        }
    }

    // Waypoint guidance ring at plaza entrance
    const wpGeo = new THREE.RingGeometry(1.5, 1.85, 32);
    const wpMat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide
    });
    const waypointRing = new THREE.Mesh(wpGeo, wpMat);
    waypointRing.rotation.x = -Math.PI / 2;
    waypointRing.position.set(missionConfig.waypoint.x, 0.08, missionConfig.waypoint.z);
    scene.add(waypointRing);

    // 5. Realistic Architectural Buildings
    for (const b of buildings) {
        const facadeTex = createBuildingFacadeTexture(b.facade, b.trim, b.floors);
        const wallMat = new THREE.MeshStandardMaterial({
            map: facadeTex,
            roughness: 0.75,
            metalness: 0.08
        });
        const roofMat = new THREE.MeshStandardMaterial({
            color: b.trim,
            roughness: 0.85,
            metalness: 0.1
        });

        const buildingMesh = new THREE.Mesh(
            new THREE.BoxGeometry(b.width, b.height, b.depth),
            [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat]
        );
        buildingMesh.position.set(b.x, b.height / 2, b.z);
        buildingMesh.castShadow = true;
        buildingMesh.receiveShadow = true;
        scene.add(buildingMesh);

        // Rooftop parapet trim + HVAC unit for realism
        const parapet = new THREE.Mesh(
            new THREE.BoxGeometry(b.width + 0.35, 0.45, b.depth + 0.35),
            roofMat
        );
        parapet.position.set(b.x, b.height + 0.2, b.z);
        parapet.castShadow = true;
        scene.add(parapet);

        const hvac = new THREE.Mesh(
            new THREE.BoxGeometry(Math.min(3.0, b.width * 0.25), 0.9, Math.min(2.4, b.depth * 0.25)),
            new THREE.MeshStandardMaterial({ color: '#8f969c', roughness: 0.6, metalness: 0.3 })
        );
        hvac.position.set(b.x + b.width * 0.15, b.height + 0.85, b.z);
        hvac.castShadow = true;
        scene.add(hvac);

        colliders.push({
            label: b.id,
            minX: b.x - b.width / 2,
            maxX: b.x + b.width / 2,
            minZ: b.z - b.depth / 2,
            maxZ: b.z + b.depth / 2
        });
    }

    // 6. Trees (Natural multi-cluster canopies)
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4332', roughness: 0.92 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: '#3b6135', roughness: 0.88 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: '#4a7340', roughness: 0.88 });

    for (const t of trees) {
        const treeGroup = new THREE.Group();
        const s = t.scale || 1;

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 2.3 * s, 8), trunkMat);
        trunk.position.y = 1.15 * s;
        trunk.castShadow = true;
        treeGroup.add(trunk);

        const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * s, 1), leafMat1);
        crown1.position.set(0, 3.05 * s, 0);
        crown1.castShadow = true;
        crown1.receiveShadow = true;
        treeGroup.add(crown1);

        const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05 * s, 1), leafMat2);
        crown2.position.set(0.55 * s, 2.7 * s, 0.35 * s);
        crown2.castShadow = true;
        treeGroup.add(crown2);

        const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * s, 1), leafMat1);
        crown3.position.set(-0.5 * s, 2.65 * s, -0.35 * s);
        crown3.castShadow = true;
        treeGroup.add(crown3);

        treeGroup.position.set(t.x, 0, t.z);
        scene.add(treeGroup);

        colliders.push({
            label: 'Tree',
            minX: t.x - 0.38 * s,
            maxX: t.x + 0.38 * s,
            minZ: t.z - 0.38 * s,
            maxZ: t.z + 0.38 * s
        });
    }

    // 7. Streetlights
    const poleMat = new THREE.MeshStandardMaterial({ color: '#39414a', roughness: 0.45, metalness: 0.7 });
    const lampMat = new THREE.MeshStandardMaterial({
        color: '#fff6d6',
        emissive: '#ffe9a8',
        emissiveIntensity: 0.45,
        roughness: 0.3
    });

    for (const sl of streetlights) {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.4, 8), poleMat);
        pole.position.y = 2.7;
        pole.castShadow = true;
        g.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.35), poleMat);
        arm.position.set(0, 5.3, 0.62);
        arm.castShadow = true;
        g.add(arm);

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.52), lampMat);
        head.position.set(0, 5.24, 1.15);
        g.add(head);

        g.position.set(sl.x, 0, sl.z);
        g.rotation.y = THREE.MathUtils.degToRad(sl.rotDeg);
        scene.add(g);

        colliders.push({
            label: 'Streetlight',
            minX: sl.x - 0.22,
            maxX: sl.x + 0.22,
            minZ: sl.z - 0.22,
            maxZ: sl.z + 0.22
        });
    }

    // 8. Traffic Signs
    const signPoleMat = new THREE.MeshStandardMaterial({ color: '#9aa3ab', roughness: 0.4, metalness: 0.75 });
    const signBackMat = new THREE.MeshStandardMaterial({ color: '#7d858d', roughness: 0.5, metalness: 0.5 });

    for (const ts of trafficSigns) {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), signPoleMat);
        pole.position.y = 1.25;
        pole.castShadow = true;
        g.add(pole);

        const signTex = createSignTexture(ts.type);
        const faceMat = new THREE.MeshStandardMaterial({
            map: signTex,
            transparent: true,
            roughness: 0.45
        });

        const plate = new THREE.Mesh(
            new THREE.BoxGeometry(0.82, 0.82, 0.04),
            [signBackMat, signBackMat, signBackMat, signBackMat, faceMat, signBackMat]
        );
        plate.position.y = 2.45;
        plate.castShadow = true;
        g.add(plate);

        g.position.set(ts.x, 0, ts.z);
        g.rotation.y = THREE.MathUtils.degToRad(ts.rotDeg);
        scene.add(g);

        colliders.push({
            label: `${ts.type} Sign`,
            minX: ts.x - 0.18,
            maxX: ts.x + 0.18,
            minZ: ts.z - 0.18,
            maxZ: ts.z + 0.18
        });
    }

    const halfBound = world.groundSize / 2 - 4;

    return {
        colliders,
        bounds: { minX: -halfBound, maxX: halfBound, minZ: -halfBound, maxZ: halfBound },
        waypointRing,
        targetBayVisual,
        updateVisuals(timeSec, waypointReached, parkingHoldRatio) {
            if (waypointRing) {
                waypointRing.visible = !waypointReached;
                const pulse = 1 + 0.08 * Math.sin(timeSec * 4.0);
                waypointRing.scale.set(pulse, pulse, 1);
            }
            if (targetBayVisual) {
                const { beacon, material } = targetBayVisual;
                const pulse = 1 + 0.07 * Math.sin(timeSec * 3.5);
                beacon.scale.set(pulse, pulse, 1);
                material.opacity = 0.25 + parkingHoldRatio * 0.45;
                material.emissiveIntensity = 0.35 + parkingHoldRatio * 0.85;
            }
        }
    };
}
