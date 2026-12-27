// Socle : canvas, images, état partagé, stockage

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Taille de la vue (en pixels du monde). 800 x 600 sur ordinateur, adaptée à la place disponible sur téléphone.
let SCREEN_WIDTH = 800;
let SCREEN_HEIGHT = 600;
const WORLD_WIDTH = 1600;
const WORLD_HEIGHT = 1200;

const camera = { x: 0, y: 0 };

// Planches de sprites pixel-art animées (le décor, lui, est entièrement dessiné par pixelart.js)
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

// Préchargement : le bouton de démarrage reste désactivé tant que les images ne sont pas prêtes
let assetsReady = false;
function imageReady(img) {
    if (img.complete && img.naturalWidth !== 0) return Promise.resolve();
    return new Promise(resolve => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
    });
}
const assetsPromise = Promise.all(Object.values(spriteImgs).map(imageReady)).then(() => {
    assetsReady = true;
    const startBtn = document.getElementById('start-btn');
    if (startBtn) {
        startBtn.disabled = false;
        startBtn.textContent = "Commencer l'aventure";
    }
});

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

// Temps d'ambiance : avance avec la simulation, donc figé en pause comme tout le reste
let ambientTicks = 0;
const ambientTime = () => ambientTicks / 60;

// Commandes
let keys = {};
let gamepadState = {};

// Personnages
const player = {
    x: 350,
    y: 420,
    width: 48,
    height: 48,
    speed: 4,
    vx: 0,
    vy: 0,
    facingLeft: false,
    isMoving: false,
    walkTimer: 0,
    stepTimer: 0,
    idleTicks: 0
};
const coop = { x: 0, y: 0, width: 144, height: 84 }; // zone de dépôt, placée par useLevel()
let animals = [];
let foxes = [];
let dog;
let carriedAnimal = null; // Animal porté par la joueuse, à rapporter au poulailler

// Partie en cours
let playerName = "Joueur";
let isPlaying = false;
let isPaused = false;
let gameWon = false;
let score = 0;
let targetScore = 30;
let particles = [];
let floatingTexts = [];
let footprints = [];
let dustParticles = [];
let screenFade = 0; // fondu d'ouverture (1 -> 0)

// Message temporaire (sifflet, manette, renard...), affiché en HTML pour rester lisible sur téléphone
const hudMessage = { text: '', color: '#ffffff', timer: 0 };
function showHudMessage(text, color = '#ffffff') {
    hudMessage.text = text;
    hudMessage.color = color;
    hudMessage.timer = 170; // un peu moins de 3 secondes
}

// Bonus de vitesse
let powerups = [];
let speedBoostTimer = 0;
const normalSpeed = 4;
const boostedSpeed = 8;

// Temps de jeu : compté en pas de simulation (60 par seconde), donc identique sur tous les écrans
const STEPS_PER_SECOND = 60;
const STEP_MS = 1000 / STEPS_PER_SECOND;
let playTicks = 0;
let elapsedTime = 0;

// Fin de partie : la simulation est figée, seuls les effets de fête continuent
let victoryTicks = 0;
let victoryScreenShown = false;
let lastRunIsRecord = false;

// Compte à rebours
let countdown = 3;
let isCountingDown = false;
let countdownTicks = 0;

function triggerShake() {
    if (settings.calme) return;
    canvas.classList.remove('shake-canvas');
    void canvas.offsetWidth;
    canvas.classList.add('shake-canvas');
    setTimeout(() => canvas.classList.remove('shake-canvas'), 400);
}

// Vue : la carte occupe toute la place laissée par le bandeau et les commandes tactiles.
let renderScale = 0;
function layoutView() {
    const area = document.getElementById('canvas-wrapper');
    const cw = area ? area.clientWidth : 0;
    const ch = area ? area.clientHeight : 0;
    let zoom = 1;
    if (cw > 0 && ch > 0) {
        if (document.body.classList.contains('touch-device')) {
            if (ch >= cw) {
                SCREEN_WIDTH = Math.round(clampView(cw, 440, 800));
                zoom = cw / SCREEN_WIDTH;
                SCREEN_HEIGHT = Math.round(clampView(ch / zoom, 360, 800));
            } else {
                SCREEN_HEIGHT = Math.round(clampView(ch, 400, 600));
                zoom = ch / SCREEN_HEIGHT;
                SCREEN_WIDTH = Math.round(clampView(cw / zoom, 440, 800));
            }
            zoom = Math.min(cw / SCREEN_WIDTH, ch / SCREEN_HEIGHT);
        } else {
            SCREEN_WIDTH = 800;
            SCREEN_HEIGHT = 600;
            zoom = Math.min(1.5, (cw - 10) / 800, (ch - 10) / 600);
        }
        canvas.style.width = Math.floor(SCREEN_WIDTH * zoom) + 'px';
        canvas.style.height = Math.floor(SCREEN_HEIGHT * zoom) + 'px';
    }
    // Facteur entier : des pixels nets, sans flou d'étirement
    const scale = clampView(Math.ceil(zoom * (window.devicePixelRatio || 1) - 0.1), 1, 2);
    if (renderScale !== scale || canvas.width !== SCREEN_WIDTH * scale || canvas.height !== SCREEN_HEIGHT * scale) {
        renderScale = scale;
        canvas.width = SCREEN_WIDTH * scale;
        canvas.height = SCREEN_HEIGHT * scale;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.imageSmoothingEnabled = false;
    }
}
const clampView = (v, a, b) => (v < a ? a : v > b ? b : v);

// Contours clairs de nuit : la silhouette d'un sprite, sans son intérieur
const outlineCache = new Map();
function spriteOutline(img, sx, size, color, key) {
    const id = key + '|' + sx + '|' + color;
    if (outlineCache.has(id)) return outlineCache.get(id);
    const c = document.createElement('canvas');
    c.width = c.height = size + 2;
    const g = c.getContext('2d');
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(img, sx, 0, size, size, dx, dy, size, size);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, size + 2, size + 2);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(img, sx, 0, size, size, 1, 1, size, size);
    outlineCache.set(id, c);
    return c;
}
// Rempli pendant le dessin des personnages, repeint après l'obscurité (null = de jour)
let nightQueue = null;
const NIGHT_OUTLINES = { fox: '#ff9466', rabbit: '#fff0b8', chicken: '#fff0b8', golden: '#ffe27a', dog: '#c4e4ff', girl: '#fff6da' };

function blitSprite(img, sx, size, x, y, w, h, flipX, alpha = 1) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x + w / 2, y + h / 2);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, sx, 0, size, size, -w / 2, -h / 2, w, h);
    ctx.restore();
}

// Dessine une image d'une planche de sprites, alignée sur la grille de pixels.
function drawSprite(name, animName, x, y, w, h, flipX = false, timeSec, frameIndex = null) {
    const img = spriteImgs[name];
    const meta = SPRITE_SHEETS[name];
    const anims = SPRITE_ANIMS[name];
    const X = Math.round(x), Y = Math.round(y);
    if (!img || !img.complete || img.naturalWidth === 0) {
        ctx.fillStyle = 'rgba(90, 70, 55, 0.6)';
        ctx.fillRect(X, Y, w, h);
        return;
    }
    const anim = anims[animName] || anims[Object.keys(anims)[0]];
    const t = timeSec === undefined || timeSec === null ? ambientTime() : timeSec;
    const frame = anim.start + (frameIndex !== null && frameIndex !== undefined
        ? Math.max(0, Math.min(anim.frames - 1, frameIndex))
        : ((Math.floor(t * anim.fps) % anim.frames) + anim.frames) % anim.frames);
    const size = meta.frameSize;
    if (!nightQueue) {
        // De jour, un contour sombre détache les personnages du chemin et de l'herbe
        const px = w / size;
        blitSprite(spriteOutline(img, frame * size, size, '#2a1a12', name), 0, size + 2, X - px, Y - px, w + px * 2, h + px * 2, flipX, 0.8);
    }
    blitSprite(img, frame * size, size, X, Y, w, h, flipX);
    if (nightQueue) nightQueue.push({ name, img, sx: frame * size, size, x: X, y: Y, w, h, flipX });
}
