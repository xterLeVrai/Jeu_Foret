// Effets : poussière, météo, fumée, particules

class Footprint {
    constructor(x, y, angle = 0) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.life = 45;
        this.maxLife = 45;
    }
    update() {
        this.life--;
    }
    draw() {
        ctx.save();
        ctx.globalAlpha = (this.life / this.maxLife) * 0.35;
        ctx.fillStyle = '#2d3436';
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, 4, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class DustParticle {
    constructor(x, y, isBoosted = false) {
        this.x = x + (Math.random() - 0.5) * 10;
        this.y = y + (Math.random() - 0.5) * 4;
        this.dx = (Math.random() - 0.5) * 0.8;
        this.dy = -0.35 - Math.random() * 0.45;
        this.size = isBoosted ? 3 + Math.random() * 2.5 : 2.5 + Math.random() * 2.5;
        this.life = isBoosted ? 24 : 20;
        this.maxLife = this.life;
        this.color = isBoosted ? '#fffa65' : '#d7ccc8';
    }
    update() {
        this.x += this.dx;
        this.y += this.dy;
        this.size += 0.08;
        this.life--;
    }
    draw() {
        ctx.save();
        ctx.globalAlpha = Math.max(0, (this.life / this.maxLife) * 0.55);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Weather particles (floating forest leaves & pollen in screen space)
function initWeather() {
    weatherParticles = [];
    for (let i = 0; i < 28; i++) {
        weatherParticles.push({
            x: Math.random() * SCREEN_WIDTH,
            y: Math.random() * SCREEN_HEIGHT,
            size: 2 + Math.random() * 3.5,
            speedX: 0.3 + Math.random() * 0.6,
            speedY: 0.4 + Math.random() * 0.5,
            sway: Math.random() * Math.PI * 2,
            isLeaf: Math.random() < 0.35,
            color: Math.random() < 0.5 ? '#a8e6cf' : '#ffd3b6'
        });
    }
}

function updateWeather() {
    const time = Date.now() / 1000;
    weatherParticles.forEach(p => {
        p.x += p.speedX + Math.sin(time + p.sway) * 0.3;
        p.y += p.speedY;
        if (p.x > SCREEN_WIDTH + 10) p.x = -10;
        if (p.y > SCREEN_HEIGHT + 10) {
            p.y = -10;
            p.x = Math.random() * SCREEN_WIDTH;
        }
    });
}

function drawWeather() {
    const time = Date.now() / 1000;
    ctx.save();
    weatherParticles.forEach(p => {
        if (p.isLeaf) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(time * 1.5 + p.sway);
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else {
            ctx.globalAlpha = 0.4;
            ctx.fillStyle = '#fff9c4';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    ctx.restore();
}

// Chimney smoke particles
let smokeParticles = [];
class SmokeParticle {
    constructor() {
        this.reset();
    }
    reset() {
        this.x = clearing.x + 338 + (Math.random() - 0.5) * 6;
        this.y = clearing.y + 45;
        this.size = 4 + Math.random() * 3;
        this.alpha = 0.4 + Math.random() * 0.2;
        this.dx = (Math.random() - 0.5) * 0.3;
        this.dy = -0.35 - Math.random() * 0.4;
        this.life = 80 + Math.random() * 40;
        this.maxLife = this.life;
    }
    update() {
        this.x += this.dx + Math.sin(Date.now() / 500 + this.life) * 0.15;
        this.y += this.dy;
        this.size += 0.06;
        this.life--;
        this.alpha = (this.life / this.maxLife) * 0.35;
    }
    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = '#dfe6e9';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function updateSmoke() {
    if (Math.random() < 0.15) smokeParticles.push(new SmokeParticle());
    for (let i = smokeParticles.length - 1; i >= 0; i--) {
        smokeParticles[i].update();
        if (smokeParticles[i].life <= 0) smokeParticles.splice(i, 1);
    }
}

// Coop glow
function drawCoopGlow() {
    const time = Date.now() / 1000;
    const pulse = 0.5 + Math.sin(time * 2) * 0.15;
    ctx.save();
    const gradient = ctx.createRadialGradient(
        coop.x + coop.width / 2, coop.y + coop.height / 2, 10,
        coop.x + coop.width / 2, coop.y + coop.height / 2, coop.width * 0.9
    );
    gradient.addColorStop(0, `rgba(255, 215, 0, ${pulse * 0.32})`);
    gradient.addColorStop(1, 'rgba(255, 215, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(coop.x + coop.width / 2, coop.y + coop.height / 2, coop.width * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// Cloud shadows (parallax across the world)
let cloudShadows = [];
function generateCloudShadows() {
    cloudShadows = [];
    for (let i = 0; i < 8; i++) {
        cloudShadows.push({
            x: Math.random() * WORLD_WIDTH,
            y: Math.random() * WORLD_HEIGHT,
            width: 140 + Math.random() * 180,
            height: 70 + Math.random() * 50,
            speed: 0.2 + Math.random() * 0.25
        });
    }
}

function updateCloudShadows() {
    cloudShadows.forEach(cloud => {
        cloud.x += cloud.speed;
        if (cloud.x > WORLD_WIDTH + cloud.width) {
            cloud.x = -cloud.width;
            cloud.y = Math.random() * WORLD_HEIGHT;
        }
    });
}

function drawCloudShadows() {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
    cloudShadows.forEach(cloud => {
        ctx.beginPath();
        ctx.ellipse(cloud.x, cloud.y, cloud.width / 2, cloud.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();
}

// Natural border: haie forestière dense et feuillue autour du monde
function borderNoise(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
}

function drawBorder() {
    const t = Date.now() / 1000;
    const startX = Math.max(0, Math.floor(camera.x / 4) * 4 - 4);
    const endX = Math.min(WORLD_WIDTH, camera.x + SCREEN_WIDTH + 8);
    const startY = Math.max(0, Math.floor(camera.y / 4) * 4 - 4);
    const endY = Math.min(WORLD_HEIGHT, camera.y + SCREEN_HEIGHT + 8);
    const viewT = camera.y;
    const viewB = camera.y + SCREEN_HEIGHT;
    const viewL = camera.x;
    const viewR = camera.x + SCREEN_WIDTH;

    ctx.save();

    const drawEdge = (horizontal, from, to, edge, dir, seed) => {
        for (let p = from; p < to; p += 4) {
            const n1 = borderNoise(p * 0.23 + seed);
            const n2 = borderNoise(p * 0.071 + seed + 17.3);
            const n3 = borderNoise(p * 0.61 + seed + 41.9);
            const sway = Math.round(Math.sin(t * 1.2 + p * 0.06 + seed) * (0.35 + n3 * 0.5)) * 2;

            const put = (color, depth, thickness, length, shift = 0) => {
                if (length <= 0) return;
                let x, y, w, h;
                if (horizontal) {
                    x = p + shift;
                    y = dir > 0 ? edge + depth : edge - depth - length;
                    w = thickness; h = length;
                } else {
                    x = dir > 0 ? edge + depth : edge - depth - length;
                    y = p + shift;
                    w = length; h = thickness;
                }
                ctx.fillStyle = color;
                ctx.fillRect(x, y, w, h);
            };

            const dOuter = 16 + Math.round(n2 * 9); // 16..25 px d'épaisseur
            const dMid = Math.max(8, dOuter - 4 - Math.round(n1 * 3));
            const dLight = Math.max(4, dMid - 4 - Math.round(n3 * 3));

            // 1. Silhouette sombre au contact du bord
            put('#091b10', 0, 4, dOuter);
            // 2. Masse de feuillage intermédiaire
            put(n1 > 0.5 ? '#174427' : '#12381f', 2, 4, Math.max(4, dMid - 2));
            // 3. Feuillage éclairé côté intérieur
            if (dLight > 5) put('#1f5a30', 5, 4, dLight - 5);
            if (n3 > 0.55 && dLight > 8) put('#2e7d40', 8, 2, Math.round(dLight * 0.55));

            // 4. Touffes qui débordent vers l'intérieur pour un bord organique
            if (n3 > 0.62) {
                const tuft = 3 + Math.round(n1 * 4);
                const base = dOuter - 5;
                put('#0b2114', base, 4, 5 + tuft, sway);
                put(n1 > 0.45 ? '#1c5430' : '#164526', base, 4, 4 + tuft, sway);
                if (n2 > 0.4) put('#2d7a3f', base + 1, 2, 2 + Math.round(tuft * 0.6), sway);
            }

            // 5. Baies et fleurs sauvages éparses
            if (n1 > 0.93) {
                put('#e0533d', 7 + Math.round(n2 * 5), 2, 2);
                put('#ffb3a3', 7 + Math.round(n2 * 5), 2, 1);
            } else if (n2 > 0.94) {
                put('#f6e58d', 6 + Math.round(n1 * 5), 2, 2);
            } else if (n1 < 0.06) {
                put('#8be9fd', 9 + Math.round(n3 * 4), 2, 2);
            }
        }
    };

    if (viewT < 48) drawEdge(true, startX, endX, 0, 1, 3.7);
    if (viewB > WORLD_HEIGHT - 48) drawEdge(true, startX, endX, WORLD_HEIGHT, -1, 27.4);
    if (viewL < 48) drawEdge(false, startY, endY, 0, 1, 51.2);
    if (viewR > WORLD_WIDTH - 48) drawEdge(false, startY, endY, WORLD_WIDTH, -1, 78.9);

    ctx.restore();
}

// --- AMBIANCE : lucioles dans la forêt et rayons de soleil ---
let fireflies = [];

function generateFireflies() {
    fireflies = [];
    for (let i = 0; i < 38; i++) {
        let x = 40, y = 40, tries = 0;
        do {
            x = 40 + Math.random() * (WORLD_WIDTH - 80);
            y = 40 + Math.random() * (WORLD_HEIGHT - 80);
            tries++;
        } while (
            tries < 24 &&
            x > clearing.x + 70 && x < clearing.x + clearing.width - 70 &&
            y > clearing.y + 70 && y < clearing.y + clearing.height - 70
        );
        fireflies.push({
            baseX: x,
            baseY: y,
            phase: Math.random() * Math.PI * 2,
            radiusX: 14 + Math.random() * 26,
            radiusY: 10 + Math.random() * 20,
            speed: 0.35 + Math.random() * 0.5,
            blink: 0.9 + Math.random() * 1.4,
            size: 1.5 + Math.random() * 1.2,
            color: Math.random() < 0.3 ? '#b8ffb0' : '#ffe066'
        });
    }
}

function drawFireflies() {
    if (!fireflies.length) return;
    const t = Date.now() / 1000;
    const left = camera.x - 20, right = camera.x + SCREEN_WIDTH + 20;
    const top = camera.y - 20, bottom = camera.y + SCREEN_HEIGHT + 20;
    ctx.save();
    for (const f of fireflies) {
        const x = f.baseX + Math.cos(t * f.speed + f.phase) * f.radiusX;
        const y = f.baseY + Math.sin(t * f.speed * 0.8 + f.phase * 1.7) * f.radiusY;
        if (x < left || x > right || y < top || y > bottom) continue;
        const blink = Math.sin(t * f.blink + f.phase);
        if (blink <= 0.05) continue;
        const a = Math.min(1, blink) * 0.85;

        // Halo discret
        ctx.globalAlpha = a * 0.18;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(x, y, f.size * 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Coeur pixelisé
        const s = Math.round(f.size);
        const px = Math.round(x), py = Math.round(y);
        ctx.globalAlpha = a;
        ctx.fillStyle = f.color;
        ctx.fillRect(px - s, py - s, s * 2, s * 2);
        ctx.fillStyle = '#fffbe6';
        ctx.fillRect(px - s + 1, py - s + 1, Math.max(1, s - 1), Math.max(1, s - 1));
    }
    ctx.restore();
}

function drawSunbeams() {
    const t = Date.now() / 1000;
    const beams = [
        { x: 70,  w: 90,  tilt: 0.42, alpha: 0.055, speed: 0.35, phase: 0 },
        { x: 350, w: 130, tilt: 0.50, alpha: 0.045, speed: 0.27, phase: 1.9 },
        { x: 630, w: 75,  tilt: 0.36, alpha: 0.050, speed: 0.31, phase: 4.1 }
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of beams) {
        const a = b.alpha * (0.75 + Math.sin(t * b.speed + b.phase) * 0.25);
        const drift = Math.sin(t * 0.18 + b.phase) * 26;
        const x0 = b.x + drift;
        const y0 = -30;
        const y1 = SCREEN_HEIGHT + 40;
        const dx = (y1 - y0) * b.tilt;
        const grad = ctx.createLinearGradient(x0, y0, x0 + dx, y1);
        grad.addColorStop(0, `rgba(255, 244, 190, ${a})`);
        grad.addColorStop(0.6, `rgba(255, 236, 160, ${a * 0.6})`);
        grad.addColorStop(1, 'rgba(255, 236, 160, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + b.w, y0);
        ctx.lineTo(x0 + dx + b.w * 1.5, y1);
        ctx.lineTo(x0 + dx, y1);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 5 + 2;
        this.dx = Math.cos(angle) * speed;
        this.dy = Math.sin(angle) * speed;
        this.life = 100;
        this.maxLife = 100;
        this.alpha = 1;
    }

    update() {
        this.x += this.dx;
        this.y += this.dy;
        this.dy += 0.1;
        this.life--;
        this.alpha = this.life / this.maxLife;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.alpha);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class FloatingText {
    constructor(x, y, text, color) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.life = 60;
        this.dy = -1;
    }
    update() {
        this.y += this.dy;
        this.life--;
    }
    draw() {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.life / 60);
        ctx.fillStyle = this.color;
        ctx.font = "bold 20px Outfit, sans-serif";
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

function spawnCaptureParticles(x, y) {
    for (let i = 0; i < 12; i++) {
        const p = new Particle(x, y, '#FFD700');
        p.life = 30;
        p.maxLife = 30;
        particles.push(p);
    }
}

function spawnFirework() {
    const x = camera.x + Math.random() * SCREEN_WIDTH;
    const y = camera.y + Math.random() * (SCREEN_HEIGHT / 2);
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'];
    const color = colors[Math.floor(Math.random() * colors.length)];

    for (let i = 0; i < 50; i++) {
        particles.push(new Particle(x, y, color));
    }
}
