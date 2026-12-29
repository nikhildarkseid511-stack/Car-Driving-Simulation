/**
 * textures.js
 * Generates crisp, lightweight procedural CanvasTextures for asphalt, grass,
 * sidewalks, building facades, and traffic signs so the 3D world looks natural
 * without heavy external texture downloads.
 */
import * as THREE from '../vendor/three/three.module.js';

function configureRepeat(texture, repeatX, repeatY) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

export function createAsphaltTexture(baseColorHex = '#2d3136') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseColorHex;
    ctx.fillRect(0, 0, 256, 256);

    // Fine mineral aggregate speckle
    for (let i = 0; i < 6500; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        const shade = Math.random() > 0.5 ? 255 : 0;
        const alpha = 0.03 + Math.random() * 0.06;
        ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha})`;
        ctx.fillRect(x, y, 1.5, 1.5);
    }

    const tex = new THREE.CanvasTexture(canvas);
    return configureRepeat(tex, 12, 12);
}

export function createGrassTexture(baseColorHex = '#4f6d43') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseColorHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 4500; i++) {
        const x = Math.random() * 256;
        const y = Math.random() * 256;
        ctx.fillStyle = Math.random() > 0.5
            ? 'rgba(130, 165, 95, 0.09)'
            : 'rgba(30, 48, 24, 0.09)';
        ctx.fillRect(x, y, 2, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    return configureRepeat(tex, 26, 26);
}

export function createSidewalkTexture(baseColorHex = '#a5a7a3') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseColorHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle paver joints
    ctx.strokeStyle = 'rgba(70, 72, 68, 0.28)';
    ctx.lineWidth = 2;
    for (let pos = 0; pos <= 256; pos += 64) {
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, 256);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(256, pos);
        ctx.stroke();
    }

    for (let i = 0; i < 2000; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    return configureRepeat(tex, 6, 6);
}

export function createBuildingFacadeTexture(facadeHex, trimHex, floors = 3) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Main wall color
    ctx.fillStyle = facadeHex;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle stucco / masonry vertical shading
    for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
        ctx.fillRect(Math.random() * 256, Math.random() * 512, 3, 2);
    }

    const safeFloors = Math.max(2, Math.min(8, Math.round(floors)));
    const floorHeight = 512 / safeFloors;
    const cols = 4;
    const colWidth = 256 / cols;

    for (let f = 0; f < safeFloors; f++) {
        const yBase = 512 - (f + 1) * floorHeight;

        // Horizontal cornice / floor slab band
        ctx.fillStyle = trimHex;
        ctx.fillRect(0, yBase, 256, 6);

        for (let c = 0; c < cols; c++) {
            const x = c * colWidth + 14;
            const w = colWidth - 28;
            const y = yBase + 18;
            const h = floorHeight - 32;

            if (f === 0 && c === 1) {
                // Ground-floor glass lobby entrance
                ctx.fillStyle = '#243442';
                ctx.fillRect(x - 4, y, w + 8, floorHeight - 18);
                ctx.strokeStyle = trimHex;
                ctx.lineWidth = 3;
                ctx.strokeRect(x - 4, y, w + 8, floorHeight - 18);
            } else {
                // Window recess frame
                ctx.fillStyle = trimHex;
                ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

                // Tinted sky-reflecting glass gradient
                const grad = ctx.createLinearGradient(x, y, x, y + h);
                grad.addColorStop(0, '#5d7c99');
                grad.addColorStop(0.55, '#2b4052');
                grad.addColorStop(1, '#1d2b36');
                ctx.fillStyle = grad;
                ctx.fillRect(x, y, w, h);

                // Mullion crossbars
                ctx.fillStyle = 'rgba(220, 230, 240, 0.25)';
                ctx.fillRect(x + w / 2 - 1, y, 2, h);
                ctx.fillRect(x, y + h * 0.45, w, 2);
            }
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

export function createSignTexture(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    if (type === 'STOP') {
        ctx.fillStyle = '#c8232c';
        ctx.beginPath();
        const r = 114;
        const cx = 128;
        const cy = 128;
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI / 8) + (i * Math.PI / 4);
            const px = cx + r * Math.cos(angle);
            const py = cy + r * Math.sin(angle);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 64px Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('STOP', 128, 132);
    } else if (type === 'PARKING') {
        ctx.fillStyle = '#1b5da8';
        ctx.fillRect(16, 16, 224, 224);
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeRect(22, 22, 212, 212);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 148px Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P', 128, 138);
    } else if (type === 'SPEED_30') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(128, 128, 114, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 22;
        ctx.strokeStyle = '#cc2229';
        ctx.stroke();

        ctx.fillStyle = '#1c1f24';
        ctx.font = 'bold 104px Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('30', 128, 134);
    } else {
        // NO_ENTRY
        ctx.fillStyle = '#c8232c';
        ctx.beginPath();
        ctx.arc(128, 128, 114, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(46, 108, 164, 40);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
