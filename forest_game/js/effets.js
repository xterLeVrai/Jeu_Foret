// Effets : poussière, particules, lumière du jour, du soir et de la nuit

class Footprint {
    constructor(x, y, angle = 0) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.life = this.maxLife = level.neige ? 260 : 45;
    }
    update() {
        this.life--;
    }
    draw() {
        ctx.fillStyle = level.neige ? 'rgba(70, 90, 152, 0.55)' : 'rgba(45, 40, 36, 0.32)';
        ctx.globalAlpha = Math.min(1, this.life / this.maxLife * 1.6);
        ctx.fillRect(Math.round(this.x) - 2, Math.round(this.y) - 1, 5, 3);
        ctx.globalAlpha = 1;
    }
}

class DustParticle {
    constructor(x, y, isBoosted = false) {
        this.x = x + (Math.random() - 0.5) * 10;
        this.y = y + (Math.random() - 0.5) * 4;
        this.dx = (Math.random() - 0.5) * 0.8;
        this.dy = -0.35 - Math.random() * 0.45;
        this.size = isBoosted ? 5 : 4;
        this.life = this.maxLife = isBoosted ? 24 : 20;
        this.color = isBoosted ? '#fffa65' : (level.neige ? '#f4f9ff' : '#e2d3bd');
    }
    update() {
        this.x += this.dx;
        this.y += this.dy;
        this.life--;
    }
    draw() {
        ctx.globalAlpha = Math.max(0, (this.life / this.maxLife) * 0.6);
        ctx.fillStyle = this.color;
        ctx.fillRect(Math.round(this.x - this.size / 2), Math.round(this.y - this.size / 2), this.size, this.size);
        ctx.globalAlpha = 1;
    }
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
        this.life = this.maxLife = 100;
    }
    update() {
        this.x += this.dx;
        this.y += this.dy;
        this.dy += 0.1;
        this.life--;
    }
    draw() {
        ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
        ctx.fillStyle = this.color;
        ctx.fillRect(Math.round(this.x) - 2, Math.round(this.y) - 2, 4, 4);
        ctx.globalAlpha = 1;
    }
}

class FloatingText {
    constructor(x, y, text, color) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.life = this.maxLife = 75;
        this.dy = -0.8;
    }
    update() {
        this.y += this.dy;
        this.life--;
    }
    draw() {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, this.life / 40));
        ctx.font = "bold 21px Outfit, sans-serif";
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(8, 21, 13, 0.85)';
        // Le texte reste entier à l'écran, même au bord
        const half = ctx.measureText(this.text).width / 2 + 6;
        const x = clampTo(this.x, camera.x + half, camera.x + SCREEN_WIDTH - half), y = Math.max(this.y, camera.y + 26);
        ctx.strokeText(this.text, x, y);
        ctx.fillStyle = this.color;
        ctx.fillText(this.text, x, y);
        ctx.restore();
    }
}

function spawnCaptureParticles(x, y, color = '#FFD700') {
    for (let i = 0; i < (settings.calme ? 4 : 12); i++) {
        const p = new Particle(x, y, color);
        p.life = p.maxLife = 30;
        particles.push(p);
    }
}

function spawnFirework() {
    const x = camera.x + Math.random() * SCREEN_WIDTH;
    const y = camera.y + Math.random() * (SCREEN_HEIGHT / 2);
    const colors = ['#ff6b6b', '#7bed9f', '#70a1ff', '#ffe066', '#ff9ff3', '#7efff5'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < (settings.calme ? 8 : 40); i++) particles.push(new Particle(x, y, color));
}

// Fumée de la cheminée : petites bouffées calculées à partir du temps, sans état à gérer
function drawSmoke(t) {
    const house = world.objects.find(o => o.kind.startsWith('chaumiere'));
    if (!house) return;
    ctx.fillStyle = '#e8eef2';
    for (let i = 0; i < 7; i++) {
        const q = (t * 0.2 + i / 7) % 1, r = 4 + q * 11;
        ctx.globalAlpha = (1 - q) * 0.45;
        ctx.beginPath();
        ctx.arc(house.x + 45 + Math.sin(q * 5 + i) * 6 + q * 15, house.y - 188 - q * 74, r, 0, 7);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

// ---------- Lumière et météo (repère de l'écran) ----------
const FLAKES = Array.from({ length: 90 }, (_, i) => [hash2(i, 1), hash2(i, 2), hash2(i, 3), hash2(i, 4) * 6.28]);
const wrap = (v, n) => ((v % n) + n) % n;

function drawFloaters(t) {
    const n = settings.calme ? 30 : 90, cx = camera.x, cy = camera.y, W = SCREEN_WIDTH, H = SCREEN_HEIGHT;
    for (let i = 0; i < n; i++) {
        const [u, v, k, p] = FLAKES[i];
        if (level.neige) {
            const s = k > 0.72 ? 3 : k > 0.35 ? 2 : 1;
            ctx.fillStyle = `rgba(240,247,255,${0.45 + k * 0.5})`;
            ctx.fillRect(wrap(u * W + Math.sin(t * 0.7 + p) * 18 + t * 6 - cx * (0.3 + k), W) | 0, wrap(v * H + t * (16 + k * 42) - cy * (0.3 + k), H) | 0, s, s);
        } else if (k > 0.45) {
            const X = wrap(u * W + Math.sin(t * 0.5 + p) * 30 + t * 8 - cx * 0.6, W) | 0, Y = wrap(v * H + t * (level.dore ? 14 : 8) * k - cy * 0.6, H) | 0;
            if (level.dore) {
                const turned = Math.sin(t * 3 + p) > 0;
                ctx.fillStyle = k > 0.75 ? '#ffb347' : '#e06a34';
                ctx.fillRect(X, Y, turned ? 5 : 3, turned ? 2 : 4);
            } else {
                ctx.fillStyle = `rgba(255,252,205,${0.35 + 0.45 * Math.max(0, Math.sin(t * 1.5 + p))})`;
                ctx.fillRect(X, Y, 2, 2);
            }
        }
    }
}

function drawMorning(t) {
    // Ombres de nuages, puis rayons de soleil
    const W = SCREEN_WIDTH, H = SCREEN_HEIGHT;
    ctx.globalAlpha = 0.1;
    ctx.imageSmoothingEnabled = true;
    const shift = wrap(camera.x + t * 9, 1300), dy = -wrap(camera.y, 900);
    for (const x of [-shift, 1300 - shift]) for (const y of [dy, dy + 900]) ctx.drawImage(scene.veil, x, y, 1300, 900);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'screen';
    for (const [x, w, a, p] of [[20, 70, 0.13, 0], [190, 110, 0.1, 2], [450, 60, 0.12, 4], [620, 130, 0.07, 1]]) {
        const k = a * (0.8 + 0.2 * Math.sin(t * 0.5 + p)), X = x + Math.sin(t * 0.13 + p) * 18, q = ctx.createLinearGradient(X, 0, X + 230, H);
        q.addColorStop(0, `rgba(255,240,170,${k})`);
        q.addColorStop(0.85, 'rgba(255,230,140,0)');
        ctx.fillStyle = q;
        ctx.beginPath();
        ctx.moveTo(X, 0);
        ctx.lineTo(X + w, 0);
        ctx.lineTo(X + w * 1.5 + 270, H);
        ctx.lineTo(X + 230, H);
        ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
}

function drawEvening(t) {
    const W = SCREEN_WIDTH, H = SCREEN_HEIGHT;
    ctx.globalCompositeOperation = 'soft-light';
    let q = ctx.createLinearGradient(0, 0, W, H);
    q.addColorStop(0, 'rgba(255,200,110,.6)');
    q.addColorStop(0.55, 'rgba(255,150,90,.22)');
    q.addColorStop(1, 'rgba(90,60,140,.4)');
    ctx.fillStyle = q;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    // Brume dorée au-dessus de l'étang
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.3;
    for (const [speed, y, k] of [[14, 560, 1], [-9, 800, 1.15]]) {
        const X = -wrap(camera.x * k + t * speed, 1100);
        for (let i = 0; i < 3; i++) ctx.drawImage(scene.mist, X + i * 1100, y - camera.y * k, 1100, 210);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'screen';
    q = ctx.createRadialGradient(40, -60, 20, 40, -60, 700);
    q.addColorStop(0, 'rgba(255,190,90,.38)');
    q.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = q;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
}

const lightMap = document.createElement('canvas');
const auroraMap = document.createElement('canvas');
function glow(g, x, y, r, c, a) {
    const q = g.createRadialGradient(x, y, 1, x, y, r);
    q.addColorStop(0, `rgba(${c},${a})`);
    q.addColorStop(0.35, `rgba(${c},${a * 0.6})`);
    q.addColorStop(0.7, `rgba(${c},${a * 0.2})`);
    q.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = q;
    g.fillRect(x - r, y - r, r * 2, r * 2);
}
const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

// Nuit : une carte de lumière multiplie l'image, puis les personnages sont repris avec un contour clair.
function drawNight(t, queue) {
    const W = SCREEN_WIDTH, H = SCREEN_HEIGHT, cx = Math.round(camera.x), cy = Math.round(camera.y), dawn = dawnLevel();
    if (lightMap.width !== W >> 1 || lightMap.height !== H >> 1) {
        lightMap.width = auroraMap.width = W >> 1;
        lightMap.height = auroraMap.height = H >> 1;
    }
    const lm = lightMap.getContext('2d');
    lm.globalCompositeOperation = 'source-over';
    lm.fillStyle = dawn < 0.6 ? mixHex('#5f70bd', '#c99fc4', dawn / 0.6) : mixHex('#c99fc4', '#fff6ea', (dawn - 0.6) / 0.4);
    lm.fillRect(0, 0, W, H);
    const flicker = i => (settings.calme ? 1 : 1 + Math.sin(t * 6 + i * 2) * 0.02 + Math.sin(t * 11 + i) * 0.012);
    const lights = [...level.lumieres, [player.x + 24, player.y + 26, 118]];
    lanterns.forEach(l => { if (l.lit) lights.push([l.x, l.y - 42, 80 + 130 * Math.min(1, l.glow / 40)]); });
    lights.forEach(([x, y, r], i) => {
        if (x + r < cx || x - r > cx + W || y + r < cy || y - r > cy + H) return;
        glow(lm, (x - cx) / 2, (y - cy) / 2, r * flicker(i) * 0.7, '255,214,150', 0.95);
    });
    ctx.globalCompositeOperation = 'multiply';
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lightMap, 0, 0, W, H);

    // Aurore boréale reflétée par la glace
    if (scene.iceMask) {
        const au = auroraMap.getContext('2d'), ta = settings.calme ? 0 : t, ry = (800 - cy) / 2;
        au.globalCompositeOperation = 'source-over';
        au.clearRect(0, 0, W, H);
        for (let i = 0; i * 5 < W / 2; i++) {
            const x = i * 5, q = noise2(x / 60 + ta * 0.12 + cx / 120, 3), h = noise2(x / 22 + ta * 0.22 + cx / 44, 8), gr = au.createLinearGradient(0, ry - 70, 0, ry + 70);
            gr.addColorStop(0, 'rgba(80,255,190,0)');
            gr.addColorStop(clampTo(q * 0.7 + 0.12, 0, 1), `rgba(90,255,190,${Math.min(1, 0.4 + h * 0.65)})`);
            gr.addColorStop(clampTo(q * 0.7 + 0.34, 0, 1), `rgba(190,130,255,${Math.min(1, 0.3 + h * 0.6)})`);
            gr.addColorStop(1, 'rgba(120,90,255,0.05)');
            au.fillStyle = gr;
            au.fillRect(x, 0, 5, H / 2);
        }
        au.globalCompositeOperation = 'destination-in';
        au.drawImage(scene.iceMask, -cx / 2, -cy / 2);
        // Les cimes et les personnages cachent la glace : la lueur ne passe pas par-dessus
        au.globalCompositeOperation = 'destination-out';
        for (const o of world.objects) {
            if (o.y < 700 || o.y - o.h > 960 || o.x + o.w < cx || o.x - o.w > cx + W) continue;
            au.globalAlpha = o.fade === undefined ? 1 : o.fade;
            au.drawImage(objectImage(o), (o.x - o.w / 2 - cx) / 2, (o.y - o.h + 3 - cy) / 2, o.w / 2, o.h / 2);
        }
        au.globalAlpha = 1;
        for (const s of queue) au.drawImage(s.img, s.sx, 0, s.size, s.size, (s.x - cx) / 2, (s.y - cy) / 2, s.w / 2, s.h / 2);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.65 * (1 - dawn);
        ctx.drawImage(auroraMap, 0, 0, W, H);
        ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'lighter';
    lanterns.forEach((l, i) => { if (l.lit) glow(ctx, l.x - cx, l.y - 42 - cy, 44, '255,160,60', 0.42 * flicker(i) * (1 - dawn * 0.6)); });
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;

    // Contraste : personnages éclaircis et cernés d'un trait clair, visibles même loin d'une lumière
    ctx.save();
    ctx.translate(-cx, -cy);
    for (const s of queue) {
        const px = s.w / s.size, outline = spriteOutline(s.img, s.sx, s.size, NIGHT_OUTLINES[s.name] || '#fff0b8', s.name);
        ctx.globalAlpha = 1;
        blitSprite(s.img, s.sx, s.size, s.x, s.y, s.w, s.h, s.flipX, 0.55 * (1 - dawn));
        blitSprite(outline, 0, s.size + 2, s.x - px, s.y - px, s.w + px * 2, s.h + px * 2, s.flipX, 0.9 * (1 - dawn));
    }
    ctx.restore();
}

function drawVignette() {
    const W = SCREEN_WIDTH, H = SCREEN_HEIGHT, r = Math.hypot(W, H) / 2, v = ctx.createRadialGradient(W / 2, H / 2, r * 0.6, W / 2, H / 2, r);
    v.addColorStop(0, 'rgba(2,8,16,0)');
    v.addColorStop(1, level.lumiere === 'nuit' ? 'rgba(4,8,30,.34)' : 'rgba(2,14,12,.2)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
}
