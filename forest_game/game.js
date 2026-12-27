const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Screen & World constants
const SCREEN_WIDTH = 800;
const SCREEN_HEIGHT = 600;
const WORLD_WIDTH = 1600;
const WORLD_HEIGHT = 1200;

// Camera state
const camera = {
    x: 0,
    y: 0
};

// Assets (décor de la clairière + planches de sprites pixel-art animées)
const bgImg = new Image(); // Central clearing (house + coop + paths)
bgImg.src = 'assets/background.webp';

const SPRITE_SHEETS = {
    girl: { src: 'sprites/girl.png', frameSize: 24 },
    dog: { src: 'sprites/dog.png', frameSize: 16 },
    fox: { src: 'sprites/fox.png', frameSize: 24 },
    rabbit: { src: 'sprites/rabbit.png', frameSize: 24 },
    chicken: { src: 'sprites/chicken.png', frameSize: 24 },
    golden: { src: 'sprites/golden.png', frameSize: 24 }
};
const SPRITE_ANIMS = {
    girl: {
        idle: { start: 0, frames: 2, fps: 2.2 },
        walk: { start: 2, frames: 4, fps: 10 },
        carryWalk: { start: 6, frames: 4, fps: 10 },
        carryIdle: { start: 10, frames: 2, fps: 2.2 }
    },
    dog: {
        idle: { start: 0, frames: 2, fps: 2.5 },
        run: { start: 2, frames: 4, fps: 12 },
        bark: { start: 6, frames: 2, fps: 6 }
    },
    fox: {
        hunt: { start: 0, frames: 4, fps: 5.5 },
        flee: { start: 4, frames: 4, fps: 13 }
    },
    rabbit: {
        idle: { start: 0, frames: 2, fps: 1.8 },
        hop: { start: 2, frames: 4, fps: 9 }
    },
    chicken: {
        peck: { start: 0, frames: 4, fps: 3.5 },
        run: { start: 4, frames: 4, fps: 11 }
    },
    golden: {
        peck: { start: 0, frames: 4, fps: 3.5 },
        run: { start: 4, frames: 4, fps: 11 }
    }
};
const spriteImgs = {};
for (const [name, def] of Object.entries(SPRITE_SHEETS)) {
    const img = new Image();
    img.src = def.src;
    spriteImgs[name] = img;
}

// Préchargement : le bouton de démarrage reste désactivé tant que les assets ne sont pas prêts
let assetsReady = false;
function imageReady(img) {
    if (img.complete && img.naturalWidth !== 0) return Promise.resolve();
    return new Promise(resolve => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
    });
}
const assetsPromise = Promise.all([bgImg, ...Object.values(spriteImgs)].map(imageReady)).then(() => {
    buildTerrainCache();
    assetsReady = true;
    const startBtn = document.getElementById('start-btn');
    if (startBtn) {
        startBtn.disabled = false;
        startBtn.textContent = "Commencer l'aventure 🌲";
    }
});

const dogBarkAudio = new Audio('dog_bark.wav');
const chickenAudio = new Audio('poule.wav');
chickenAudio.volume = 0.35;

// Résolution HiDPI : on garde un repère logique 800x600 et un facteur entier (1x ou 2x)
// pour des pixels nets, sans flou d'étirement.
let renderDpr = 0;
let terrainCanvas = null; // Cache hors-écran du décor statique
let terrainDpr = 0;
function setupCanvasResolution() {
    const dpr = (window.devicePixelRatio || 1) >= 1.5 ? 2 : 1;
    if (renderDpr === dpr && canvas.width === SCREEN_WIDTH * dpr) return;
    renderDpr = dpr;
    terrainCanvas = null;
    terrainDpr = 0;
    canvas.width = SCREEN_WIDTH * dpr;
    canvas.height = SCREEN_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
}
setupCanvasResolution();
window.addEventListener('resize', setupCanvasResolution);

// Dessine une frame d'une planche de sprites, alignée sur la grille de pixels.
// frameIndex (optionnel) force une frame précise dans l'animation.
function drawSprite(name, animName, x, y, w, h, flipX = false, timeSec, frameIndex = null) {
    const img = spriteImgs[name];
    const meta = SPRITE_SHEETS[name];
    const anims = SPRITE_ANIMS[name];
    if (!img || !img.complete || img.naturalWidth === 0 || !meta || !anims) {
        ctx.fillStyle = 'rgba(90, 70, 55, 0.6)';
        ctx.fillRect(Math.round(x), Math.round(y), w, h);
        return;
    }
    const anim = anims[animName] || anims[Object.keys(anims)[0]];
    let frame;
    if (frameIndex !== null && frameIndex !== undefined) {
        frame = anim.start + Math.max(0, Math.min(anim.frames - 1, frameIndex));
    } else {
        const t = (timeSec === undefined || timeSec === null) ? (performance.now() / 1000) : timeSec;
        frame = anim.start + (((Math.floor(t * anim.fps) % anim.frames) + anim.frames) % anim.frames);
    }
    const fs = meta.frameSize;
    const dstX = Math.round(x);
    const dstY = Math.round(y);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(dstX + w / 2, dstY + h / 2);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, frame * fs, 0, fs, fs, -w / 2, -h / 2, w, h);
    ctx.restore();
}

// Stockage local tolérant : le jeu continue même si le navigateur le refuse
function readStorage(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}
function writeStorage(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
}
function removeStorage(key) {
    try { localStorage.removeItem(key); } catch (e) { /* rien à effacer */ }
}

// Game state
let keys = {};
let gamepadState = {};
let score = 0;

// Entities
const player = {
    x: 350,
    y: 420,
    width: 48,
    height: 48,
    speed: 4,
    direction: 'down',
    facingLeft: false,
    isMoving: false,
    walkTimer: 0,
    stepTimer: 0,
    idleTicks: 0
};

// Central clearing (background.webp placed centrally so coop is well protected from all map edges)
const clearing = {
    x: 400,
    y: 220,
    width: 800,
    height: 600
};

// Landmarks calibrated to background.webp inside clearing
const house = {
    x: clearing.x + 175,
    y: clearing.y + 87,
    width: 145,
    height: 175
};

const coop = {
    x: clearing.x + 428,
    y: clearing.y + 34,
    width: 125,
    height: 155
};

// River & Bridges (horizontal river in the southern band below the clearing)
const river = {
    y: 940,
    height: 70
};

const bridges = [
    { x: 495, y: river.y - 10, width: 120, height: river.height + 20 },
    { x: 1120, y: river.y - 10, width: 120, height: river.height + 20 }
];

// Game State
let playerName = "Joueur";
let isPlaying = false;
let isPaused = false;
let gameWon = false;
let particles = [];
let floatingTexts = [];
let footprints = [];
let dustParticles = [];
let weatherParticles = [];
let obstacles = [];
let foxes = [];
let dog;
let carriedAnimal = null; // Animal porté par la joueuse, à rapporter au poulailler

// Screen transition fade (1 -> 0)
let screenFade = 0;

// Message temporaire affiché en haut de l'écran (sifflet, manette, renard...)
const hudMessage = { text: '', color: '#ffffff', timer: 0 };
function showHudMessage(text, color = '#ffffff') {
    hudMessage.text = text;
    hudMessage.color = color;
    hudMessage.timer = 150; // ~2,5 secondes
}

// PowerUps
let powerups = [];
let speedBoostTimer = 0;
const normalSpeed = 4;
const boostedSpeed = 8;

// Temps de jeu : compté en pas de simulation (60 par seconde), donc identique sur tous les écrans
const STEPS_PER_SECOND = 60;
const STEP_MS = 1000 / STEPS_PER_SECOND;
let playTicks = 0;
let elapsedTime = 0;
const targetScore = 30;

// Fin de partie : la simulation est figée, seuls les effets de fête continuent
const VICTORY_SCREEN_DELAY = 2 * STEPS_PER_SECOND;
let victoryTicks = 0;
let victoryScreenShown = false;
let lastRunIsRecord = false;

// Countdown State
let countdown = 3;
let isCountingDown = false;
let countdownTicks = 0;

// HUD Elements
const hudElement = document.getElementById('game-hud');
const hudScore = document.getElementById('hud-score');
const hudTimer = document.getElementById('hud-timer');
const hudPlayerName = document.getElementById('hud-player-name');
const mainTitle = document.getElementById('main-title');

function triggerShake() {
    canvas.classList.remove('shake-canvas');
    void canvas.offsetWidth;
    canvas.classList.add('shake-canvas');
    setTimeout(() => canvas.classList.remove('shake-canvas'), 400);
}

// --- WORLD & OBSTACLE GENERATION ---

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh, padding = 0) {
    return ax < bx + bw + padding &&
           ax + aw + padding > bx &&
           ay < by + bh + padding &&
           ay + ah + padding > by;
}

function isInsideBridgeCorridor(x, w) {
    const cx = x + w / 2;
    for (const b of bridges) {
        if (cx >= b.x + 8 && cx <= b.x + b.width - 8) {
            return true;
        }
    }
    return false;
}

function collidesWithEnvironment(x, y, w, h, ignoreRiver = false, ignoreBorder = false) {
    // World boundaries (inside natural hedge)
    if (!ignoreBorder) {
        const border = 14;
        if (x < border || y < border || x + w > WORLD_WIDTH - border || y + h > WORLD_HEIGHT - border) {
            return true;
        }
    }

    // House collision (solid base of the house in background.webp)
    if (rectsOverlap(x + 6, y + h * 0.5, w - 12, h * 0.45, house.x + 10, house.y + 40, house.width - 20, house.height - 50)) {
        return true;
    }

    // River collision: allow crossing seamlessly inside bridge horizontal corridor
    const footX = x + 8;
    const footW = w - 16;
    const footY = y + h - 14;
    const footH = 14;
    if (!ignoreRiver && rectsOverlap(footX, footY, footW, footH, 0, river.y, WORLD_WIDTH, river.height)) {
        if (!isInsideBridgeCorridor(x, w)) {
            return true;
        }
    }

    // Natural obstacles (rocks, trees, bushes)
    for (const obs of obstacles) {
        if (rectsOverlap(x + 6, y + h * 0.5, w - 12, h * 0.45, obs.hx, obs.hy, obs.hw, obs.hh)) {
            return true;
        }
    }

    return false;
}

function isNearExtendedPath(x, y, w, h) {
    // Keep clear of the south and east paths extending out of background.webp
    const cx = x + w / 2;
    const cy = y + h / 2;
    // South path corridor (from clearing south exit down to west bridge & southern woods)
    if (cx > 450 && cx < 630 && cy > clearing.y + clearing.height - 60 && cy < 1160) return true;
    // East path corridor (from clearing east exit down to east bridge & south-east woods)
    if (cx > 1110 && cx < 1360 && cy > clearing.y + 310 && cy < 1160) return true;
    return false;
}

function addObstacleIfClear(type, x, y, allowClearingEdge = false) {
    let w = 68, h = 86, hx = x + 18, hy = y + 54, hw = 32, hh = 26;
    if (type === 'rock') {
        w = 50; h = 40;
        hx = x + 6; hy = y + 12; hw = 38; hh = 22;
    } else if (type === 'bush') {
        w = 48; h = 42;
        hx = x + 6; hy = y + 14; hw = 36; hh = 22;
    }

    if (x < 24 || y < 20 || x + w > WORLD_WIDTH - 24 || y + h > WORLD_HEIGHT - 24) return false;
    if (!allowClearingEdge && rectsOverlap(x, y, w, h, clearing.x + 16, clearing.y + 16, clearing.width - 32, clearing.height - 32, 16)) return false;
    if (rectsOverlap(x, y, w, h, house.x, house.y, house.width, house.height, 45)) return false;
    if (rectsOverlap(x, y, w, h, coop.x, coop.y, coop.width, coop.height, 45)) return false;
    if (rectsOverlap(x, y, w, h, 0, river.y, WORLD_WIDTH, river.height, 26)) return false;
    if (bridges.some(b => rectsOverlap(x, y, w, h, b.x - 24, b.y - 60, b.width + 48, b.height + 120))) return false;
    if (isNearExtendedPath(x, y, w, h)) return false;
    if (obstacles.some(o => rectsOverlap(x, y, w, h, o.x, o.y, o.w, o.h, allowClearingEdge ? 10 : 28))) return false;
    // Guarantee enough hitbox clearance so neither player (36px) nor animals (28px) can get wedged
    const minHitboxGap = allowClearingEdge ? 38 : 48;
    if (obstacles.some(o => rectsOverlap(hx, hy, hw, hh, o.hx, o.hy, o.hw, o.hh, minHitboxGap))) return false;

    obstacles.push({
        type, x, y, w, h, hx, hy, hw, hh,
        swayOffset: Math.random() * Math.PI * 2,
        hasMushrooms: Math.random() < 0.35
    });
    return true;
}

function generateObstacles() {
    obstacles = [];

    // 1. Place border pine trees around clearing edges to hide rectangular seams seamlessly
    const cx = clearing.x;
    const cy = clearing.y;
    const cw = clearing.width;
    const ch = clearing.height;
    const edgeTrees = [
        // Left edge of clearing
        [cx - 35, cy + 5], [cx - 45, cy + 95], [cx - 38, cy + 195], [cx - 42, cy + 300], [cx - 36, cy + 405], [cx - 32, cy + 500],
        // Right edge of clearing (skip east path cy + 300..430)
        [cx + cw - 32, cy + 5], [cx + cw - 26, cy + 105], [cx + cw - 34, cy + 200], [cx + cw - 28, cy + 445], [cx + cw - 35, cy + 525],
        // Top edge of clearing
        [cx + 40, cy - 28], [cx + 135, cy - 32], [cx + 235, cy - 26], [cx + 340, cy - 30], [cx + 460, cy - 28], [cx + 565, cy - 32], [cx + 670, cy - 26],
        // Bottom edge of clearing (skip south path cx + 85..220)
        [cx + 15, cy + ch - 45], [cx + 245, cy + ch - 40], [cx + 345, cy + ch - 45], [cx + 455, cy + ch - 38], [cx + 565, cy + ch - 45], [cx + 675, cy + ch - 42]
    ];
    edgeTrees.forEach(([tx, ty]) => {
        addObstacleIfClear('tree', tx + (Math.random() - 0.5) * 14, ty + (Math.random() - 0.5) * 12, true);
    });

    // 2. Scatter forest trees, mossy rocks & bushes across the outer world
    const types = ['tree', 'tree', 'rock', 'bush'];
    let attempts = 0;
    while (obstacles.length < 62 && attempts < 550) {
        attempts++;
        const type = types[Math.floor(Math.random() * types.length)];
        const x = 40 + Math.random() * (WORLD_WIDTH - 140);
        const y = 40 + Math.random() * (WORLD_HEIGHT - 140);
        addObstacleIfClear(type, x, y, false);
    }

    // Sort once by base Y for clean depth overlap between trees
    obstacles.sort((a, b) => (a.y + a.h) - (b.y + b.h));

    // Build pathfinding grid matching the new obstacle layout
    buildNavGrid();
}

// --- NAVIGATION GRID (A*), SAFE SPAWN & UNSTUCK HELPERS ---

const NAV_CELL = 40;
const NAV_COLS = Math.floor(WORLD_WIDTH / NAV_CELL);
const NAV_ROWS = Math.floor(WORLD_HEIGHT / NAV_CELL);
let navGrid = new Uint8Array(NAV_COLS * NAV_ROWS);

function buildNavGrid() {
    navGrid = new Uint8Array(NAV_COLS * NAV_ROWS);
    for (let row = 0; row < NAV_ROWS; row++) {
        for (let col = 0; col < NAV_COLS; col++) {
            const x = col * NAV_CELL;
            const y = row * NAV_CELL;
            navGrid[row * NAV_COLS + col] = collidesWithEnvironment(x, y, NAV_CELL, NAV_CELL) ? 0 : 1;
        }
    }
}

function isNavCellWalkable(col, row) {
    if (col < 0 || col >= NAV_COLS || row < 0 || row >= NAV_ROWS) return false;
    return navGrid[row * NAV_COLS + col] === 1;
}

function findNearestWalkableCell(col, row, maxRadius = 8) {
    const sc = Math.max(0, Math.min(NAV_COLS - 1, col));
    const sr = Math.max(0, Math.min(NAV_ROWS - 1, row));
    if (isNavCellWalkable(sc, sr)) return { col: sc, row: sr };

    for (let r = 1; r <= maxRadius; r++) {
        let best = null;
        let bestDist = Infinity;
        for (let dr = -r; dr <= r; dr++) {
            for (let dc = -r; dc <= r; dc++) {
                if (Math.abs(dr) !== r && Math.abs(dc) !== r) continue;
                const nc = sc + dc;
                const nr = sr + dr;
                if (!isNavCellWalkable(nc, nr)) continue;
                const d = dc * dc + dr * dr;
                if (d < bestDist) {
                    bestDist = d;
                    best = { col: nc, row: nr };
                }
            }
        }
        if (best) return best;
    }
    return null;
}

function findNavPath(startX, startY, goalX, goalY) {
    const startCell = findNearestWalkableCell(Math.floor(startX / NAV_CELL), Math.floor(startY / NAV_CELL));
    const goalCell = findNearestWalkableCell(Math.floor(goalX / NAV_CELL), Math.floor(goalY / NAV_CELL));
    if (!startCell || !goalCell) return [];

    const total = NAV_COLS * NAV_ROWS;
    const startIdx = startCell.row * NAV_COLS + startCell.col;
    const goalIdx = goalCell.row * NAV_COLS + goalCell.col;
    if (startIdx === goalIdx) return [{ x: goalX, y: goalY }];

    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const fScore = new Float32Array(total);
    fScore.fill(Infinity);
    const cameFrom = new Int32Array(total);
    cameFrom.fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);

    const open = [startIdx];
    inOpen[startIdx] = 1;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(goalCell.col - startCell.col, goalCell.row - startCell.row);

    const dirs = [
        [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
        [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]
    ];

    while (open.length > 0) {
        let bestPos = 0;
        let current = open[0];
        let bestF = fScore[current];
        for (let i = 1; i < open.length; i++) {
            const idx = open[i];
            if (fScore[idx] < bestF) {
                bestF = fScore[idx];
                current = idx;
                bestPos = i;
            }
        }

        if (current === goalIdx) {
            const path = [];
            let cur = current;
            while (cur !== -1 && cur !== startIdx) {
                const c = cur % NAV_COLS;
                const r = Math.floor(cur / NAV_COLS);
                path.push({ x: c * NAV_CELL + NAV_CELL / 2, y: r * NAV_CELL + NAV_CELL / 2 });
                cur = cameFrom[cur];
            }
            path.reverse();
            return path;
        }

        open[bestPos] = open[open.length - 1];
        open.pop();
        inOpen[current] = 0;
        closed[current] = 1;

        const cc = current % NAV_COLS;
        const cr = Math.floor(current / NAV_COLS);

        for (const [dc, dr, cost] of dirs) {
            const nc = cc + dc;
            const nr = cr + dr;
            if (!isNavCellWalkable(nc, nr)) continue;
            // Prevent cutting across corners of obstacles or riverbanks
            if (dc !== 0 && dr !== 0) {
                if (!isNavCellWalkable(cc + dc, cr) || !isNavCellWalkable(cc, cr + dr)) continue;
            }
            const nIdx = nr * NAV_COLS + nc;
            if (closed[nIdx]) continue;
            const tentativeG = gScore[current] + cost;
            if (tentativeG < gScore[nIdx]) {
                cameFrom[nIdx] = current;
                gScore[nIdx] = tentativeG;
                fScore[nIdx] = tentativeG + Math.hypot(goalCell.col - nc, goalCell.row - nr);
                if (!inOpen[nIdx]) {
                    open.push(nIdx);
                    inOpen[nIdx] = 1;
                }
            }
        }
    }

    return [];
}

function nudgeOutOfObstacles(entity, ignoreRiver = false, ignoreBorder = false) {
    if (!collidesWithEnvironment(entity.x, entity.y, entity.width, entity.height, ignoreRiver, ignoreBorder)) {
        return true;
    }
    const baseX = entity.x;
    const baseY = entity.y;
    for (let radius = 4; radius <= 120; radius += 4) {
        const steps = 16;
        for (let i = 0; i < steps; i++) {
            const angle = (i / steps) * Math.PI * 2;
            const tx = baseX + Math.cos(angle) * radius;
            const ty = baseY + Math.sin(angle) * radius;
            if (!collidesWithEnvironment(tx, ty, entity.width, entity.height, ignoreRiver, ignoreBorder)) {
                entity.x = tx;
                entity.y = ty;
                return true;
            }
        }
    }
    return false;
}

function chooseClearEscapeAngle(entity, preferredAngle, ignoreRiver = false, ignoreBorder = false) {
    const offsets = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.35, -2.35, Math.PI];
    const probeDist = 14;
    for (const off of offsets) {
        const angle = preferredAngle + off;
        const tx = entity.x + Math.cos(angle) * probeDist;
        const ty = entity.y + Math.sin(angle) * probeDist;
        if (!collidesWithEnvironment(tx, ty, entity.width, entity.height, ignoreRiver, ignoreBorder)) {
            return angle;
        }
    }
    return preferredAngle + Math.PI;
}

function drawMushroomCluster(mx, my) {
    // 2 small red-capped mushrooms with white spots matching background.webp
    const caps = [
        { dx: 0, dy: 0, r: 4.5 },
        { dx: 7, dy: 2, r: 3.5 }
    ];
    caps.forEach(c => {
        ctx.fillStyle = '#f5e6c8';
        ctx.fillRect(mx + c.dx - 1.5, my + c.dy, 3, 4);
        ctx.fillStyle = '#c0392b';
        ctx.beginPath();
        ctx.arc(mx + c.dx, my + c.dy, c.r, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mx + c.dx - 1.5, my + c.dy - c.r * 0.65, 1.5, 1.5);
        ctx.fillRect(mx + c.dx + 0.8, my + c.dy - c.r * 0.45, 1.2, 1.2);
    });
}

function drawPineTier(cx, topY, halfW, tierH, sway) {
    // Dark pixel-art outline
    ctx.fillStyle = '#0c2214';
    ctx.beginPath();
    ctx.moveTo(cx + sway, topY - 2);
    ctx.lineTo(cx - halfW - 2, topY + tierH + 2);
    ctx.lineTo(cx + halfW + 2, topY + tierH + 2);
    ctx.closePath();
    ctx.fill();

    // Deep pine green base
    ctx.fillStyle = '#144a26';
    ctx.beginPath();
    ctx.moveTo(cx + sway, topY);
    ctx.lineTo(cx - halfW, topY + tierH);
    ctx.lineTo(cx + halfW, topY + tierH);
    ctx.closePath();
    ctx.fill();

    // Mid green lit left/center side
    ctx.fillStyle = '#216b35';
    ctx.beginPath();
    ctx.moveTo(cx + sway, topY + 2);
    ctx.lineTo(cx - halfW + 3, topY + tierH - 1);
    ctx.lineTo(cx + halfW * 0.35, topY + tierH - 1);
    ctx.closePath();
    ctx.fill();

    // Bright foliage highlight
    ctx.fillStyle = '#328e48';
    ctx.beginPath();
    ctx.moveTo(cx + sway, topY + 3);
    ctx.lineTo(cx - halfW * 0.45, topY + tierH * 0.65);
    ctx.lineTo(cx + halfW * 0.1, topY + tierH * 0.65);
    ctx.closePath();
    ctx.fill();
}

function drawSingleObstacle(obs, time) {
    ctx.save();
    if (obs.type === 'tree') {
        const cx = obs.x + obs.w / 2;
        const baseY = obs.y + obs.h;

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.ellipse(cx, baseY - 5, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trunk with dark outline & bark shading
        ctx.fillStyle = '#2c1810';
        ctx.fillRect(cx - 8, baseY - 26, 16, 22);
        ctx.fillStyle = '#6b4226';
        ctx.fillRect(cx - 6, baseY - 25, 8, 19);
        ctx.fillStyle = '#4e2e19';
            ctx.fillRect(cx + 2, baseY - 25, 4, 19);

            // 3 tiered pine layers matching background.webp style
            const sway = Math.sin(time * 1.4 + obs.swayOffset) * 2.2;
            drawPineTier(cx, obs.y + 34, 28, 30, sway * 0.4);
            drawPineTier(cx, obs.y + 18, 22, 26, sway * 0.7);
            drawPineTier(cx, obs.y + 3, 15, 22, sway);

            if (obs.hasMushrooms) {
                drawMushroomCluster(cx + 12, baseY - 7);
            }
        } else if (obs.type === 'rock') {
            const cx = obs.x + obs.w / 2;
            const by = obs.y + obs.h;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
            ctx.beginPath();
            ctx.ellipse(cx, by - 3, 23, 8, 0, 0, Math.PI * 2);
            ctx.fill();

            // Dark outline
            ctx.fillStyle = '#1b2327';
            ctx.beginPath();
            ctx.moveTo(obs.x + 4, by - 5);
            ctx.lineTo(obs.x + 9, obs.y + 9);
            ctx.lineTo(obs.x + 25, obs.y + 3);
            ctx.lineTo(obs.x + obs.w - 5, obs.y + 12);
            ctx.lineTo(obs.x + obs.w - 3, by - 5);
            ctx.closePath();
            ctx.fill();

            // Rock body
            ctx.fillStyle = '#5f6c72';
            ctx.beginPath();
            ctx.moveTo(obs.x + 7, by - 7);
            ctx.lineTo(obs.x + 11, obs.y + 11);
            ctx.lineTo(obs.x + 25, obs.y + 5);
            ctx.lineTo(obs.x + obs.w - 7, obs.y + 14);
            ctx.lineTo(obs.x + obs.w - 5, by - 7);
            ctx.closePath();
            ctx.fill();

            // Lit stone facet
            ctx.fillStyle = '#8a99a0';
            ctx.beginPath();
            ctx.moveTo(obs.x + 11, obs.y + 12);
            ctx.lineTo(obs.x + 25, obs.y + 6);
            ctx.lineTo(obs.x + obs.w - 13, obs.y + 14);
            ctx.lineTo(obs.x + 22, obs.y + 22);
            ctx.closePath();
            ctx.fill();

            // Moss cap matching background.webp rocks
            ctx.fillStyle = '#3b8c38';
            ctx.beginPath();
            ctx.ellipse(obs.x + 24, obs.y + 9, 11, 4.5, -0.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#66b850';
            ctx.beginPath();
            ctx.ellipse(obs.x + 22, obs.y + 8, 7, 2.5, -0.1, 0, Math.PI * 2);
            ctx.fill();

            if (obs.hasMushrooms) {
                drawMushroomCluster(obs.x + obs.w - 10, by - 6);
            }
        } else {
            // Pixel-art style berry bush
            const cx = obs.x + obs.w / 2;
            const by = obs.y + obs.h;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.beginPath();
            ctx.ellipse(cx, by - 4, 21, 7, 0, 0, Math.PI * 2);
            ctx.fill();

            // Dark outline
            ctx.fillStyle = '#0f2d19';
            ctx.beginPath();
            ctx.arc(obs.x + 15, obs.y + 23, 14, 0, Math.PI * 2);
            ctx.arc(obs.x + 33, obs.y + 23, 14, 0, Math.PI * 2);
            ctx.arc(obs.x + 24, obs.y + 14, 15, 0, Math.PI * 2);
            ctx.fill();

            // Mid green
            ctx.fillStyle = '#257038';
            ctx.beginPath();
            ctx.arc(obs.x + 15, obs.y + 22, 12, 0, Math.PI * 2);
            ctx.arc(obs.x + 33, obs.y + 22, 12, 0, Math.PI * 2);
            ctx.arc(obs.x + 24, obs.y + 14, 13, 0, Math.PI * 2);
            ctx.fill();

            // Highlight clusters
            ctx.fillStyle = '#3da352';
            ctx.beginPath();
            ctx.arc(obs.x + 15, obs.y + 18, 7, 0, Math.PI * 2);
            ctx.arc(obs.x + 26, obs.y + 11, 8, 0, Math.PI * 2);
            ctx.fill();

            // Red berries with shine
            const berries = [[16, 18], [29, 14], [25, 25], [34, 21]];
            berries.forEach(([bx, byOff]) => {
                ctx.fillStyle = '#e74c3c';
                ctx.beginPath();
                ctx.arc(obs.x + bx, obs.y + byOff, 2.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffd1d1';
                ctx.fillRect(obs.x + bx - 1, obs.y + byOff - 1.5, 1.2, 1.2);
            });
    }
    ctx.restore();
}

// --- GRAPHICS & ATMOSPHERE ---

// Dynamic Foliage across the entire world (grass, flowers, pebbles & mushrooms)
let foliageItems = [];
let riverDetails = { lilies: [], reeds: [] };

function generateFoliage() {
    foliageItems = [];
    const types = ['grass', 'grass', 'flower', 'pebble', 'mushroom'];
    for (let i = 0; i < 300; i++) {
        const type = types[Math.floor(Math.random() * types.length)];
        const x = 20 + Math.random() * (WORLD_WIDTH - 40);
        const y = 20 + Math.random() * (WORLD_HEIGHT - 40);

        if (rectsOverlap(x, y, 10, 10, house.x, house.y, house.width, house.height, 10)) continue;
        if (rectsOverlap(x, y, 10, 10, coop.x, coop.y, coop.width, coop.height, 10)) continue;
        if (rectsOverlap(x, y, 10, 10, 0, river.y, WORLD_WIDTH, river.height, 14)) continue;

        let color;
        let size = 3 + Math.random() * 5;
        if (type === 'grass') {
            color = `hsl(${115 + Math.random() * 25}, ${55 + Math.random() * 20}%, ${28 + Math.random() * 18}%)`;
            size = 4 + Math.random() * 6;
        } else if (type === 'flower') {
            const flowerColors = ['#ff6b6b', '#feca57', '#ff9ff3', '#54a0ff', '#ffffff'];
            color = flowerColors[Math.floor(Math.random() * flowerColors.length)];
            size = 3 + Math.random() * 3;
        } else if (type === 'mushroom') {
            color = '#e74c3c';
            size = 4;
        } else {
            color = `hsl(0, 0%, ${50 + Math.random() * 20}%)`;
            size = 2 + Math.random() * 4;
        }
        foliageItems.push({ type, x, y, size, color, sway: Math.random() * Math.PI * 2 });
    }

    // Generate deterministic water lilies & riverbank reeds
    riverDetails.lilies = [];
    riverDetails.reeds = [];
    for (let lx = 60; lx < WORLD_WIDTH - 60; lx += 135) {
        const x = lx + (Math.random() - 0.5) * 60;
        if (bridges.some(b => x > b.x - 25 && x < b.x + b.width + 25)) continue;
        riverDetails.lilies.push({
            x,
            y: river.y + 18 + Math.random() * (river.height - 36),
            r: 8 + Math.random() * 4,
            angle: Math.random() * Math.PI * 2,
            hasFlower: Math.random() < 0.45,
            phase: Math.random() * Math.PI * 2
        });
    }
    for (let rx = 30; rx < WORLD_WIDTH - 30; rx += 55) {
        if (bridges.some(b => rx > b.x - 16 && rx < b.x + b.width + 16)) continue;
        if (Math.random() < 0.65) {
            riverDetails.reeds.push({
                x: rx + (Math.random() - 0.5) * 20,
                y: Math.random() < 0.5 ? river.y - 2 : river.y + river.height + 4,
                phase: Math.random() * Math.PI * 2
            });
        }
    }
}

function drawFoliage() {
    const time = Date.now() / 1000;
    foliageItems.forEach(item => {
        if (item.x < camera.x - 20 || item.x > camera.x + SCREEN_WIDTH + 20 ||
            item.y < camera.y - 20 || item.y > camera.y + SCREEN_HEIGHT + 20) {
            return;
        }

        ctx.save();
        if (item.type === 'grass') {
            const sway = Math.sin(time * 1.5 + item.sway) * 2;
            ctx.fillStyle = item.color;
            ctx.beginPath();
            ctx.moveTo(item.x, item.y);
            ctx.lineTo(item.x - item.size / 3, item.y - item.size);
            ctx.lineTo(item.x + sway, item.y - item.size * 1.5);
            ctx.lineTo(item.x + item.size / 3, item.y - item.size);
            ctx.closePath();
            ctx.fill();
        } else if (item.type === 'flower') {
            ctx.strokeStyle = '#2d8a4e';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(item.x, item.y);
            ctx.lineTo(item.x, item.y - item.size * 2);
            ctx.stroke();

            ctx.fillStyle = item.color;
            ctx.beginPath();
            ctx.arc(item.x, item.y - item.size * 2, item.size, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffd93d';
            ctx.beginPath();
            ctx.arc(item.x, item.y - item.size * 2, item.size * 0.4, 0, Math.PI * 2);
            ctx.fill();
        } else if (item.type === 'mushroom') {
            drawMushroomCluster(item.x, item.y);
        } else {
            ctx.fillStyle = item.color;
            ctx.beginPath();
            ctx.ellipse(item.x, item.y, item.size, item.size * 0.6, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    });
}

// --- DÉCOR : cache hors-écran du terrain statique ---
// Le fond (dégradé, sentiers, clairière, rives et eau au repos) est peint une seule fois
// dans un canvas hors-écran à la résolution d'affichage, puis recopié par simple blit.
function buildTerrainCache() {
    if (!bgImg || !bgImg.complete || bgImg.naturalWidth === 0) return false;
    const dpr = renderDpr || 1;
    const cache = document.createElement('canvas');
    cache.width = WORLD_WIDTH * dpr;
    cache.height = WORLD_HEIGHT * dpr;
    const g = cache.getContext('2d');
    if (!g) return false;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    paintStaticTerrain(g);
    terrainCanvas = cache;
    terrainDpr = dpr;
    return true;
}

function paintStaticTerrain(g) {
    // Rich forest meadow background matching background.webp palette
    const bgGrad = g.createRadialGradient(
        clearing.x + clearing.width / 2, clearing.y + clearing.height / 2, 300,
        WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 1100
    );
    bgGrad.addColorStop(0, '#2a6f33');
    bgGrad.addColorStop(0.6, '#21592b');
    bgGrad.addColorStop(1, '#163d1e');
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle meadow patches outside clearing for organic texture
    g.save();
    g.fillStyle = 'rgba(56, 142, 60, 0.22)';
    for (let px = 80; px < WORLD_WIDTH; px += 190) {
        for (let py = 80; py < WORLD_HEIGHT; py += 170) {
            if (rectsOverlap(px, py, 90, 60, clearing.x, clearing.y, clearing.width, clearing.height)) continue;
            g.beginPath();
            g.ellipse(px + ((py * 13) % 40), py + ((px * 7) % 30), 55, 32, 0.2, 0, Math.PI * 2);
            g.fill();
        }
    }
    g.restore();

    // Extended dirt paths connecting background.webp exits to the bridges & southern woods
    g.save();
    g.strokeStyle = '#8b5e3c';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = 48;
    g.beginPath();
    // South exit from background.webp -> West Bridge -> South forest
    g.moveTo(clearing.x + 158, clearing.y + clearing.height - 25);
    g.quadraticCurveTo(555, clearing.y + clearing.height + 65, bridges[0].x + bridges[0].width / 2, river.y);
    g.moveTo(bridges[0].x + bridges[0].width / 2, river.y + river.height);
    g.quadraticCurveTo(530, river.y + river.height + 70, 420, 1150);
    // East exit from background.webp -> East Bridge -> South-East forest
    g.moveTo(clearing.x + clearing.width - 25, clearing.y + 372);
    g.quadraticCurveTo(1235, clearing.y + 455, bridges[1].x + bridges[1].width / 2, river.y);
    g.moveTo(bridges[1].x + bridges[1].width / 2, river.y + river.height);
    g.quadraticCurveTo(1210, river.y + river.height + 70, 1340, 1150);
    g.stroke();

    // Lighter inner path highlight
    g.strokeStyle = '#a0724d';
    g.lineWidth = 30;
    g.stroke();
    g.restore();

    // Central clearing (background.webp with house & coop)
    if (bgImg && bgImg.complete && bgImg.naturalWidth !== 0) {
        // Le décor est un raster lissé (suréchantillonné en 1600x1200) : lissage uniquement pour lui
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(bgImg, clearing.x, clearing.y, clearing.width, clearing.height);
        g.imageSmoothingEnabled = false;

        // Soft feathered edge blend so background.webp integrates seamlessly into the forest
        const feather = 48;
        g.save();
        // Top fade
        let gTop = g.createLinearGradient(0, clearing.y, 0, clearing.y + feather);
        gTop.addColorStop(0, '#225b2b');
        gTop.addColorStop(1, 'rgba(34, 91, 43, 0)');
        g.fillStyle = gTop;
        g.fillRect(clearing.x, clearing.y, clearing.width, feather);

        // Bottom fade (skip around south path exit)
        let gBot = g.createLinearGradient(0, clearing.y + clearing.height - feather, 0, clearing.y + clearing.height);
        gBot.addColorStop(0, 'rgba(34, 91, 43, 0)');
        gBot.addColorStop(1, '#235e2c');
        g.fillStyle = gBot;
        g.fillRect(clearing.x, clearing.y + clearing.height - feather, 115, feather);
        g.fillRect(clearing.x + 205, clearing.y + clearing.height - feather, clearing.width - 205, feather);

        // Left fade
        let gLeft = g.createLinearGradient(clearing.x, 0, clearing.x + feather, 0);
        gLeft.addColorStop(0, '#225b2b');
        gLeft.addColorStop(1, 'rgba(34, 91, 43, 0)');
        g.fillStyle = gLeft;
        g.fillRect(clearing.x, clearing.y, feather, clearing.height);

        // Right fade (skip around east path exit)
        let gRight = g.createLinearGradient(clearing.x + clearing.width - feather, 0, clearing.x + clearing.width, 0);
        gRight.addColorStop(0, 'rgba(34, 91, 43, 0)');
        gRight.addColorStop(1, '#235e2c');
        g.fillStyle = gRight;
        g.fillRect(clearing.x + clearing.width - feather, clearing.y, feather, 330);
        g.fillRect(clearing.x + clearing.width - feather, clearing.y + 415, feather, clearing.height - 415);
        g.restore();
    }

    // Assombrissement progressif des bords du monde : profondeur de la lisière
    const edgeShade = 56;
    let edgeGrad = g.createLinearGradient(0, 0, 0, edgeShade);
    edgeGrad.addColorStop(0, 'rgba(6, 21, 12, 0.55)');
    edgeGrad.addColorStop(1, 'rgba(6, 21, 12, 0)');
    g.fillStyle = edgeGrad;
    g.fillRect(0, 0, WORLD_WIDTH, edgeShade);

    edgeGrad = g.createLinearGradient(0, WORLD_HEIGHT - edgeShade, 0, WORLD_HEIGHT);
    edgeGrad.addColorStop(0, 'rgba(6, 21, 12, 0)');
    edgeGrad.addColorStop(1, 'rgba(6, 21, 12, 0.6)');
    g.fillStyle = edgeGrad;
    g.fillRect(0, WORLD_HEIGHT - edgeShade, WORLD_WIDTH, edgeShade);

    edgeGrad = g.createLinearGradient(0, 0, edgeShade, 0);
    edgeGrad.addColorStop(0, 'rgba(6, 21, 12, 0.5)');
    edgeGrad.addColorStop(1, 'rgba(6, 21, 12, 0)');
    g.fillStyle = edgeGrad;
    g.fillRect(0, 0, edgeShade, WORLD_HEIGHT);

    edgeGrad = g.createLinearGradient(WORLD_WIDTH - edgeShade, 0, WORLD_WIDTH, 0);
    edgeGrad.addColorStop(0, 'rgba(6, 21, 12, 0)');
    edgeGrad.addColorStop(1, 'rgba(6, 21, 12, 0.5)');
    g.fillStyle = edgeGrad;
    g.fillRect(WORLD_WIDTH - edgeShade, 0, edgeShade, WORLD_HEIGHT);

    // Animated River: static part cached (earthy banks + water gradient)
    g.save();
    // Sandy/earthy riverbanks with dark trim
    g.fillStyle = '#5c4b37';
    g.fillRect(0, river.y - 8, WORLD_WIDTH, river.height + 16);
    g.fillStyle = '#9c8562';
    g.fillRect(0, river.y - 5, WORLD_WIDTH, river.height + 10);

    // Water gradient
    const waterGrad = g.createLinearGradient(0, river.y, 0, river.y + river.height);
    waterGrad.addColorStop(0, '#1976d2');
    waterGrad.addColorStop(0.5, '#29b6f6');
    waterGrad.addColorStop(1, '#1565c0');
    g.fillStyle = waterGrad;
    g.fillRect(0, river.y, WORLD_WIDTH, river.height);

    // Subtle dark edge under north bank
    g.fillStyle = 'rgba(13, 45, 92, 0.35)';
    g.fillRect(0, river.y, WORLD_WIDTH, 7);
    g.restore();
}

// Éléments animés de la rivière (au-dessus de l'eau en cache)
function drawRiverLife() {
    const time = Date.now() / 1000;
    ctx.save();

    // Flowing water ripples
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    for (let wx = ((time * 45) % 120) - 120; wx < WORLD_WIDTH; wx += 120) {
        ctx.beginPath();
        ctx.moveTo(wx, river.y + 22);
        ctx.quadraticCurveTo(wx + 25, river.y + 16, wx + 50, river.y + 22);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(wx + 55, river.y + 49);
        ctx.quadraticCurveTo(wx + 80, river.y + 55, wx + 105, river.y + 49);
        ctx.stroke();
    }

    // Water lilies
    riverDetails.lilies.forEach(lily => {
        if (lily.x < camera.x - 30 || lily.x > camera.x + SCREEN_WIDTH + 30) return;
        const bobY = Math.sin(time * 2 + lily.phase) * 1.5;
        ctx.save();
        ctx.translate(lily.x, lily.y + bobY);
        ctx.rotate(lily.angle);
        ctx.fillStyle = '#1b5e20';
        ctx.beginPath();
        ctx.arc(0, 0, lily.r + 1.5, 0.25, Math.PI * 2 - 0.25);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#4caf50';
        ctx.beginPath();
        ctx.arc(0, 0, lily.r, 0.3, Math.PI * 2 - 0.3);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        if (lily.hasFlower) {
            ctx.fillStyle = '#ffb6c1';
            ctx.beginPath();
            ctx.arc(-1, -1, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff59d';
            ctx.beginPath();
            ctx.arc(-1, -1, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    });

    // Riverbank reeds swaying in the breeze
    riverDetails.reeds.forEach(reed => {
        if (reed.x < camera.x - 20 || reed.x > camera.x + SCREEN_WIDTH + 20) return;
        const sway = Math.sin(time * 2 + reed.phase) * 3;
        ctx.strokeStyle = '#2e7d32';
        ctx.lineWidth = 2;
        for (let k = -1; k <= 1; k++) {
            ctx.beginPath();
            ctx.moveTo(reed.x + k * 4, reed.y);
            ctx.lineTo(reed.x + k * 5 + sway, reed.y - 14 - Math.abs(k) * 2);
            ctx.stroke();
        }
        // Cattail head
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(reed.x + sway - 1.5, reed.y - 15, 3, 5);
    });
    ctx.restore();
}

// Detailed Pixel-Art Wooden Bridges (par-dessus l'eau animée)
function drawBridges() {
    bridges.forEach(b => {
        ctx.save();
        // Water shadow beneath bridge
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.fillRect(b.x + 6, b.y + 8, b.width, b.height);

        // Dark bridge outline
        ctx.fillStyle = '#3e2723';
        ctx.fillRect(b.x - 3, b.y - 2, b.width + 6, b.height + 4);

        // Alternating wooden planks with nails
        const plankH = 11;
        let idx = 0;
        for (let py = b.y; py < b.y + b.height; py += plankH) {
            const h = Math.min(plankH - 1, b.y + b.height - py);
            ctx.fillStyle = (idx % 2 === 0) ? '#9e704c' : '#8a5d3b';
            ctx.fillRect(b.x, py, b.width, h);
            ctx.fillStyle = '#4e342e';
            ctx.fillRect(b.x, py + h, b.width, 1.5);

            // Plank nails
            ctx.fillStyle = '#3e2723';
            ctx.fillRect(b.x + 10, py + 3, 2, 2);
            ctx.fillRect(b.x + b.width - 12, py + 3, 2, 2);
            idx++;
        }

        // Side rails & corner posts
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(b.x - 5, b.y, 9, b.height);
        ctx.fillRect(b.x + b.width - 4, b.y, 9, b.height);

        const posts = [
            [b.x - 6, b.y - 3],
            [b.x + b.width - 6, b.y - 3],
            [b.x - 6, b.y + b.height - 9],
            [b.x + b.width - 6, b.y + b.height - 9]
        ];
        posts.forEach(([px, py]) => {
            ctx.fillStyle = '#3e2723';
            ctx.fillRect(px, py, 12, 12);
            ctx.fillStyle = '#b5845d';
            ctx.fillRect(px + 2, py + 2, 8, 8);
        });
        ctx.restore();
    });
}

function drawWorldTerrain() {
    if ((!terrainCanvas || terrainDpr !== renderDpr) && bgImg.complete && bgImg.naturalWidth !== 0) {
        buildTerrainCache();
    }

    if (terrainCanvas) {
        // Blit 1:1 de la portion visible du décor statique (pixels alignés, aucun lissage)
        const sx = Math.max(0, Math.floor(camera.x) - 2);
        const sy = Math.max(0, Math.floor(camera.y) - 2);
        const sw = Math.min(WORLD_WIDTH - sx, Math.ceil(SCREEN_WIDTH) + 4);
        const sh = Math.min(WORLD_HEIGHT - sy, Math.ceil(SCREEN_HEIGHT) + 4);
        if (sw > 0 && sh > 0) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(
                terrainCanvas,
                sx * terrainDpr, sy * terrainDpr, sw * terrainDpr, sh * terrainDpr,
                sx, sy, sw, sh
            );
        }
    } else {
        // Avant le chargement du décor : fond uni en attendant le cache
        ctx.fillStyle = '#21592b';
        ctx.fillRect(camera.x, camera.y, SCREEN_WIDTH, SCREEN_HEIGHT);
    }

    drawRiverLife();
    drawBridges();
}

// Shadow system
function drawShadow(x, y, width, height, opacity = 0.25) {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height - 2, width * 0.45, height * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawBuildingShadow(x, y, width, height) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height - 4, width * 0.52, height * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// Footprints behind player & foxes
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

// Central scoring helper: updates score, shows floating text and triggers victory
function addScore(points, x, y, text, color = '#FFD700') {
    if (!points || gameWon) return;
    score += points;
    if (text) floatingTexts.push(new FloatingText(x, y, text, color));
    if (score >= targetScore) winGame();
}

// Victoire : le résultat est enregistré tout de suite, puis plus rien ne peut changer le score
function winGame() {
    if (gameWon) return;
    gameWon = true;
    victoryTicks = 0;
    victoryScreenShown = false;
    saveHighScore();
}

// Après la victoire, seuls les effets visuels vivent encore
function updateVictory() {
    victoryTicks++;
    if (victoryTicks < VICTORY_SCREEN_DELAY && victoryTicks % 9 === 1) spawnFirework();
    else if (Math.random() < 0.05) spawnFirework();
    updateEffects();
    if (victoryTicks >= VICTORY_SCREEN_DELAY && !victoryScreenShown) {
        victoryScreenShown = true;
        showVictoryScreen();
    }
}

// Libellés avec le bon article
function animalWithArticle(type) {
    return (type === 'rabbit' ? 'un ' : 'une ') + animalTypeLabel(type);
}

function animalTypeLabel(type) {
    if (type === 'golden') return "poule d'or";
    if (type === 'chicken') return 'poule';
    return 'lapin';
}

function getRecoveryPenalty(type) {
    if (type === 'golden') return 3;
    if (type === 'chicken') return 1;
    return 0;
}

// Recover an animal stolen by a fleeing fox (with a small point penalty)
function recoverStolenAnimal(fox) {
    if (!fox || !fox.stolenData) return;
    const { type, penalty, recoveredPoints } = fox.stolenData;
    fox.stolenData = null;
    fox.stolenType = null;

    const rescued = new Animal(type);
    rescued.captured = true;
    rescued.points = recoveredPoints;
    rescued.lifeTime = -1;
    const margin = 8;
    rescued.x = coop.x + margin + Math.random() * Math.max(0, coop.width - margin * 2 - rescued.width);
    rescued.y = coop.y + margin + Math.random() * Math.max(0, coop.height - margin * 2 - rescued.height);
    rescued.dx = (Math.random() - 0.5) * 0.5;
    rescued.dy = (Math.random() - 0.5) * 0.5;
    animals.push(rescued);

    const fx = fox.x + fox.width / 2;
    const fy = fox.y - 10;
    const badge = penalty > 0 ? `+${recoveredPoints} (malus -${penalty})` : `+${recoveredPoints} 🦊`;
    if (recoveredPoints > 0) {
        addScore(recoveredPoints, fx, fy, badge, '#a8e6cf');
    } else {
        floatingTexts.push(new FloatingText(fx, fy, 'Récupéré ! (0 pt)', '#a8e6cf'));
    }

    spawnCaptureParticles(fox.x + fox.width / 2, fox.y + fox.height / 2);
    spawnCaptureParticles(coop.x + coop.width / 2, coop.y + coop.height / 2);
    playCaptureSound();
    if (type === 'chicken' || type === 'golden') {
        playChickenSound();
    }

    const ptLabel = recoveredPoints + ' point' + (recoveredPoints > 1 ? 's' : '');
    const penaltyText = penalty > 0 ? ` (malus -${penalty})` : '';
    showHudMessage(`🦊 ${type === 'rabbit' ? 'Lapin récupéré' : animalTypeLabel(type)[0].toUpperCase() + animalTypeLabel(type).slice(1) + ' récupérée'} ! +${ptLabel}${penaltyText}`, '#a8e6cf');
}

// Deliver a captured animal to the coop (player deposit or dog herding)
function deliverAnimalToCoop(animal, source = 'player') {
    if (dog && dog.herdTarget === animal) dog.herdTarget = null;
    animal.herded = false;
    animal.guarded = false;
    animal.carried = false;
    animal.captured = true;
    animal.herdPath = [];
    animal.herdStuckFrames = 0;
    animal.stuckFrames = 0;
    animal.escapeTimer = 0;
    if (animal.type === 'golden') animal.lifeTime = -1;
    const margin = 8;
    animal.x = coop.x + margin + Math.random() * Math.max(0, coop.width - margin * 2 - animal.width);
    animal.y = coop.y + margin + Math.max(0, coop.height - margin * 2 - animal.height);
    animal.dx = (Math.random() - 0.5) * 0.5;
    animal.dy = (Math.random() - 0.5) * 0.5;

    const prefix = (source === 'dog') ? '🐕 +' : '+';
    addScore(animal.points, coop.x + coop.width / 2, coop.y - 10, prefix + animal.points, '#FFD700');
    spawnCaptureParticles(coop.x + coop.width / 2, coop.y + coop.height / 2);
    playCaptureSound();
    if (animal.type === 'chicken' || animal.type === 'golden') {
        playChickenSound();
    }
    if (source === 'dog') {
        showHudMessage("🐕 Le chien a ramené " + animalWithArticle(animal.type) + " ! +" + animal.points + " point" + (animal.points > 1 ? "s" : ""), "#a8e6cf");
    }
}

// Un renard effrayé s'enfuit. Il ne rapporte un point que si Manon l'a chassé en se déplaçant :
// ni l'aboiement du chien, ni une joueuse immobile au poulailler ne font monter le score.
const ACTIVE_PLAYER_TICKS = 45;
function scareFoxAway(fox, byPlayer = false) {
    if (fox.state !== 'hunting') return;
    fox.state = 'fleeing';
    if (byPlayer && player.idleTicks < ACTIVE_PLAYER_TICKS) {
        addScore(1, fox.x + fox.width / 2, fox.y - 6, '+1 🦊', '#ff9f43');
    }
    for (let i = 0; i < 6; i++) {
        const p = new Particle(fox.x + fox.width / 2, fox.y + fox.height / 2, '#ff9f43');
        p.life = 22;
        p.maxLife = 22;
        particles.push(p);
    }
}

// Fallback waypoint for an animal herded by the dog to the coop (uses a bridge to cross the river)
function getHerdedTarget(animal) {
    const cx = animal.x + animal.width / 2;
    const cy = animal.y + animal.height / 2;
    const aligned = isInsideBridgeCorridor(animal.x, animal.width);
    const isSouthOfRiver = cy > river.y + river.height / 2;
    const isOnRiverBand = cy >= river.y - 26 && cy <= river.y + river.height + 16;

    if (isSouthOfRiver || (isOnRiverBand && aligned)) {
        let nearest = bridges[0];
        let best = Infinity;
        for (const b of bridges) {
            const bx = b.x + b.width / 2;
            const d = Math.abs(bx - cx);
            if (d < best) { best = d; nearest = b; }
        }
        const bx = nearest.x + nearest.width / 2;
        if (!aligned) {
            // Rejoindre l'entrée sud du pont le plus proche (bien au sud de la berge)
            return { x: bx, y: river.y + river.height + 40 };
        }
        // Traverser le pont vers le nord (bien au nord de la berge)
        return { x: bx, y: river.y - 50 };
    }
    return { x: coop.x + coop.width / 2, y: coop.y + coop.height / 2 };
}

class Animal {
    constructor(type = 'rabbit') {
        this.type = type;
        if (type === 'golden') {
            this.points = 10;
        } else {
            this.points = (type === 'chicken') ? 2 : 1;
        }
        this.lifeTime = (type === 'golden') ? 600 : -1; // 10s for golden on larger map
        this.removed = false;
        this.animPhase = Math.random() * Math.PI * 2;
        this.reset();
    }

    reset() {
        this.width = 40;
        this.height = 40;

        // Find a valid spawn position not colliding with obstacles or river
        let attempts = 0;
        do {
            this.x = 60 + Math.random() * (WORLD_WIDTH - 160);
            this.y = 60 + Math.random() * (WORLD_HEIGHT - 160);
            attempts++;
        } while (
            attempts < 120 &&
            (collidesWithEnvironment(this.x, this.y, this.width, this.height) ||
             rectsOverlap(this.x, this.y, this.width, this.height, coop.x, coop.y, coop.width, coop.height, 40) ||
             Math.hypot(this.x - player.x, this.y - player.y) < 200)
        );

        // Safety net if random attempts failed
        if (collidesWithEnvironment(this.x, this.y, this.width, this.height)) {
            if (!nudgeOutOfObstacles(this)) {
                this.x = clearing.x + clearing.width / 2 - this.width / 2;
                this.y = clearing.y + clearing.height - 120;
                nudgeOutOfObstacles(this);
            }
        }

        if (this.type === 'golden') {
            this.speed = 2.4;
            this.fleeMultiplier = 1.5; // 3.6 px/frame : rapide mais rattrapable par la joueuse (4.0)
        } else {
            this.speed = (this.type === 'chicken') ? 1.0 : 0.85;
            this.fleeMultiplier = 2.4;
        }

        // Vitesse de déplacement lorsqu'il est ramené par le chien
        this.herdSpeed = (this.type === 'golden') ? 1.75 : (this.type === 'chicken' ? 1.1 : 1.2);

        const angle = Math.random() * Math.PI * 2;
        this.dx = Math.cos(angle) * this.speed;
        this.dy = Math.sin(angle) * this.speed;
        this.changeDirTimer = 0;
        this.captured = false;
        this.carried = false;
        this.herded = false;
        this.guarded = false; // le chien l'a rejoint et le garde immobile
        this.herdPath = [];
        this.herdStuckFrames = 0;
        this.stuckFrames = 0;
        this.escapeTimer = 0;
        this.escapeAngle = 0;
        this.fleeing = false;
        this.alertTimer = 0;
        this.alertCooldown = 0;
    }

    spawnGoldenSparkle() {
        if (this.type !== 'golden') return;
        if (Math.random() < 0.35) {
            const spark = new Particle(this.x + 20, this.y + 20, '#ffd700');
            spark.dx *= 0.3;
            spark.dy *= 0.3;
            spark.life = 20;
            spark.maxLife = 20;
            particles.push(spark);
        }
    }

    update() {
        if (this.captured) {
            const speed = 0.5;
            this.changeDirTimer++;
            if (this.changeDirTimer > 100 + Math.random() * 100) {
                const angle = Math.random() * Math.PI * 2;
                this.dx = Math.cos(angle) * speed;
                this.dy = Math.sin(angle) * speed;
                this.changeDirTimer = 0;
            }

            this.x += this.dx;
            this.y += this.dy;

            const margin = 8;
            if (this.x < coop.x + margin) { this.x = coop.x + margin; this.dx = Math.abs(this.dx); }
            if (this.x + this.width > coop.x + coop.width - margin) { this.x = coop.x + coop.width - this.width - margin; this.dx = -Math.abs(this.dx); }
            if (this.y < coop.y + margin) { this.y = coop.y + margin; this.dy = Math.abs(this.dy); }
            if (this.y + this.height > coop.y + coop.height - margin) { this.y = coop.y + coop.height - this.height - margin; this.dy = -Math.abs(this.dy); }
            return;
        }

        // Carried by the player: held above her head until dropped at the coop.
        // The golden timer is paused while carried, to reward a successful catch.
        if (this.carried) {
            const targetX = player.x + player.width / 2 - this.width / 2;
            const targetY = player.y - this.height - 2;
            this.x += (targetX - this.x) * 0.35;
            this.y += (targetY - this.y) * 0.35;
            this.dx = player.facingLeft ? -1 : 1;
            this.dy = 0;
            this.fleeing = false;
            this.alertTimer = 0;
            this.stuckFrames = 0;
            this.escapeTimer = 0;
            return;
        }

        // Gardé par le chien : l'animal, rassuré, attend sur place que Manon vienne le toucher
        if (this.guarded) {
            this.fleeing = false;
            this.alertTimer = 0;
            this.spawnGoldenSparkle();
            return;
        }

        // Herded by the dog: walks toward the coop via A* pathfinding (bridges & obstacles).
        // Placed BEFORE the golden timer so a golden hen escorted by the dog never expires!
        if (this.herded) {
            this.fleeing = false;
            this.alertTimer = 0;
            this.spawnGoldenSparkle();

            if (rectsOverlap(this.x, this.y, this.width, this.height, coop.x, coop.y, coop.width, coop.height)) {
                deliverAnimalToCoop(this, 'dog');
                return;
            }

            if (collidesWithEnvironment(this.x, this.y, this.width, this.height)) {
                nudgeOutOfObstacles(this);
            }

            const prevX = this.x;
            const prevY = this.y;
            const cx = this.x + this.width / 2;
            const cy = this.y + this.height / 2;
            const coopCx = coop.x + coop.width / 2;
            const coopCy = coop.y + coop.height / 2;

            if (!this.herdPath || this.herdPath.length === 0) {
                this.herdPath = findNavPath(cx, cy, coopCx, coopCy);
            }

            while (this.herdPath.length > 1 && Math.hypot(this.herdPath[0].x - cx, this.herdPath[0].y - cy) < 18) {
                this.herdPath.shift();
            }

            const target = this.herdPath.length > 0 ? this.herdPath[0] : getHerdedTarget(this);
            const tdx = target.x - cx;
            const tdy = target.y - cy;
            const tdist = Math.hypot(tdx, tdy);
            if (tdist > 1) {
                const stepX = (tdx / tdist) * this.herdSpeed;
                const stepY = (tdy / tdist) * this.herdSpeed;
                const blockedX = collidesWithEnvironment(this.x + stepX, this.y, this.width, this.height);
                const blockedY = collidesWithEnvironment(this.x, this.y + stepY, this.width, this.height);
                if (!blockedX) this.x += stepX;
                if (!blockedY) this.y += stepY;
                if (blockedX && blockedY) {
                    const escapeAngle = chooseClearEscapeAngle(this, Math.atan2(stepY, stepX));
                    const ex = Math.cos(escapeAngle) * this.herdSpeed;
                    const ey = Math.sin(escapeAngle) * this.herdSpeed;
                    if (!collidesWithEnvironment(this.x + ex, this.y + ey, this.width, this.height)) {
                        this.x += ex;
                        this.y += ey;
                    } else {
                        nudgeOutOfObstacles(this);
                    }
                }
                this.dx = stepX;
                this.dy = stepY;
            }

            const moved = Math.hypot(this.x - prevX, this.y - prevY);
            if (moved < 0.25) {
                this.herdStuckFrames++;
                if (this.herdStuckFrames >= 14) {
                    this.herdStuckFrames = 0;
                    nudgeOutOfObstacles(this);
                    this.herdPath = findNavPath(this.x + this.width / 2, this.y + this.height / 2, coopCx, coopCy);
                    if (this.herdPath.length > 0) {
                        const nudgeTarget = this.herdPath[0];
                        const na = chooseClearEscapeAngle(this, Math.atan2(nudgeTarget.y - (this.y + this.height / 2), nudgeTarget.x - (this.x + this.width / 2)));
                        const nx = this.x + Math.cos(na) * this.herdSpeed * 2;
                        const ny = this.y + Math.sin(na) * this.herdSpeed * 2;
                        if (!collidesWithEnvironment(nx, ny, this.width, this.height)) {
                            this.x = nx;
                            this.y = ny;
                        }
                    }
                }
            } else {
                this.herdStuckFrames = 0;
            }
            return;
        }

        // Golden Chicken timer + sparkle trail (only ticks while wild & game is active)
        if (this.type === 'golden') {
            this.spawnGoldenSparkle();
            if (!gameWon && this.lifeTime > 0) {
                this.lifeTime--;
                if (this.lifeTime <= 0) {
                    spawnCaptureParticles(this.x + this.width / 2, this.y + this.height / 2);
                    this.removed = true;
                    return;
                }
            }
        }

        // Ensure wild animals are never trapped inside an obstacle/river
        if (collidesWithEnvironment(this.x, this.y, this.width, this.height)) {
            nudgeOutOfObstacles(this);
        }

        // Calculate distance to player
        if (this.alertTimer > 0) this.alertTimer--;
        if (this.alertCooldown > 0) this.alertCooldown--;

        const prevX = this.x;
        const prevY = this.y;
        const dx = (this.x + this.width / 2) - (player.x + player.width / 2);
        const dy = (this.y + this.height / 2) - (player.y + player.height / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (this.escapeTimer > 0) {
            this.escapeTimer--;
            const speed = this.speed * (dist < 160 ? this.fleeMultiplier : 1);
            this.dx = Math.cos(this.escapeAngle) * speed;
            this.dy = Math.sin(this.escapeAngle) * speed;
            this.fleeing = (dist < 160);
        } else if (dist < 160) {
            if (!this.fleeing && this.alertCooldown === 0) {
                this.alertTimer = 36;
                this.alertCooldown = 90;
            }
            this.fleeing = true;
            const angle = Math.atan2(dy, dx);
            this.dx = Math.cos(angle) * this.speed * this.fleeMultiplier;
            this.dy = Math.sin(angle) * this.speed * this.fleeMultiplier;
            this.changeDirTimer = 0;
        } else {
            this.fleeing = false;
            this.changeDirTimer++;
            if (this.changeDirTimer > 60 + Math.random() * 60) {
                const angle = Math.random() * Math.PI * 2;
                this.dx = Math.cos(angle) * this.speed;
                this.dy = Math.sin(angle) * this.speed;
                this.changeDirTimer = 0;
            }
        }

        // Move with obstacle & river avoidance (slide/steer instead of pinning)
        const nextX = this.x + this.dx;
        const blockedX = collidesWithEnvironment(nextX, this.y, this.width, this.height);
        if (!blockedX) {
            this.x = nextX;
        } else if (!this.fleeing) {
            this.dx = -this.dx;
        }

        const nextY = this.y + this.dy;
        const blockedY = collidesWithEnvironment(this.x, nextY, this.width, this.height);
        if (!blockedY) {
            this.y = nextY;
        } else if (!this.fleeing) {
            this.dy = -this.dy;
        }

        const moved = Math.hypot(this.x - prevX, this.y - prevY);
        if ((blockedX && blockedY) || moved < 0.25) {
            this.stuckFrames++;
            if ((blockedX && blockedY) || this.stuckFrames >= 10) {
                this.stuckFrames = 0;
                const desiredAngle = Math.atan2(this.dy, this.dx);
                this.escapeAngle = chooseClearEscapeAngle(this, desiredAngle + (Math.random() < 0.5 ? 0.9 : -0.9));
                this.escapeTimer = 26;
                this.dx = Math.cos(this.escapeAngle) * this.speed;
                this.dy = Math.sin(this.escapeAngle) * this.speed;
            }
        } else {
            this.stuckFrames = 0;
        }
    }

    draw() {
        const spriteName = this.type === 'rabbit' ? 'rabbit' : (this.type === 'golden' ? 'golden' : 'chicken');
        const isBird = this.type !== 'rabbit';
        const size = this.captured ? 24 : 48;
        const t = performance.now() / 1000 + this.animPhase;
        const flipX = this.carried ? player.facingLeft : this.dx < 0;

        let animName = 'idle';
        let frameIndex = null;
        let offsetY = 0;

        if (this.carried) {
            // Se débat doucement au-dessus de la tête de la joueuse
            animName = isBird ? 'peck' : 'idle';
            offsetY = Math.sin(t * 9) > 0 ? -2 : 0;
        } else if (this.captured) {
            animName = isBird ? 'peck' : 'idle';
        } else if (!isBird) {
            // Lapin : cycle de saut (crouch -> impulsion -> sommet -> retombée)
            const cycleSpeed = this.fleeing ? 2.9 : 1.5;
            const phase = ((t * cycleSpeed) % 1 + 1) % 1;
            const hop = Math.sin(phase * Math.PI);
            offsetY = -hop * (this.fleeing ? 10 : 6);
            frameIndex = Math.min(3, Math.floor(phase * 4));
            animName = 'hop';
        } else if (this.fleeing || this.herded) {
            animName = 'run';
        } else {
            animName = 'peck';
        }

        ctx.save();
        const drawX = Math.round(this.x + (this.width - size) / 2);
        const drawY = Math.round(this.y + (this.height - size) / 2 + offsetY);
        const cx = drawX + size / 2;
        const groundY = this.y + this.height - 2;

        // Grounded shadow that shrinks when jumping/hopping (none while carried)
        if (!this.carried) {
            const jumpHeight = Math.max(0, -offsetY);
            const shadowScale = Math.max(0.55, 1 - jumpHeight * 0.035);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            ctx.beginPath();
            ctx.ellipse(cx, groundY, (size * 0.32) * shadowScale, (size * 0.11) * shadowScale, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // Golden Chicken rotating halo rays + orbiting sparkles
        if (this.type === 'golden' && !this.captured && !this.carried) {
            const haloY = drawY + size / 2;
            ctx.save();
            ctx.translate(cx, haloY);
            ctx.rotate(t * 1.4);
            for (let i = 0; i < 6; i++) {
                ctx.rotate(Math.PI / 3);
                const grad = ctx.createLinearGradient(0, 0, 0, -size * 0.85);
                grad.addColorStop(0, 'rgba(255, 223, 70, 0.55)');
                grad.addColorStop(1, 'rgba(255, 215, 0, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(-4, 0);
                ctx.lineTo(0, -size * 0.85);
                ctx.lineTo(4, 0);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();

            ctx.shadowBlur = 14 + Math.sin(t * 6) * 6;
            ctx.shadowColor = '#ffd700';
        }

        // Speed/dust puff trail when fleeing
        if (!this.captured && !this.carried && this.fleeing) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            const dir = flipX ? 1 : -1;
            const trailX = cx + dir * (size * 0.38);
            const trailY = drawY + size * 0.62;
            for (let i = 0; i < 2; i++) {
                const len = 6 + ((Math.sin(t * 20 + i * 2) + 1) * 4);
                ctx.beginPath();
                ctx.moveTo(trailX, trailY + i * 7 - 4);
                ctx.lineTo(trailX + dir * len, trailY + i * 7 - 4);
                ctx.stroke();
            }
            ctx.restore();
        }

        drawSprite(spriteName, animName, drawX, drawY, size, size, flipX, t, frameIndex);

        // Orbiting golden star for Golden Chicken
        if (this.type === 'golden' && !this.captured && !this.carried) {
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#fff8c4';
            for (let i = 0; i < 2; i++) {
                const a = t * 3.5 + i * Math.PI;
                const sx = cx + Math.cos(a) * (size * 0.45);
                const sy = drawY + size * 0.25 + Math.sin(a * 1.5) * 6;
                const sr = 2.5 + Math.sin(t * 10 + i) * 1;
                ctx.beginPath();
                ctx.arc(sx, sy, sr, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Micro-reaction bubble ('!') when startled by the player
        if (!this.captured && !this.carried && this.alertTimer > 0) {
            const floatY = (36 - this.alertTimer) * 0.25;
            const bx = cx;
            const by = drawY - 8 - floatY;
            ctx.globalAlpha = Math.min(1, this.alertTimer / 10);
            ctx.fillStyle = '#ff4757';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bx, by, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.font = "bold 13px Outfit, sans-serif";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', bx, by + 0.5);
        }
        ctx.restore();
    }
}

class Fox {
    constructor() {
        // Start at random edge of the world
        if (Math.random() < 0.5) {
            this.x = (Math.random() < 0.5) ? -50 : WORLD_WIDTH + 50;
            this.y = Math.random() * WORLD_HEIGHT;
        } else {
            this.x = Math.random() * WORLD_WIDTH;
            this.y = (Math.random() < 0.5) ? -50 : WORLD_HEIGHT + 50;
        }

        this.width = 50;
        this.height = 50;
        this.speed = 0.95;
        this.state = 'hunting';
        this.movingLeft = false;
        this.distToCoop = 999;
        this.stolenType = null; // Animal emporté au poulailler (dessiné dans ses pattes en fuyant)
        this.stolenData = null; // { type, stolenPoints, penalty, recoveredPoints }
        this.stuckFrames = 0;
        this.escapeTimer = 0;
        this.escapeAngle = 0;
    }

    update() {
        const coopCx = coop.x + coop.width / 2;
        const coopCy = coop.y + coop.height / 2;
        const foxCx = this.x + this.width / 2;
        const foxCy = this.y + this.height / 2;

        if (this.state === 'hunting') {
            const dx = coopCx - foxCx;
            const dy = coopCy - foxCy;
            this.distToCoop = Math.sqrt(dx * dx + dy * dy);
            const angle = Math.atan2(dy, dx);
            const insideBounds = this.x > 14 && this.y > 14 &&
                this.x + this.width < WORLD_WIDTH - 14 && this.y + this.height < WORLD_HEIGHT - 14;

            if (insideBounds && collidesWithEnvironment(this.x, this.y, this.width, this.height, true, true)) {
                nudgeOutOfObstacles(this, true, true);
            }

            const prevX = this.x;
            const prevY = this.y;
            const moveAngle = this.escapeTimer > 0 ? this.escapeAngle : angle;
            if (this.escapeTimer > 0) this.escapeTimer--;

            const stepX = Math.cos(moveAngle) * this.speed;
            const stepY = Math.sin(moveAngle) * this.speed;
            this.movingLeft = stepX < 0;

            // Foxes can enter from off-map and cross the river, while steering safely around rocks/trees/house
            const nextX = this.x + stepX;
            const blockedX = collidesWithEnvironment(nextX, this.y, this.width, this.height, true, true);
            if (!blockedX) {
                this.x = nextX;
            }

            const nextY = this.y + stepY;
            const blockedY = collidesWithEnvironment(this.x, nextY, this.width, this.height, true, true);
            if (!blockedY) {
                this.y = nextY;
            }

            const moved = Math.hypot(this.x - prevX, this.y - prevY);
            if ((blockedX && blockedY) || moved < 0.2) {
                this.stuckFrames++;
                if ((blockedX && blockedY) || this.stuckFrames >= 10) {
                    this.stuckFrames = 0;
                    this.escapeAngle = chooseClearEscapeAngle(this, angle + (Math.random() < 0.5 ? 0.9 : -0.9), true, true);
                    this.escapeTimer = 28;
                }
            } else {
                this.stuckFrames = 0;
            }

            // Manon fait fuir le renard (+1 point si elle court vers lui)
            if (rectsOverlap(player.x, player.y, player.width, player.height, this.x, this.y, this.width, this.height)) {
                scareFoxAway(this, true);
                return;
            }

            // Steal an animal actually held in the coop (and its points)
            if (this.distToCoop < 55) {
                const pennedAnimals = animals.filter(a => a.captured);
                if (pennedAnimals.length > 0) {
                    const victim = pennedAnimals[Math.floor(Math.random() * pennedAnimals.length)];
                    const victimIndex = animals.indexOf(victim);
                    if (victimIndex >= 0) animals.splice(victimIndex, 1);
                    const stolenPoints = Math.min(victim.points, score);
                    score = Math.max(0, score - stolenPoints);
                    const penalty = getRecoveryPenalty(victim.type);
                    const recoveredPoints = Math.max(0, stolenPoints - penalty);
                    this.stolenType = victim.type;
                    this.stolenData = {
                        type: victim.type,
                        stolenPoints,
                        penalty,
                        recoveredPoints
                    };
                    floatingTexts.push(new FloatingText(coopCx, coop.y - 16, "-" + stolenPoints + " 🦊", "#ff4757"));
                    showHudMessage("🦊 Le renard emporte " + animalWithArticle(victim.type) + " ! -" + stolenPoints + " point" + (stolenPoints > 1 ? "s" : "") + " — Rattrapez-le !", "#ff6b6b");
                    triggerShake();
                    playFoxSound();
                    // A new wild animal appears to keep the forest populated
                    animals.push(new Animal(Math.random() > 0.45 ? 'chicken' : 'rabbit'));
                }
                this.state = 'fleeing';
            }
        } else if (this.state === 'fleeing') {
            const dx = foxCx - coopCx;
            const dy = foxCy - coopCy;
            const angle = Math.atan2(dy, dx);
            // Carrying a stolen animal slows the fox down enough to be chased and intercepted
            const fleeSpeed = this.stolenData ? (this.speed * 1.45) : (this.speed * 2.1);
            this.x += Math.cos(angle) * fleeSpeed;
            this.y += Math.sin(angle) * fleeSpeed;
            this.movingLeft = Math.cos(angle) < 0;

            // Player catches a fleeing thief fox to recover the stolen animal (with penalty)
            if (this.stolenData &&
                rectsOverlap(player.x, player.y, player.width, player.height, this.x, this.y, this.width, this.height, 8)) {
                recoverStolenAnimal(this);
            }
        }
    }

    draw() {
        const t = performance.now() / 1000;
        const isFleeing = this.state === 'fleeing';
        const drawX = this.x + 1;
        const drawY = this.y + 2;
        const cx = drawX + 24;
        const groundY = this.y + this.height - 3;

        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.ellipse(cx, groundY, this.width * 0.4, this.height * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle menacing crimson aura when stalking near the coop
        if (this.state === 'hunting' && this.distToCoop < 300) {
            const pulse = 0.2 + Math.sin(t * 3) * 0.1;
            const aura = ctx.createRadialGradient(cx, drawY + 26, 4, cx, drawY + 26, this.width * 0.72);
            aura.addColorStop(0, `rgba(255, 45, 45, ${pulse})`);
            aura.addColorStop(1, 'rgba(255, 0, 0, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, drawY + 26, this.width * 0.72, 0, Math.PI * 2);
            ctx.fill();
        }

        // Speed lines when fleeing
        if (isFleeing) {
            const dir = this.movingLeft ? 1 : -1;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            for (let i = 0; i < 3; i++) {
                const lx = cx + dir * (this.width * 0.48);
                const ly = drawY + 14 + i * 9;
                const len = 8 + ((Math.sin(t * 12 + i) + 1) * 5);
                ctx.beginPath();
                ctx.moveTo(lx, ly);
                ctx.lineTo(lx + dir * len, ly);
                ctx.stroke();
            }
        }

        drawSprite('fox', isFleeing ? 'flee' : 'hunt', drawX, drawY, 48, 48, this.movingLeft, t);

        // Animal volé au poulailler : visible dans les pattes du renard qui s'enfuit (+ halo pour montrer qu'on peut le rattraper)
        if (this.stolenData) {
            const pulse = 0.28 + Math.sin(t * 8) * 0.14;
            ctx.save();
            ctx.strokeStyle = `rgba(255, 215, 0, ${pulse + 0.4})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(cx, drawY + 24, this.width * 0.62, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        if (this.stolenType) {
            const stolenSprite = this.stolenType === 'chicken' ? 'chicken' : (this.stolenType === 'golden' ? 'golden' : 'rabbit');
            const stolenAnim = this.stolenType === 'rabbit' ? 'idle' : 'peck';
            const ss = 24;
            const stolenX = drawX + (this.movingLeft ? -8 : 32);
            const stolenY = drawY + 28 + (Math.sin(t * 16) > 0 ? -1 : 0);
            drawSprite(stolenSprite, stolenAnim, stolenX, stolenY, ss, ss, this.movingLeft, t);
        }
        if (this.stolenData) {
            const bx = cx;
            const by = drawY - 10 + Math.sin(t * 10) * 2;
            ctx.save();
            ctx.fillStyle = '#ffa502';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bx, by, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = "bold 13px Outfit, sans-serif";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', bx, by + 0.5);
            ctx.restore();
        }

        // Œil rouge luisant quand le renard rôde près du poulailler
        if (this.state === 'hunting' && this.distToCoop < 300) {
            const eyeX = drawX + (this.movingLeft ? 11 : 37);
            const eyeY = drawY + 22;
            ctx.fillStyle = '#ff2e2e';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff0000';
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#ffe6e6';
            ctx.beginPath();
            ctx.arc(eyeX - 0.6, eyeY - 0.8, 0.9, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

// Sound effects
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playCaptureSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(1046.5, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.1);
}

function playFoxSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.3);
}

function playGoldenSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    for (let i = 0; i < 3; i++) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.frequency.setValueAtTime(800 + i * 200, audioCtx.currentTime + i * 0.05);
        osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.2 + i * 0.05);
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.2 + i * 0.05);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + i * 0.05); osc.stop(audioCtx.currentTime + 0.2 + i * 0.05);
    }
}

function playBarkSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const sound = dogBarkAudio.cloneNode();
    sound.volume = 0.3;
    sound.play().catch(e => console.error("Error playing bark sound:", e));
}

function playWhistleSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    [0, 0.14].forEach((offset, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 1400 : 1900, now + offset);
        osc.frequency.exponentialRampToValueAtTime(i === 0 ? 1900 : 1500, now + offset + 0.11);
        gain.gain.setValueAtTime(0.06, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.008, now + offset + 0.12);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.13);
    });
}

function playChickenSound() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const sound = chickenAudio.cloneNode();
    sound.volume = 0.35;
    sound.play().catch(e => console.error("Error playing chicken sound:", e));
}

function playCountdownSound(isGo = false) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.2);
}

// Déplacement terrestre partagé : tout droit si la voie est libre, sinon en suivant la grille A*.
// Aucun déplacement ne traverse la rivière hors des ponts.
function isLineClear(x0, y0, x1, y1, w, h) {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8);
    for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        if (collidesWithEnvironment(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, w, h)) return false;
    }
    return true;
}

function moveOnGround(entity, targetX, targetY, speed) {
    const cx = entity.x + entity.width / 2;
    const cy = entity.y + entity.height / 2;
    if (collidesWithEnvironment(entity.x, entity.y, entity.width, entity.height)) nudgeOutOfObstacles(entity);
    let goalX = targetX;
    let goalY = targetY;
    entity.navTicks = (entity.navTicks || 0) + 1;
    if (entity.navTicks % 10 === 1 || entity.navDirect === undefined) {
        entity.navDirect = isLineClear(entity.x, entity.y, targetX - entity.width / 2, targetY - entity.height / 2, entity.width, entity.height);
        if (!entity.navDirect && (entity.navTicks % 30 === 1 || !entity.navPath || entity.navPath.length === 0)) {
            entity.navPath = findNavPath(cx, cy, targetX, targetY);
        }
        if (entity.navDirect) entity.navPath = [];
    }
    if (!entity.navDirect && entity.navPath && entity.navPath.length > 0) {
        while (entity.navPath.length > 1 && Math.hypot(entity.navPath[0].x - cx, entity.navPath[0].y - cy) < 14) entity.navPath.shift();
        goalX = entity.navPath[0].x;
        goalY = entity.navPath[0].y;
    }
    const dx = goalX - cx;
    const dy = goalY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) return false;
    const step = Math.min(speed, dist);
    const stepX = dx / dist * step;
    const stepY = dy / dist * step;
    const freeX = !collidesWithEnvironment(entity.x + stepX, entity.y, entity.width, entity.height);
    if (freeX) entity.x += stepX;
    const freeY = !collidesWithEnvironment(entity.x, entity.y + stepY, entity.width, entity.height);
    if (freeY) entity.y += stepY;
    if (!freeX && !freeY) entity.navDirect = undefined;
    if (stepX < -0.3) entity.facingLeft = true;
    else if (stepX > 0.3) entity.facingLeft = false;
    return freeX || freeY;
}

const DOG_GUARD_DISTANCE = 46;
class Dog {
    constructor() {
        this.width = 32;
        this.height = 32;
        this.x = player.x - 30;
        this.y = player.y + 10;
        nudgeOutOfObstacles(this);
        this.barkCooldown = 0;
        this.facingLeft = false;
        this.isMoving = false;
        this.herdTarget = null; // Animal que le chien rejoint, garde, puis raccompagne au poulailler
    }
    update() {
        // Si la cible a été ramassée, livrée, expirée ou libérée, le chien revient
        const target = this.herdTarget;
        if (target && (target.captured || target.carried || target.removed)) this.herdTarget = null;

        let goalX = player.x - 8;
        let goalY = player.y + 28;
        let keepDistance = 8;
        let speed = Math.min(player.speed * 1.25, Math.max(1.2, Math.hypot(goalX - this.x - 16, goalY - this.y - 16) * 0.1));

        if (this.herdTarget) {
            const a = this.herdTarget;
            const acx = a.x + a.width / 2;
            const acy = a.y + a.height / 2;
            const dist = Math.hypot(acx - this.x - 16, acy - this.y - 16);
            goalX = acx;
            goalY = acy;
            keepDistance = DOG_GUARD_DISTANCE - 8;
            speed = a.herded ? Math.max(2.2, (a.herdSpeed || 0) + 0.6) : 4.4;
            if (!a.herded && !a.guarded && dist < DOG_GUARD_DISTANCE) {
                a.guarded = true;
                showHudMessage("🐕 Le chien garde " + animalWithArticle(a.type) + " : va " + (a.type === 'rabbit' ? 'le' : 'la') + " toucher !", "#a8e6cf");
            }
        }

        const gap = Math.hypot(goalX - this.x - 16, goalY - this.y - 16);
        this.isMoving = gap > keepDistance && moveOnGround(this, goalX, goalY, speed);

        if (this.barkCooldown > 0) this.barkCooldown--;

        foxes.forEach(fox => {
            if (fox.state === 'hunting') {
                const fdx = fox.x - this.x;
                const fdy = fox.y - this.y;
                const fdist = Math.sqrt(fdx * fdx + fdy * fdy);
                if (fdist < 110 && this.barkCooldown === 0) {
                    scareFoxAway(fox, false);
                    playBarkSound();
                    floatingTexts.push(new FloatingText(this.x, this.y - 20, "WOUF!", "#ffffff"));
                    this.barkCooldown = 120;
                }
            }
        });
    }
    draw() {
        const t = Date.now() / 1000;
        const cx = this.x + this.width / 2;
        const groundY = this.y + this.height - 2;

        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx, groundY, this.width * 0.38, this.height * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Friendly guardian aura ring (verte quand le chien est en mode berger)
        const pulse = 0.22 + Math.sin(t * 3) * 0.08;
        ctx.strokeStyle = this.herdTarget
            ? `rgba(168, 230, 207, ${pulse + 0.2})`
            : `rgba(255, 215, 100, ${pulse})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(cx, groundY, this.width * 0.56, this.height * 0.2, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Lien visuel entre le chien et l'animal qu'il raccompagne
        if (this.herdTarget) {
            const a = this.herdTarget;
            ctx.save();
            ctx.strokeStyle = 'rgba(168, 230, 207, 0.65)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(cx, this.y + this.height / 2);
            ctx.lineTo(a.x + a.width / 2, a.y + a.height / 2);
            ctx.stroke();
            ctx.restore();
        }

        // Bark shockwave ring right after barking at a fox
        if (this.barkCooldown > 90) {
            const p = Math.max(0, Math.min(1, (120 - this.barkCooldown) / 30));
            ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.8})`;
            ctx.lineWidth = 2.5 * (1 - p);
            ctx.beginPath();
            ctx.arc(cx, this.y + this.height / 2, 16 + p * 68, 0, Math.PI * 2);
            ctx.stroke();
        }

        const dogAnim = this.barkCooldown > 105 ? 'bark' : (this.isMoving ? 'run' : 'idle');
        drawSprite('dog', dogAnim, this.x, this.y, this.width, this.height, this.facingLeft, t);
        ctx.restore();
    }
}

// Whistle: send the dog to herd the nearest wild animal to the coop (or recall it)
function whistleDog() {
    if (!dog || !isPlaying || isPaused || isCountingDown || gameWon) return;

    if (dog.herdTarget) {
        // Rappeler le chien : l'animal est libéré
        const target = dog.herdTarget;
        if (!target.captured && !target.removed) {
            target.herded = false;
            target.guarded = false;
            target.herdPath = [];
            target.herdStuckFrames = 0;
        }
        dog.herdTarget = null;
        playWhistleSound();
        showHudMessage("🐕 Le chien revient !", "#ffffff");
        floatingTexts.push(new FloatingText(dog.x, dog.y - 16, "Reviens !", "#ffffff"));
        return;
    }

    // Choisir l'animal sauvage le plus proche (non capturé, non porté, non déjà conduit)
    let best = null;
    let bestDist = Infinity;
    const dogCx = dog.x + dog.width / 2;
    const dogCy = dog.y + dog.height / 2;
    for (const a of animals) {
        if (a.captured || a.carried || a.herded || a.guarded || a.removed) continue;
        const d = Math.hypot((a.x + a.width / 2) - dogCx, (a.y + a.height / 2) - dogCy);
        if (d < bestDist) {
            bestDist = d;
            best = a;
        }
    }

    if (best) {
        dog.herdTarget = best;
        playWhistleSound();
        showHudMessage("🐕 Le chien rejoint " + animalWithArticle(best.type) + " !", "#a8e6cf");
        floatingTexts.push(new FloatingText(dog.x, dog.y - 16, "🐕 J'y vais !", "#a8e6cf"));
    } else {
        showHudMessage("Aucun animal sauvage à ramener !", "#ffffff");
    }
}

class PowerUp {
    constructor() {
        let attempts = 0;
        do {
            this.x = 80 + Math.random() * (WORLD_WIDTH - 160);
            this.y = 80 + Math.random() * (WORLD_HEIGHT - 160);
            attempts++;
        } while (attempts < 30 && collidesWithEnvironment(this.x, this.y, 30, 30));
        this.width = 30;
        this.height = 30;
        this.life = 700;
    }
    draw() {
        ctx.save();
        const pulse = Math.sin(Date.now() / 100) * 4;
        ctx.shadowBlur = 12;
        ctx.shadowColor = 'yellow';
        ctx.fillStyle = '#fffa65';
        ctx.beginPath();
        ctx.moveTo(this.x + 15, this.y + pulse);
        ctx.lineTo(this.x + 5, this.y + 15 + pulse);
        ctx.lineTo(this.x + 15, this.y + 15 + pulse);
        ctx.lineTo(this.x + 10, this.y + 30 + pulse);
        ctx.lineTo(this.x + 25, this.y + 10 + pulse);
        ctx.lineTo(this.x + 15, this.y + 10 + pulse);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}

// Manon touche l'animal gardé : le chien le raccompagne, elle garde les mains libres
function entrustToDog(animal) {
    animal.guarded = false;
    animal.herded = true;
    animal.stuckFrames = 0;
    animal.herdStuckFrames = 0;
    animal.herdPath = findNavPath(
        animal.x + animal.width / 2, animal.y + animal.height / 2,
        coop.x + coop.width / 2, coop.y + coop.height / 2
    );
    floatingTexts.push(new FloatingText(animal.x, animal.y - 14, "Bon chien !", "#a8e6cf"));
    showHudMessage("🐕 Le chien raccompagne " + animalWithArticle(animal.type) + " au poulailler.", "#a8e6cf");
    playCaptureSound();
}

// Animals array
let animals = [];
function spawnAnimals(count) {
    for (let i = 0; i < count; i++) {
        const type = (Math.random() > 0.45) ? 'chicken' : 'rabbit';
        animals.push(new Animal(type));
    }
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

// High Score Logic
function getHighScores() {
    try {
        const raw = readStorage('forestGameScores');
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function saveHighScore() {
    const scores = getHighScores();
    scores.push({
        name: playerName,
        time: (elapsedTime / 1000).toFixed(1),
        date: new Date().toLocaleDateString()
    });
    scores.sort((a, b) => parseFloat(a.time) - parseFloat(b.time));
    lastRunIsRecord = parseFloat(scores[0].time) >= elapsedTime / 1000 - 0.05;
    writeStorage('forestGameScores', JSON.stringify(scores.slice(0, 10)));
    displayHighScores();
}

function displayHighScores() {
    const scores = getHighScores();
    const containers = [document.getElementById('high-scores'), document.getElementById('victory-high-scores')];

    containers.forEach(container => {
        if (!container) return;

        if (scores.length === 0) {
            container.innerHTML = "<p>Aucun record pour le moment</p>";
            return;
        }

        let html = "<strong>🏆 Top 10 des Meilleurs Temps</strong><ul style='list-style:none; padding:0; margin: 10px 0;'>";
        scores.forEach((s, index) => {
            let medal = "";
            if (index === 0) medal = "🥇 ";
            else if (index === 1) medal = "🥈 ";
            else if (index === 2) medal = "🥉 ";
            else medal = `${index + 1}. `;

            html += `<li style="padding: 3px 0; border-bottom: 1px dotted rgba(255,255,255,0.1); display: flex; align-items: center;">
                <span style="display:inline-block; width: 30px;">${medal}</span>
                <strong style="color: #ffd700; margin-right: 5px;">${escapeHtml(s.name)}</strong> : ${escapeHtml(s.time)}s
            </li>`;
        });
        html += "</ul>";
        if (container.id === 'high-scores') {
            html += "<button onclick='resetHighScores()' style='font-size: 0.7em; background: #eb4d4b; padding: 5px 10px; margin-top: 10px;'>Effacer les scores 🗑️</button>";
        }
        container.innerHTML = html;
    });
}

function resetHighScores() {
    if (confirm("Voulez-vous vraiment effacer tous les records ?")) {
        removeStorage('forestGameScores');
        displayHighScores();
    }
}

// Menu Navigation
function returnToMenu() {
    isPlaying = false;
    isCountingDown = false;
    isPaused = false;
    gameWon = false;
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('victory-screen').classList.add('hidden');
    displayHighScores();
    hudElement.classList.add('hidden');
    mainTitle.classList.remove('hidden');
}

function showVictoryScreen() {
    document.getElementById('victory-title').innerText = "BRAVO " + playerName.toUpperCase() + " !";
    document.getElementById('victory-msg').innerText = (lastRunIsRecord ? "Nouveau record : " : "Ton temps : ") + (elapsedTime / 1000).toFixed(1) + " secondes.";
    document.getElementById('victory-screen').classList.remove('hidden');
    displayHighScores();
}

// Start Game Logic
function startGame() {
    if (!assetsReady) return;
    const input = document.getElementById('player-name-input');
    if (input && input.value.trim() !== "") {
        playerName = input.value.trim();
        writeStorage('forestGamePlayerName', playerName);
    }
    document.getElementById('start-screen').classList.add('hidden');
    startCountdown();
}

function startCountdown() {
    isPlaying = false;
    isPaused = false;
    isCountingDown = true;
    countdown = 3;
    countdownTicks = 0;
    screenFade = 1.0;
    playCountdownSound(false);
    resetGame(false);

    hudElement.classList.remove('hidden');
    mainTitle.classList.add('hidden');
    hudPlayerName.innerText = playerName;
}

// Reset game logic
function resetGame(shouldStart = true) {
    score = 0;
    gameWon = false;
    isPaused = false;
    victoryTicks = 0;
    victoryScreenShown = false;
    particles = [];
    foxes = [];
    carriedAnimal = null;
    floatingTexts = [];
    footprints = [];
    dustParticles = [];
    powerups = [];
    speedBoostTimer = 0;
    player.speed = normalSpeed;
    player.facingLeft = false;
    player.isMoving = false;
    player.walkTimer = 0;

    document.getElementById('victory-screen').classList.add('hidden');

    isPlaying = shouldStart;
    playTicks = 0;
    elapsedTime = 0;
    player.idleTicks = 0;
    hudMessage.timer = 0;

    // Player starts near house
    player.x = house.x + house.width / 2 - player.width / 2;
    player.y = house.y + house.height + 10;

    // Snap camera immediately on player at start
    camera.x = Math.max(0, Math.min(WORLD_WIDTH - SCREEN_WIDTH, player.x + player.width / 2 - SCREEN_WIDTH / 2));
    camera.y = Math.max(0, Math.min(WORLD_HEIGHT - SCREEN_HEIGHT, player.y + player.height / 2 - SCREEN_HEIGHT / 2));

    dog = new Dog();

    generateObstacles();
    generateFoliage();
    generateCloudShadows();
    generateFireflies();
    initWeather();
    smokeParticles = [];

    animals = [];
    spawnAnimals(12); // More animals across the expanded 1600x1200 world
}

// Pause : toute la simulation s'arrête (temps, bonus, messages, météo)
function setPaused(paused) {
    if (gameWon || (!isPlaying && !isCountingDown)) return;
    isPaused = paused;
    releaseAllInputs();
}
function togglePause() {
    setPaused(!isPaused);
}

// Quand on quitte la fenêtre, aucune touche ne doit rester enfoncée
function releaseAllInputs() {
    keys = {};
    gamepadState = {};
    if (typeof resetTouchVector === 'function') resetTouchVector();
}
window.addEventListener('blur', () => { releaseAllInputs(); setPaused(true); });
document.addEventListener('visibilitychange', () => {
    if (document.hidden) { releaseAllInputs(); setPaused(true); }
});

// Input handling
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    const isTyping = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (e.code === 'KeyP' || e.code === 'Escape') {
        if (!e.repeat) togglePause();
    } else if ((e.code === 'KeyE' || e.code === 'Space') && !isTyping) {
        if (isPlaying && !isPaused) e.preventDefault();
        if (!e.repeat) whistleDog();
    }
});
window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Gamepad Support
const gamepadPrev = { a: false, start: false, whistle: false };
function getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    const gamepads = navigator.getGamepads();
    // Ne pas supposer que la manette est à l'index 0 (d'autres périphériques peuvent l'occuper)
    for (const gp of gamepads) {
        if (gp && gp.connected) return gp;
    }
    return null;
}
window.addEventListener('gamepadconnected', () => {
    showHudMessage('🎮 Manette connectée : Stick/Croix = déplacer, B/X/Y = siffler, Start = pause', '#a8e6cf');
});

function handleGamepad() {
    const gp = getActiveGamepad();
    if (!gp) {
        gamepadState = {};
        gamepadPrev.a = false;
        gamepadPrev.start = false;
        gamepadPrev.whistle = false;
        return;
    }

    const threshold = 0.25;
    const axes = gp.axes || [];
    const btn = (i) => !!(gp.buttons && gp.buttons[i] && gp.buttons[i].pressed);

    gamepadState['ArrowLeft'] = (axes[0] || 0) < -threshold || btn(14);
    gamepadState['ArrowRight'] = (axes[0] || 0) > threshold || btn(15);
    gamepadState['ArrowUp'] = (axes[1] || 0) < -threshold || btn(12);
    gamepadState['ArrowDown'] = (axes[1] || 0) > threshold || btn(13);

    // Bouton A / Croix : valider / rejouer (sur front montant)
    const aPressed = btn(0);
    if (aPressed && !gamepadPrev.a) {
        if (!isPlaying && !gameWon && !isCountingDown) {
            const input = document.getElementById('player-name-input');
            if (input && input.value.trim() === '') input.value = playerName || 'Joueur';
            startGame();
        } else if (gameWon && victoryScreenShown) {
            startCountdown();
        }
    }
    gamepadPrev.a = aPressed;

    // Start ou Select : pause / reprendre (sur front montant)
    const startPressed = btn(9) || btn(8);
    const pausePressedNow = startPressed && !gamepadPrev.start;
    gamepadPrev.start = startPressed;
    if (pausePressedNow) togglePause();

    // B / X / Y : sifflet pour envoyer le chien chercher un animal (sur front montant)
    const whistlePressed = btn(1) || btn(2) || btn(3);
    if (whistlePressed && !gamepadPrev.whistle) whistleDog();
    gamepadPrev.whistle = whistlePressed;
}

// --- Touch controls (virtual joystick + pause button) ---
const joystickEl = document.getElementById('joystick');
const joystickKnobEl = document.getElementById('joystick-knob');
const touchPauseBtnEl = document.getElementById('touch-pause-btn');
const touchVector = { x: 0, y: 0, active: false, id: null };
let resetTouchVector = null;

if (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window)) {
    document.body.classList.add('touch-device');
}
// Filet de sécurité : afficher les contrôles tactiles dès le premier toucher réel
window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') document.body.classList.add('touch-device');
}, { passive: true });

if (joystickEl && joystickKnobEl) {
    const JOYSTICK_RADIUS = 36; // px, doit rester cohérent avec la taille du knob en CSS
    const JOYSTICK_DEAD_ZONE = 0.18;

    function setKnobOffset(dx, dy) {
        joystickKnobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }

    function updateTouchVector(e) {
        const rect = joystickEl.getBoundingClientRect();
        let dx = e.clientX - (rect.left + rect.width / 2);
        let dy = e.clientY - (rect.top + rect.height / 2);
        const len = Math.hypot(dx, dy);
        if (len > JOYSTICK_RADIUS) {
            dx = dx / len * JOYSTICK_RADIUS;
            dy = dy / len * JOYSTICK_RADIUS;
        }
        touchVector.x = dx / JOYSTICK_RADIUS;
        touchVector.y = dy / JOYSTICK_RADIUS;
        touchVector.active = Math.hypot(touchVector.x, touchVector.y) > JOYSTICK_DEAD_ZONE;
        setKnobOffset(dx, dy);
    }

    resetTouchVector = function () {
        touchVector.x = 0;
        touchVector.y = 0;
        touchVector.active = false;
        touchVector.id = null;
        setKnobOffset(0, 0);
    };

    joystickEl.addEventListener('pointerdown', (e) => {
        if (touchVector.id !== null) return;
        touchVector.id = e.pointerId;
        try { joystickEl.setPointerCapture(e.pointerId); } catch (err) { /* capture optionnelle */ }
        updateTouchVector(e);
        e.preventDefault();
    });
    joystickEl.addEventListener('pointermove', (e) => {
        if (e.pointerId === touchVector.id) updateTouchVector(e);
    });
    joystickEl.addEventListener('pointerup', (e) => {
        if (e.pointerId === touchVector.id) resetTouchVector();
    });
    joystickEl.addEventListener('pointercancel', (e) => {
        if (e.pointerId === touchVector.id) resetTouchVector();
    });
}

if (touchPauseBtnEl) {
    touchPauseBtnEl.addEventListener('click', () => togglePause());
}
const touchWhistleBtnEl = document.getElementById('touch-whistle-btn');
if (touchWhistleBtnEl) {
    touchWhistleBtnEl.addEventListener('click', () => whistleDog());
}

function updateCamera() {
    const targetCamX = Math.max(0, Math.min(WORLD_WIDTH - SCREEN_WIDTH, player.x + player.width / 2 - SCREEN_WIDTH / 2));
    const targetCamY = Math.max(0, Math.min(WORLD_HEIGHT - SCREEN_HEIGHT, player.y + player.height / 2 - SCREEN_HEIGHT / 2));
    camera.x += (targetCamX - camera.x) * 0.12;
    camera.y += (targetCamY - camera.y) * 0.12;
}

// Ambiance : météo, nuages, fumée et messages avancent avec la simulation (donc figés en pause)
function updateAmbience() {
    if (screenFade > 0) screenFade = Math.max(0, screenFade - 0.04);
    if (hudMessage.timer > 0) hudMessage.timer--;
    updateWeather();
    updateCloudShadows();
    updateSmoke();
}

function updateEffects() {
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        if (particles[i].life <= 0) particles.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        floatingTexts[i].update();
        if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
    }
}

// Un pas de simulation : toujours 1/60 s, quel que soit l'écran
function update() {
    handleGamepad();
    if (isPaused) return;
    updateAmbience();

    if (isCountingDown) {
        countdownTicks++;
        if (countdownTicks >= STEPS_PER_SECOND) {
            countdownTicks = 0;
            countdown--;
            playCountdownSound(countdown <= 0);
            if (countdown <= 0) {
                isCountingDown = false;
                isPlaying = true;
            }
        }
        updateCamera();
        return;
    }

    if (!isPlaying) return;
    if (gameWon) {
        updateVictory();
        return;
    }

    playTicks++;
    elapsedTime = playTicks * STEP_MS;
    if (dog) dog.update();

    if (Math.random() < 0.008 && foxes.length < 3) {
        foxes.push(new Fox());
        playFoxSound();
    }

    if (Math.random() < 0.0014) {
        animals.push(new Animal('golden'));
        playGoldenSound();
    }

    if (Math.random() < 0.0025 && powerups.length < 2) {
        powerups.push(new PowerUp());
    }

    if (speedBoostTimer > 0) {
        speedBoostTimer--;
        if (speedBoostTimer <= 0) {
            player.speed = normalSpeed;
        }
    }

    for (let i = foxes.length - 1; i >= 0; i--) {
        foxes[i].update();
        if (gameWon) return;
        if (foxes[i].x < -120 || foxes[i].x > WORLD_WIDTH + 120 ||
            foxes[i].y < -120 || foxes[i].y > WORLD_HEIGHT + 120) {
            if (foxes[i].stolenData) {
                showHudMessage("🦊 Le renard s'est échappé avec votre " + animalTypeLabel(foxes[i].stolenData.type) + "…", "#ff6b6b");
            }
            foxes.splice(i, 1);
        }
    }

    const activeAnimals = animals.filter(a => !a.captured).length;
    if (activeAnimals <= 5) {
        spawnAnimals(4 + Math.floor(Math.random() * 3));
    }

    // Directional inputs (Arrows + ZQSD / WASD + Gamepad)
    const up = keys['ArrowUp'] || keys['KeyW'] || keys['KeyZ'] || gamepadState['ArrowUp'];
    const down = keys['ArrowDown'] || keys['KeyS'] || gamepadState['ArrowDown'];
    const left = keys['ArrowLeft'] || keys['KeyA'] || keys['KeyQ'] || gamepadState['ArrowLeft'];
    const right = keys['ArrowRight'] || keys['KeyD'] || gamepadState['ArrowRight'];

    let moveX = 0;
    let moveY = 0;
    if (up) moveY -= 1;
    if (down) moveY += 1;
    if (left) moveX -= 1;
    if (right) moveX += 1;

    // Virtual joystick tactile (analogique, avec zone morte)
    let usingTouchJoystick = false;
    if (moveX === 0 && moveY === 0 && touchVector.active) {
        const mag = Math.hypot(touchVector.x, touchVector.y);
        if (mag > 0.18) {
            const factor = Math.min(1, (mag - 0.18) / 0.82);
            moveX = touchVector.x / mag * factor;
            moveY = touchVector.y / mag * factor;
            usingTouchJoystick = true;
        }
    }

    player.isMoving = (moveX !== 0 || moveY !== 0);
    player.idleTicks = player.isMoving ? 0 : player.idleTicks + 1;

    if (moveX !== 0 && moveY !== 0 && !usingTouchJoystick) {
        const inv = 1 / Math.SQRT2;
        moveX *= inv;
        moveY *= inv;
    }

    // Porter un animal ralentit légèrement la course (le renard menace le poulailler)
    const carrySpeedFactor = carriedAnimal ? 0.82 : 1;

    if (player.isMoving) {
        player.walkTimer += 0.25;
        player.stepTimer++;
        if (player.stepTimer % (speedBoostTimer > 0 ? 2 : 5) === 0) {
            dustParticles.push(new DustParticle(
                player.x + player.width / 2,
                player.y + player.height - 4,
                speedBoostTimer > 0
            ));
        }
        if (player.stepTimer >= 10) {
            player.stepTimer = 0;
            const footSide = (Math.floor(player.walkTimer) % 2 === 0) ? -5 : 5;
            footprints.push(new Footprint(
                player.x + player.width / 2 + footSide,
                player.y + player.height - 4,
                Math.atan2(moveY, moveX)
            ));
        }

        const nextX = player.x + moveX * player.speed * carrySpeedFactor;
        if (!collidesWithEnvironment(nextX, player.y, player.width, player.height)) {
            player.x = nextX;
        }
        const nextY = player.y + moveY * player.speed * carrySpeedFactor;
        if (!collidesWithEnvironment(player.x, nextY, player.width, player.height)) {
            player.y = nextY;
        }
    } else {
        player.walkTimer = 0;
    }

    if (moveX < -0.1) player.facingLeft = true;
    else if (moveX > 0.1) player.facingLeft = false;

    updateCamera();

    // Update footprints & dust particles
    for (let i = footprints.length - 1; i >= 0; i--) {
        footprints[i].update();
        if (footprints[i].life <= 0) footprints.splice(i, 1);
    }
    for (let i = dustParticles.length - 1; i >= 0; i--) {
        dustParticles[i].update();
        if (dustParticles[i].life <= 0) dustParticles.splice(i, 1);
    }

    // Powerups collision
    for (let i = powerups.length - 1; i >= 0; i--) {
        const p = powerups[i];
        p.life--;
        if (p.life <= 0) { powerups.splice(i, 1); continue; }
        if (rectsOverlap(player.x, player.y, player.width, player.height, p.x, p.y, p.width, p.height)) {
            speedBoostTimer = 300;
            player.speed = boostedSpeed;
            floatingTexts.push(new FloatingText(player.x, player.y, "VITESSE MAX!", "#fffa65"));
            powerups.splice(i, 1);
        }
    }

    // Deposit: reaching the coop with a carried animal scores its points
    if (carriedAnimal &&
        rectsOverlap(player.x, player.y, player.width, player.height, coop.x, coop.y, coop.width, coop.height)) {
        const animal = carriedAnimal;
        carriedAnimal = null;
        deliverAnimalToCoop(animal, 'player');
    }

    if (gameWon) return;

    // Animals update & pickup (the player carries one animal, the dog can herd another)
    for (let i = animals.length - 1; i >= 0; i--) {
        const animal = animals[i];
        animal.update();
        if (gameWon) break; // livraison gagnante : on fige tout de suite

        if (animal.removed) {
            animals.splice(i, 1);
            continue;
        }

        const pickupPadding = (animal.type === 'golden') ? 8 : 2;
        if (animal.guarded && dog && dog.herdTarget === animal &&
            rectsOverlap(player.x, player.y, player.width, player.height, animal.x, animal.y, animal.width, animal.height, pickupPadding)) {
            entrustToDog(animal);
            continue;
        }
        if (!animal.captured && !animal.carried && !animal.herded && !carriedAnimal &&
            rectsOverlap(player.x, player.y, player.width, player.height, animal.x, animal.y, animal.width, animal.height, pickupPadding)) {

            animal.carried = true;
            animal.fleeing = false;
            animal.alertTimer = 0;
            carriedAnimal = animal;
            floatingTexts.push(new FloatingText(player.x, player.y - 14, "Au poulailler !", "#ffffff"));
            if (animal.type === 'chicken' || animal.type === 'golden') {
                playChickenSound();
            }
        }
    }

    updateEffects();
}

// --- MINI-MAP & OFF-SCREEN INDICATORS ---

function drawMiniMap() {
    const mapW = 160;
    const mapH = 120;
    const mapX = SCREEN_WIDTH - mapW - 14;
    const mapY = 14;
    const scaleX = mapW / WORLD_WIDTH;
    const scaleY = mapH / WORLD_HEIGHT;

    ctx.save();
    // Background
    ctx.fillStyle = 'rgba(14, 26, 18, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapW, mapH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapW, mapH, 10);
    ctx.clip();

    // River on minimap
    ctx.fillStyle = 'rgba(41, 182, 246, 0.7)';
    ctx.fillRect(mapX, mapY + river.y * scaleY, mapW, river.height * scaleY);

    // Bridges on minimap
    ctx.fillStyle = '#8d6e63';
    bridges.forEach(b => {
        ctx.fillRect(mapX + b.x * scaleX, mapY + b.y * scaleY, b.width * scaleX, b.height * scaleY);
    });

    // House & Coop
    ctx.fillStyle = '#a29bfe';
    ctx.fillRect(mapX + house.x * scaleX, mapY + house.y * scaleY, house.width * scaleX, house.height * scaleY);
    ctx.fillStyle = '#f1c40f';
    ctx.fillRect(mapX + coop.x * scaleX, mapY + coop.y * scaleY, coop.width * scaleX, coop.height * scaleY);

    // Camera viewport frame
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
        mapX + camera.x * scaleX,
        mapY + camera.y * scaleY,
        SCREEN_WIDTH * scaleX,
        SCREEN_HEIGHT * scaleY
    );

    // Animals
    animals.forEach(a => {
        if (a.captured) return;
        ctx.fillStyle = (a.type === 'golden') ? '#ffd700' : (a.type === 'chicken' ? '#ffffff' : '#fab1a0');
        ctx.beginPath();
        ctx.arc(mapX + (a.x + a.width / 2) * scaleX, mapY + (a.y + a.height / 2) * scaleY, a.type === 'golden' ? 3.5 : 2, 0, Math.PI * 2);
        ctx.fill();
    });

    // Foxes (red triangles when hunting, pulsing amber when fleeing with a stolen animal)
    const mapPulse = 0.65 + Math.sin(Date.now() / 120) * 0.35;
    foxes.forEach(f => {
        if (f.state !== 'hunting' && !f.stolenData) return;
        const fx = mapX + (f.x + f.width / 2) * scaleX;
        const fy = mapY + (f.y + f.height / 2) * scaleY;
        ctx.fillStyle = f.stolenData ? `rgba(255, 195, 18, ${mapPulse})` : '#ff4757';
        ctx.beginPath();
        ctx.moveTo(fx, fy - (f.stolenData ? 5 : 4));
        ctx.lineTo(fx - (f.stolenData ? 4.5 : 3.5), fy + (f.stolenData ? 4 : 3));
        ctx.lineTo(fx + (f.stolenData ? 4.5 : 3.5), fy + (f.stolenData ? 4 : 3));
        ctx.closePath();
        ctx.fill();
    });

    // Player (bright green dot)
    ctx.fillStyle = '#2ecc71';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(
        mapX + (player.x + player.width / 2) * scaleX,
        mapY + (player.y + player.height / 2) * scaleY,
        3.5, 0, Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

function drawOffscreenAlerts() {
    // Show subtle edge arrow if a hunting fox, fleeing thief fox or wild golden chicken is off-screen
    const targets = [];
    foxes.forEach(f => {
        if (f.state === 'hunting') {
            targets.push({ x: f.x + f.width / 2, y: f.y + f.height / 2, color: '#ff4757', label: '🦊' });
        } else if (f.stolenData) {
            targets.push({ x: f.x + f.width / 2, y: f.y + f.height / 2, color: '#ffa502', label: '🦊' });
        }
    });
    animals.forEach(a => {
        if (!a.captured && !a.carried && a.type === 'golden') {
            targets.push({ x: a.x + a.width / 2, y: a.y + a.height / 2, color: '#ffd700', label: '🌟' });
        }
    });

    targets.forEach(t => {
        const sx = t.x - camera.x;
        const sy = t.y - camera.y;
        if (sx >= 20 && sx <= SCREEN_WIDTH - 20 && sy >= 20 && sy <= SCREEN_HEIGHT - 20) return;

        const angle = Math.atan2(sy - SCREEN_HEIGHT / 2, sx - SCREEN_WIDTH / 2);
        const edgeX = Math.max(26, Math.min(SCREEN_WIDTH - 26, sx));
        const edgeY = Math.max(26, Math.min(SCREEN_HEIGHT - 26, sy));

        ctx.save();
        ctx.translate(edgeX, edgeY);
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.label, 0, 1);

        // Directional pointer
        ctx.rotate(angle);
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(13, -5);
        ctx.lineTo(13, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    });
}

function draw() {
    ctx.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    // --- WORLD SPACE RENDERING (with camera offset, snapped to pixel grid) ---
    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

    drawWorldTerrain();
    drawCloudShadows();
    drawFoliage();

    // Footprints & running dust on ground
    footprints.forEach(fp => fp.draw());
    dustParticles.forEach(dp => dp.draw());

    // Coop glow, captured animals inside coop & Chimney smoke (over background.webp clearing)
    drawCoopGlow();
    animals.forEach(animal => {
        if (animal.captured) animal.draw();
    });
    smokeParticles.forEach(p => p.draw());

    // 2.5D Depth Sorting (Y-Sorting): obstacles, animals, foxes, powerups, dog & player
    const time = Date.now() / 1000;
    const renderables = [];

    obstacles.forEach(obs => {
        if (obs.x + obs.w < camera.x - 50 || obs.x > camera.x + SCREEN_WIDTH + 50 ||
            obs.y + obs.h < camera.y - 50 || obs.y > camera.y + SCREEN_HEIGHT + 50) {
            return;
        }
        renderables.push({
            sortY: obs.y + obs.h - 4,
            drawFn: () => drawSingleObstacle(obs, time)
        });
    });

    animals.forEach(animal => {
        if (animal.captured || animal.carried) return;
        renderables.push({
            sortY: animal.y + 44,
            drawFn: () => {
                drawShadow(animal.x, animal.y, animal.width || 40, animal.height || 40, 0.2);
                animal.draw();
            }
        });
    });

    foxes.forEach(fox => {
        renderables.push({
            sortY: fox.y + fox.height,
            drawFn: () => {
                drawShadow(fox.x, fox.y, fox.width, fox.height, 0.2);
                fox.draw();
            }
        });
    });

    powerups.forEach(p => {
        renderables.push({
            sortY: p.y + p.height,
            drawFn: () => p.draw()
        });
    });

    if (dog) {
        renderables.push({
            sortY: dog.y + dog.height,
            drawFn: () => {
                drawShadow(dog.x, dog.y, dog.width, dog.height, 0.2);
                dog.draw();
            }
        });
    }

    const playerAnim = carriedAnimal
        ? (player.isMoving ? 'carryWalk' : 'carryIdle')
        : (player.isMoving ? 'walk' : 'idle');

    renderables.push({
        sortY: player.y + player.height,
        drawFn: () => {
            drawShadow(player.x, player.y, player.width, player.height, 0.3);
            if (speedBoostTimer > 0) {
                ctx.save();
                ctx.shadowBlur = 14;
                ctx.shadowColor = 'rgba(255, 225, 80, 0.95)';
                drawSprite('girl', playerAnim, player.x, player.y, player.width, player.height, player.facingLeft, time);
                ctx.restore();
            } else {
                drawSprite('girl', playerAnim, player.x, player.y, player.width, player.height, player.facingLeft, time);
            }
        }
    });

    // Carried animal drawn just after the player, held above her head
    if (carriedAnimal) {
        const heldAnimal = carriedAnimal;
        renderables.push({
            sortY: player.y + player.height + 2,
            drawFn: () => heldAnimal.draw()
        });
    }

    renderables.sort((a, b) => a.sortY - b.sortY);
    renderables.forEach(item => item.drawFn());

    drawBorder();

    // World particles, lucioles & floating texts
    particles.forEach(p => p.draw());
    floatingTexts.forEach(ft => ft.draw());
    drawFireflies();

    ctx.restore();

    // --- SCREEN SPACE RENDERING (HUD, Weather, Mini-map, Overlays) ---
    drawSunbeams();
    drawWeather();

    if (isPlaying || isCountingDown) {
        drawOffscreenAlerts();
        drawMiniMap();
    }

    // Update HTML HUD
    hudScore.innerText = score;
    hudTimer.innerText = (elapsedTime / 1000).toFixed(1) + "s";

    if (isPaused) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
        ctx.fillStyle = '#f1c40f';
        ctx.font = "bold 52px 'Pixelify Sans', Outfit, sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText('PAUSE', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 20);
        ctx.fillStyle = '#ffffff';
        ctx.font = "20px Outfit, sans-serif";
        ctx.fillText('Appuyez sur P ou Échap pour reprendre la partie', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 30);
        ctx.textAlign = 'left';
    }

    if (gameWon) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(0, SCREEN_HEIGHT / 2 - 60, SCREEN_WIDTH, 120);
        ctx.fillStyle = '#FFD700';
        ctx.font = "bold 46px 'Pixelify Sans', Outfit, sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText('VICTOIRE ! Bravo ' + playerName, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 16, SCREEN_WIDTH - 40);
        ctx.textAlign = 'left';
    }

    if (isCountingDown) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
        ctx.fillStyle = 'white';
        ctx.font = "bold 120px 'Pixelify Sans', Outfit, sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(countdown, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2);
        ctx.font = "bold 32px 'Pixelify Sans', Outfit, sans-serif";
        ctx.fillText('PRÊT ?', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 100);
        ctx.font = "20px Outfit, sans-serif";
        ctx.fillStyle = '#a8e6cf';
        ctx.fillText('Explore la forêt et ramène les animaux au poulailler !', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 100, SCREEN_WIDTH - 40);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
    }

    // Smooth fade-in transition
    if (screenFade > 0) {
        ctx.fillStyle = `rgba(14, 26, 18, ${screenFade})`;
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    }

    // Message temporaire (sifflet, manette, vol du renard...)
    if (hudMessage.timer > 0) {
        const alpha = Math.min(1, hudMessage.timer / 30);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "bold 17px Outfit, sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const boxW = Math.min(SCREEN_WIDTH - 24, ctx.measureText(hudMessage.text).width + 36);
        const boxX = SCREEN_WIDTH / 2 - boxW / 2;
        const boxY = SCREEN_HEIGHT - 66;
        ctx.fillStyle = 'rgba(14, 26, 18, 0.9)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, 38, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hudMessage.color;
        ctx.fillText(hudMessage.text, SCREEN_WIDTH / 2, boxY + 20);
        ctx.restore();
    }
}

// Boucle : l'affichage suit l'écran, la simulation avance toujours par pas de 1/60 s
const MAX_CATCH_UP_MS = 200; // après un gel, on ne rattrape pas plus de 0,2 s
let lastFrameTime = null;
let stepAccumulator = 0;
function advanceSimulation(frameTime) {
    if (lastFrameTime === null) lastFrameTime = frameTime;
    stepAccumulator += Math.min(MAX_CATCH_UP_MS, Math.max(0, frameTime - lastFrameTime));
    lastFrameTime = frameTime;
    let steps = 0;
    while (stepAccumulator >= STEP_MS - 0.001) {
        stepAccumulator -= STEP_MS;
        update();
        steps++;
    }
    return steps;
}
function gameLoop(frameTime) {
    requestAnimationFrame(gameLoop); // relancée d'abord : une erreur isolée ne fige pas le jeu
    advanceSimulation(frameTime);
    draw();
}

// Restore saved player name and enable Enter key on input
const nameInput = document.getElementById('player-name-input');
const savedPlayerName = readStorage('forestGamePlayerName');
if (savedPlayerName) {
    playerName = savedPlayerName;
    if (nameInput) nameInput.value = savedPlayerName;
}
if (nameInput) {
    nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            startGame();
        }
    });
}

// Initialize world preview behind start screen
resetGame(false);
displayHighScores();
requestAnimationFrame(gameLoop);
