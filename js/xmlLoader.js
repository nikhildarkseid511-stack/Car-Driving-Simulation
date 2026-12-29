/**
 * xmlLoader.js
 * Fetches and parses the four XML configuration files (vehicle, environment,
 * mission, scoring) using the browser's native DOMParser so that XML settings
 * directly drive game physics, 3D layout, mission rules, and scoring.
 */

function getText(parent, tag, fallback = '') {
    const el = parent?.querySelector(tag);
    return el ? el.textContent.trim() : fallback;
}

function getNum(parent, tag, fallback = 0) {
    const val = parseFloat(getText(parent, tag, ''));
    return Number.isFinite(val) ? val : fallback;
}

function getAttrNum(el, attr, fallback = 0) {
    const val = parseFloat(el?.getAttribute(attr) ?? '');
    return Number.isFinite(val) ? val : fallback;
}

async function fetchXmlDoc(url) {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
        throw new Error(`Failed to load XML file "${url}" (HTTP ${response.status})`);
    }
    const xmlText = await response.text();
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
        throw new Error(`XML parse error in "${url}": ${parseError.textContent}`);
    }
    return doc;
}

function parseVehicleConfig(doc) {
    const root = doc.documentElement;
    const meta = root.querySelector('metadata');
    const dim = root.querySelector('dimensions');
    const phys = root.querySelector('physics');
    const app = root.querySelector('appearance');
    const cam = root.querySelector('camera');

    return {
        metadata: {
            name: getText(meta, 'name', 'Civic Sedan'),
            category: getText(meta, 'category', 'Sedan'),
            description: getText(meta, 'description', '')
        },
        dimensions: {
            width: getNum(dim, 'width', 1.86),
            length: getNum(dim, 'length', 4.42),
            height: getNum(dim, 'height', 1.46),
            wheelbase: getNum(dim, 'wheelbase', 2.70),
            trackWidth: getNum(dim, 'trackWidth', 1.58),
            wheelRadius: getNum(dim, 'wheelRadius', 0.34),
            wheelWidth: getNum(dim, 'wheelWidth', 0.24),
            groundClearance: getNum(dim, 'groundClearance', 0.16)
        },
        physics: {
            massKg: getNum(phys, 'massKg', 1320),
            maxSpeedKmh: getNum(phys, 'maxSpeedKmh', 56),
            maxReverseKmh: getNum(phys, 'maxReverseKmh', 20),
            acceleration: getNum(phys, 'acceleration', 9.2),
            reverseAcceleration: getNum(phys, 'reverseAcceleration', 6.0),
            brakeDeceleration: getNum(phys, 'brakeDeceleration', 16.5),
            coastDrag: getNum(phys, 'coastDrag', 2.6),
            lateralGrip: getNum(phys, 'lateralGrip', 0.92),
            maxSteerAngleDeg: getNum(phys, 'maxSteerAngleDeg', 34),
            steerSpeed: getNum(phys, 'steerSpeed', 2.6),
            steerReturnSpeed: getNum(phys, 'steerReturnSpeed', 3.8),
            suspensionRollFactor: getNum(phys, 'suspensionRollFactor', 0.032),
            suspensionPitchFactor: getNum(phys, 'suspensionPitchFactor', 0.025)
        },
        appearance: {
            bodyColor: getText(app, 'bodyColor', '#2b5b84'),
            secondaryColor: getText(app, 'secondaryColor', '#1e242b'),
            glassColor: getText(app, 'glassColor', '#1b2a38'),
            rimColor: getText(app, 'rimColor', '#cfd6de'),
            headlightColor: getText(app, 'headlightColor', '#fff7dc'),
            taillightColor: getText(app, 'taillightColor', '#e62222')
        },
        camera: {
            chaseDistance: getNum(cam, 'chaseDistance', 7.2),
            chaseHeight: getNum(cam, 'chaseHeight', 3.1),
            lookAheadDistance: getNum(cam, 'lookAheadDistance', 3.5),
            positionDamping: getNum(cam, 'positionDamping', 6.5),
            rotationDamping: getNum(cam, 'rotationDamping', 5.5),
            fov: getNum(cam, 'fov', 54)
        }
    };
}

function parseEnvironmentConfig(doc) {
    const root = doc.documentElement;
    const world = root.querySelector('world');
    const atmo = root.querySelector('atmosphere');
    const sunPos = atmo?.querySelector('sunPosition');
    const lot = root.querySelector('parkingLot');
    const lotCenter = lot?.querySelector('center');
    const lotSize = lot?.querySelector('size');

    return {
        world: {
            name: getText(world, 'name', 'Greenview District Plaza'),
            groundSize: getNum(world, 'groundSize', 180),
            grassColor: getText(world, 'grassColor', '#4f6d43'),
            asphaltColor: getText(world, 'asphaltColor', '#2d3136'),
            sidewalkColor: getText(world, 'sidewalkColor', '#a5a7a3')
        },
        atmosphere: {
            skyTopColor: getText(atmo, 'skyTopColor', '#4a89c8'),
            skyHorizonColor: getText(atmo, 'skyHorizonColor', '#cfe3f4'),
            fogColor: getText(atmo, 'fogColor', '#c8dceb'),
            fogNear: getNum(atmo, 'fogNear', 48),
            fogFar: getNum(atmo, 'fogFar', 155),
            sunPosition: {
                x: getAttrNum(sunPos, 'x', 42),
                y: getAttrNum(sunPos, 'y', 56),
                z: getAttrNum(sunPos, 'z', 28)
            },
            sunColor: getText(atmo, 'sunColor', '#fff4dd'),
            sunIntensity: getNum(atmo, 'sunIntensity', 2.1),
            ambientColor: getText(atmo, 'ambientColor', '#b7cde3'),
            ambientIntensity: getNum(atmo, 'ambientIntensity', 0.75),
            hemisphereSkyColor: getText(atmo, 'hemisphereSkyColor', '#9fd0ff'),
            hemisphereGroundColor: getText(atmo, 'hemisphereGroundColor', '#5a574e'),
            shadowMapSize: getNum(atmo, 'shadowMapSize', 2048)
        },
        roads: Array.from(root.querySelectorAll('roads > segment')).map(el => ({
            id: el.getAttribute('id') || 'road',
            x: getAttrNum(el, 'x', 0),
            z: getAttrNum(el, 'z', 0),
            width: getAttrNum(el, 'width', 10),
            length: getAttrNum(el, 'length', 10),
            lanes: getAttrNum(el, 'lanes', 2)
        })),
        parkingLot: {
            centerX: getAttrNum(lotCenter, 'x', 0),
            centerZ: getAttrNum(lotCenter, 'z', 6),
            width: getAttrNum(lotSize, 'width', 34),
            length: getAttrNum(lotSize, 'length', 24),
            bays: Array.from(root.querySelectorAll('parkingLot > bays > bay')).map(el => ({
                id: el.getAttribute('id') || 'BAY',
                x: getAttrNum(el, 'x', 0),
                z: getAttrNum(el, 'z', 11),
                width: getAttrNum(el, 'width', 3.1),
                length: getAttrNum(el, 'length', 5.6),
                headingDeg: getAttrNum(el, 'headingDeg', 0),
                occupied: el.getAttribute('occupied') === 'true',
                carColor: el.getAttribute('carColor') || '#7a828a'
            }))
        },
        buildings: Array.from(root.querySelectorAll('buildings > building')).map(el => ({
            id: el.getAttribute('id') || 'building',
            x: getAttrNum(el, 'x', 0),
            z: getAttrNum(el, 'z', 0),
            width: getAttrNum(el, 'width', 12),
            depth: getAttrNum(el, 'depth', 12),
            height: getAttrNum(el, 'height', 10),
            facade: el.getAttribute('facade') || '#cccccc',
            trim: el.getAttribute('trim') || '#555555',
            floors: getAttrNum(el, 'floors', 3)
        })),
        trees: Array.from(root.querySelectorAll('trees > tree')).map(el => ({
            x: getAttrNum(el, 'x', 0),
            z: getAttrNum(el, 'z', 0),
            scale: getAttrNum(el, 'scale', 1)
        })),
        streetlights: Array.from(root.querySelectorAll('streetlights > light')).map(el => ({
            x: getAttrNum(el, 'x', 0),
            z: getAttrNum(el, 'z', 0),
            rotDeg: getAttrNum(el, 'rotDeg', 0)
        })),
        trafficSigns: Array.from(root.querySelectorAll('trafficSigns > sign')).map(el => ({
            type: el.getAttribute('type') || 'STOP',
            x: getAttrNum(el, 'x', 0),
            z: getAttrNum(el, 'z', 0),
            rotDeg: getAttrNum(el, 'rotDeg', 0)
        }))
    };
}

function parseMissionConfig(doc) {
    const m = doc.documentElement.querySelector('mission');
    const spawn = m.querySelector('spawn');
    const wp = m.querySelector('waypoint');
    const bay = m.querySelector('targetBay');
    const tol = m.querySelector('tolerances');
    const timing = m.querySelector('timing');

    return {
        id: m.getAttribute('id') || 'mission_01',
        title: getText(m, 'title', 'Downtown Bay Parking'),
        subtitle: getText(m, 'subtitle', ''),
        spawn: {
            x: getNum(spawn, 'x', -24),
            z: getNum(spawn, 'z', -21.2),
            headingDeg: getNum(spawn, 'headingDeg', 90)
        },
        waypoint: {
            x: getNum(wp, 'x', 0),
            z: getNum(wp, 'z', -14),
            radius: getNum(wp, 'radius', 6.5),
            label: getText(wp, 'label', 'Enter Plaza Lot')
        },
        targetBay: {
            bayId: getText(bay, 'bayId', 'BAY-4'),
            x: getNum(bay, 'x', 5.5),
            z: getNum(bay, 'z', 11),
            width: getNum(bay, 'width', 3.1),
            length: getNum(bay, 'length', 5.6),
            headingDeg: getNum(bay, 'headingDeg', 0)
        },
        tolerances: {
            maxCenterOffsetMeters: getNum(tol, 'maxCenterOffsetMeters', 0.75),
            maxHeadingErrorDeg: getNum(tol, 'maxHeadingErrorDeg', 15),
            maxStopSpeedKmh: getNum(tol, 'maxStopSpeedKmh', 1.5),
            holdDurationSeconds: getNum(tol, 'holdDurationSeconds', 1.5)
        },
        timing: {
            parTimeSeconds: getNum(timing, 'parTimeSeconds', 45),
            maxMissionTimeSeconds: getNum(timing, 'maxMissionTimeSeconds', 180)
        }
    };
}

function parseScoringConfig(doc) {
    const root = doc.documentElement;
    const params = root.querySelector('parameters');
    return {
        parameters: {
            baseScore: getNum(params, 'baseScore', 1000),
            positionWeight: getNum(params, 'positionWeight', 0.6),
            angleWeight: getNum(params, 'angleWeight', 0.4),
            timeBonusMax: getNum(params, 'timeBonusMax', 250),
            parTimeSeconds: getNum(params, 'parTimeSeconds', 45),
            collisionPenalty: getNum(params, 'collisionPenalty', 120),
            maxAllowedCollisions: getNum(params, 'maxAllowedCollisions', 5),
            minPassScore: getNum(params, 'minPassScore', 500),
            perfectCenterThresholdMeters: getNum(params, 'perfectCenterThresholdMeters', 0.18),
            perfectAngleThresholdDeg: getNum(params, 'perfectAngleThresholdDeg', 3.0)
        },
        grades: Array.from(root.querySelectorAll('grades > grade')).map(el => ({
            letter: el.getAttribute('letter') || 'C',
            minScore: getAttrNum(el, 'minScore', 0),
            label: el.getAttribute('label') || ''
        }))
    };
}

/**
 * Loads all XML configs in parallel and returns a unified config object.
 */
export async function loadAllXmlConfigs() {
    const [vehicleDoc, envDoc, missionDoc, scoringDoc] = await Promise.all([
        fetchXmlDoc('./config/vehicle.xml'),
        fetchXmlDoc('./config/environment.xml'),
        fetchXmlDoc('./config/mission.xml'),
        fetchXmlDoc('./config/scoring.xml')
    ]);

    return {
        vehicle: parseVehicleConfig(vehicleDoc),
        environment: parseEnvironmentConfig(envDoc),
        mission: parseMissionConfig(missionDoc),
        scoring: parseScoringConfig(scoringDoc)
    };
}
