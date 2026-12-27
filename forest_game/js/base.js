// Socle : canvas, images, état partagé, stockage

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
