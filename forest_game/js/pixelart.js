// Décor original en pixel-art, entièrement calculé : aucune image de fond n'est utilisée.
// Chaque générateur est déterministe (graine fixe), donc un niveau a toujours le même visage.

// ---------- Outils ----------
function rngOf(seed) {
    let s = seed | 0;
    return () => {
        s = (s + 0x6D2B79F5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const NOISE_TABLE = new Float32Array(65536);
{
    const r = rngOf(77);
    for (let i = 0; i < 65536; i++) NOISE_TABLE[i] = r();
}
const hash2 = (x, y) => NOISE_TABLE[((x & 255) << 8) | (y & 255)];
function noise2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm2 = (x, y) => noise2(x, y) * 0.55 + noise2(x * 2.1 + 9, y * 2.1 + 4) * 0.3 + noise2(x * 4.3 + 31, y * 4.3 + 17) * 0.15;
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5);
const dither = (x, y) => BAYER4[((y & 3) << 2) | (x & 3)];
const clampTo = (v, a, b) => (v < a ? a : v > b ? b : v);

// Couleurs au format des tampons d'image (ABGR sur 32 bits)
const rgb32 = hex => {
    const n = parseInt(hex.slice(1), 16);
    return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | (n >> 16)) >>> 0;
};
const ramp = list => list.split(' ').map(rgb32);
const shade = (colors, v) => colors[clampTo(Math.floor(v), 0, colors.length - 1)];
const darken = (c, k) => ((255 << 24) | (((c >> 16 & 255) * k) << 16) | (((c >> 8 & 255) * k) << 8) | ((c & 255) * k)) >>> 0;

function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}
// Peint un petit canvas pixel par pixel ; outline ajoute un contour d'une couleur.
function pixelCanvas(w, h, fn, outline) {
    const c = makeCanvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    const b = new Uint32Array(im.data.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = fn(x, y) || 0;
    if (outline) {
        const s = b.slice();
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (s[i] && (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !s[i - 1] || !s[i + 1] || !s[i - w] || !s[i + w])) b[i] = outline;
        }
    }
    g.putImageData(im, 0, 0);
    return c;
}
// Petit dessin décrit par des lignes de texte
function textSprite(rows, palette) {
    const w = Math.max(...rows.map(r => r.length));
    return pixelCanvas(w, rows.length, (x, y) => {
        const c = rows[y][x];
        return c && c !== ' ' ? palette[c] : 0;
    });
}

// ---------- Palettes ----------
const PAL = {
    bark: ramp('#24130f #3d2218 #5b3522 #7c4c2e #9a6539 #b98249'),
    wood: ramp('#2a1610 #4a2818 #6d3f22 #8c5529 #a96b35 #c58747 #dba45e'),
    stone: ramp('#1c2026 #363c42 #50575c #6d7475 #8d9490 #aeb3a8'),
    wall: ramp('#2b2a2e #55565a #6f716f #888982 #a19f92 #bbb7a4 #d2cbb4'),
    thatch: ramp('#43210f #70401a #9a6322 #c08630 #dba744 #efc561 #fbe08c'),
    tile: ramp('#3a1016 #64181c #912822 #b83d2b #d6573a #ec7a50 #f8a070'),
    straw: ramp('#6d4316 #a56f1e #cf9a30 #ecc04c #fbdd78'),
    soil: ramp('#321a12 #4d2a1b #6a3d26 #835031'),
    snow: ramp('#4a5c9c #6b80bd #93aadb #b8cdf0 #dbe8fb #f8fcff'),
    pine: ramp('#06281f #0a3a2c #105035 #1b6a3c #2f8a42 #58ab4c'),
    pineDark: ramp('#052420 #083029 #0d4232 #15583a #246f40 #3d8a46'),
    pineSnow: ramp('#0a1638 #112350 #1a3566 #264a7c #36628f'),
    leaf: ramp('#0a3322 #125330 #1f7436 #37963d #61b645 #a0d655'),
    marsh: ramp('#1b3a38 #2b5240 #4a6c3e #75843c #a99c42 #dcc25c'),
    gold: ramp('#3a1c1c #6b2f1f #a04a22 #d07428 #eca036 #ffd062'),
    rust: ramp('#33151c #5e1f22 #922f26 #c04a2a #e07236 #f7a04c'),
    willow: ramp('#16302c #27493a #46683a #72883a #a6a844 #d9cd62'),
    bushSnow: ramp('#1a2550 #26386c #365088 #4c6aa2'),
    roundSnow: ramp('#1a1f48 #2a3060 #3c4578 #525e92')
};

// ---------- Végétation et rochers ----------
function pinePix(seed, colors, snow) {
    const w = 88, h = 128, cx = 44, tiers = 5, top = 3, bot = h - 17;
    return pixelCanvas(w, h, (x, y) => {
        const dx = x - cx, ad = Math.abs(dx);
        if (y >= bot - 6 && ad < 6 + (y > h - 4 ? 2 : 0) && y < h - 1) return shade(PAL.bark, 2.6 - dx * 0.32 + hash2(x + seed, y >> 2) * 1.4);
        const t = (y - top) / (bot - top);
        if (t < 0) return 0;
        const q = clampTo(t, 0, 0.9999) * tiers - ad * 0.012 + hash2((x + seed) >> 1, seed) * 0.16;
        const k = clampTo(Math.floor(q), 0, tiers - 1), f = q - k;
        const hw = 2 + (k + 0.35 + Math.min(f, 1) * 0.85) / tiers * 36 + (hash2(y >> 1, seed + k) - 0.5) * 5;
        if (ad > hw || t > 1.03 || (k === tiers - 1 && f > 0.92 + hash2(x >> 1, seed + 3) * 0.12)) return 0;
        const cl = hash2((x + (y >> 1)) >> 2, (y >> 1) + seed), fine = hash2(x + seed * 3, y);
        const v = 3.5 - ad / hw * 1.2 - dx / hw * 0.9 - (f < 0.2 ? 1.7 : 0) + (cl - 0.5) * 2.4 + (fine - 0.5) * 0.7;
        if (snow) {
            const s = (f > 0.42 ? 1.2 : -1.4) + (cl - 0.4) * 2.6 - dx / hw * 0.7;
            if (s > 0.6) return shade(snow, 2.2 + s * 0.9 - dx / hw);
        }
        return shade(colors, v);
    }, colors[0]);
}
function crownPix(seed, colors, w, h, trunk, opt = {}) {
    const r = rngOf(seed), cx = w / 2, ch = h - trunk, blobs = [];
    for (let i = 0; i < 15; i++) {
        const a = r() * 6.283, q = Math.sqrt(r());
        blobs.push([cx + Math.cos(a) * q * (w * 0.5 - w * 0.19), ch * 0.52 + Math.sin(a) * q * (ch * 0.5 - ch * 0.21), w * (0.13 + r() * 0.07)]);
    }
    blobs.push([cx, ch * 0.5, w * 0.27]);
    blobs.sort((a, b) => a[1] - b[1]);
    return pixelCanvas(w, h, (x, y) => {
        let hit = null;
        for (const d of blobs) {
            const e = (x - d[0]) ** 2 + ((y - d[1]) * 1.12) ** 2, j = d[2] + (hash2(x >> 1, (y >> 1) + seed) - 0.5) * 3;
            if (e < j * j) hit = d;
        }
        if (hit) {
            const cl = hash2((x + (y & 2)) >> 2, (y >> 1) + seed * 5);
            const v = 2.9 - (x - hit[0]) / hit[2] * 0.9 - (y - hit[1]) / hit[2] * 1.5 - (x - cx) / w * 1.2 - (y - ch * 0.45) / ch * 1.6 + (cl - 0.5) * 2.1;
            if (opt.snow && (y - hit[1]) / hit[2] < -0.25 + cl * 0.4) return shade(opt.snow, 3.4 + (cl - 0.5) * 2.5 - (x - cx) / w * 2);
            if (opt.berry && hash2(x >> 1, (y >> 1) + seed * 9) > 0.975) return opt.berry;
            return shade(colors, v);
        }
        const dx = x - cx, tw = w * 0.055 + (y > h - 6 ? (y - h + 6) * 0.8 : 0);
        if (trunk && y > ch * 0.6 && Math.abs(dx) < tw && y < h - 1) return shade(PAL.bark, 2.7 - dx / tw * 1.5 + (hash2(x + seed, y >> 2) - 0.5) * 1.6);
        return 0;
    }, colors[0]);
}
function willowPix(seed) {
    const w = 132, h = 136, cx = 66, low = [], colors = PAL.willow;
    for (let x = 0; x < w; x++) {
        const u = (x - cx) / 64;
        low[x] = Math.abs(u) < 1 ? 46 + Math.sqrt(1 - u * u) * 52 + (hash2(x >> 2, seed) - 0.5) * 34 : 0;
    }
    return pixelCanvas(w, h, (x, y) => {
        const dx = x - cx, u = dx / 64;
        const topY = 40 - Math.sqrt(Math.max(0, 1 - u * u)) * 37 + (hash2(x >> 1, seed + 4) - 0.5) * 3;
        if (Math.abs(u) < 1 && y > topY && y < low[x] && (y < 56 || hash2(x >> 1, seed + 8) > 0.2 + (y - 56) / 190)) {
            const s = hash2(x >> 1, seed + 2), cl = hash2(x >> 1, (y >> 2) + seed);
            return shade(colors, 3.9 - (y - topY) / 52 - u + (s - 0.5) * 2.4 + (cl - 0.5) * 1.5);
        }
        const bend = Math.sin(y * 0.05) * 4, ax = Math.abs(dx - bend), tw = 7 + (y > h - 10 ? (y - h + 10) * 0.9 : 0);
        if (y > 44 && ax < tw && y < h - 1) return shade(PAL.bark, 2.3 - (dx - bend) / tw * 1.4 + (hash2(x, y >> 2) - 0.5) * 1.6);
        return 0;
    }, colors[0]);
}
function rockPix(seed, w, h, cap) {
    return pixelCanvas(w, h, (x, y) => {
        const u = (x - w / 2) / (w / 2 - 1), v = (y - h * 0.56) / (h * 0.44);
        const e = Math.pow(Math.abs(u), 2.4) + Math.pow(Math.abs(v), 2.2) + (noise2(x / 7 + seed, y / 7) - 0.5) * 0.42;
        if (e > 0.92) return 0;
        const f = noise2(x / 11 + seed * 3, y / 9);
        const s = 3.2 - u * 1.3 - v * 1.7 + Math.round((f - 0.5) * 3) * 0.8 + (hash2(x, y) - 0.5) * 0.5;
        if (cap && v < -0.18 + (noise2(x / 5, seed) - 0.5) * 0.75) return shade(cap, 3.3 - u * 1.1 + (hash2(x >> 1, y >> 1) - 0.5) * 2);
        return shade(PAL.stone, s);
    }, PAL.stone[0]);
}
function reedsPix(seed, colors, snow) {
    const r = rngOf(seed), stems = [];
    for (let i = 0; i < 13; i++) stems.push([4 + r() * 30, 12 + r() * 30, (r() - 0.5) * 9, r()]);
    return pixelCanvas(40, 52, (x, y) => {
        for (const [s0, len, b, k] of stems) {
            const t = (51 - y) / len;
            if (t < 0 || t > 1) continue;
            const sx = s0 + b * t * t;
            if (k > 0.62 && t > 0.74 && Math.abs(x - sx) < 1.7) return snow && t > 0.92 ? rgb32('#eef6ff') : rgb32(x < sx ? '#8a5a34' : '#5a3520');
            if (Math.abs(x - sx) < 0.8) return shade(colors, 1.5 + t * 3 + k);
        }
        return 0;
    });
}

// ---------- Clôtures, pontons, petits objets ----------
function fencePix(n, snow) {
    const w = n * 28 + 8;
    return pixelCanvas(w, 34, (x, y) => {
        const p = x % 28;
        if (p < 8 && y > 2 - (p > 1 && p < 6 ? 2 : 0)) {
            if (snow && y < 5) return rgb32('#eef5ff');
            return shade(PAL.bark, p < 1 || p > 6 ? 0 : 3.6 - p * 0.3 + (hash2(x, y >> 1) - 0.5));
        }
        if ((y > 9 && y < 16) || (y > 20 && y < 27)) {
            if (snow && (y === 10 || y === 21)) return rgb32('#dfeaff');
            return shade(PAL.bark, y === 10 || y === 15 || y === 21 || y === 26 ? 0 : 3 + (hash2(x >> 2, y) - 0.5) * 1.4);
        }
        return 0;
    });
}
// Clôture vue de côté (montée vers le nord) : n poteaux espacés de 24 px
function fenceSidePix(n, snow) {
    const h = n * 24 + 34;
    return pixelCanvas(9, h, (x, y) => {
        const p = (y + 2) % 24, post = y > h - 26 || p < 15;
        if (x === 0 || x === 8) return post ? PAL.bark[0] : 0;
        if (post) {
            if (snow && p < 3) return rgb32('#eef5ff');
            return p === 0 || p === 14 ? PAL.bark[0] : shade(PAL.bark, 3.8 - x * 0.35 + (hash2(x, y >> 1) - 0.5));
        }
        return x > 2 && x < 6 ? shade(PAL.bark, 2.4) : 0;
    });
}
function deckPix(w, h, vertical, snow) {
    const planks = ramp('#6a452b #80573a #976946 #a97b50 #bd9062');
    return pixelCanvas(w, h, (x, y) => {
        const a = vertical ? y : x, b = vertical ? x : y, n = vertical ? w : h, len = vertical ? h : w;
        const pl = Math.floor(a / 9), q = a % 9;
        if (b < 5 || b >= n - 5) {
            const post = a % 36 < 9;
            if (b === 0 || b === 4 || b === n - 1 || b === n - 5 || (post && (a % 36 === 0 || a % 36 === 8))) return PAL.bark[0];
            if (snow && post) return rgb32('#eef5ff');
            return shade(PAL.bark, post ? 4 : 2.6 + (hash2(a >> 2, b) - 0.5));
        }
        if (a >= len - 1 || q === 8) return PAL.bark[0];
        if (q > 1 && q < 5 && (b === 9 || b === n - 10)) return PAL.bark[1];
        const s = hash2(pl, w);
        if (snow && noise2(x / 13, y / 11) > 0.6) return shade(PAL.snow, 3.4 + hash2(x >> 1, y >> 1) * 1.6);
        return shade(planks, 1.2 + s * 2.2 + (q === 0 ? 1.2 : 0) + (hash2((vertical ? x : y) >> 3, a + pl * 7) - 0.5) * 1.4);
    });
}
function hayPix() {
    return pixelCanvas(36, 30, (x, y) => {
        if (x === 0 || y === 0 || x === 35 || y === 29) return PAL.straw[0];
        if (x === 10 || x === 25) return rgb32('#8a4a1c');
        const top = y < 8;
        return shade(PAL.straw, (top ? 3.6 : 2.4) + (hash2(x >> 1, y) - 0.5) * 2.4 - (y > 25 ? 1 : 0) - (y === 8 ? 1.2 : 0));
    });
}
function barrelPix() {
    return pixelCanvas(22, 30, (x, y) => {
        const bulge = 10 - Math.abs(y - 15) * 0.13, dx = x - 10.5;
        if (Math.abs(dx) > bulge) return 0;
        if (y < 5) return shade(PAL.wood, y < 1 ? 0 : 3.5);
        if (y === 9 || y === 10 || y === 21 || y === 22) return shade(PAL.stone, 2.6 - dx * 0.12);
        return shade(PAL.wood, 3.4 - dx * 0.18 - ((x % 4) === 0 ? 1.4 : 0) + (hash2(x, y >> 2) - 0.5));
    }, PAL.wood[0]);
}
// Potager : carottes et choux en rangs
function gardenPix(cols, rows, snow) {
    const w = cols * 20 + 10, h = rows * 21 + 10, orange = rgb32('#ff8a2a'), greens = ramp('#14502c #2a7f38 #4da945 #8ed45a');
    return pixelCanvas(w, h, (x, y) => {
        const gx = x - 5, gy = y - 5, cx = gx % 20 - 10, cy = gy % 21 - 11, col = Math.floor(gx / 20), row = Math.floor(gy / 21);
        const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
        if (edge < 3 && hash2(x >> 1, y >> 1) < 0.5 - edge * 0.12) return 0;
        const inside = gx >= 0 && gy >= 0 && col < cols && row < rows;
        if (inside && !snow) {
            if (col < cols / 2) {
                if (cy > -1 && cy < 7 && Math.abs(cx) < 4 - cy * 0.45) return shade([rgb32('#b85012'), orange, rgb32('#ffb45c')], cx < -1 ? 2 : cx > 1 ? 0 : 1);
                if (cy <= -1 && cy > -8 && Math.abs(cx) < 5 && hash2(x, y >> 1) > 0.36 + Math.abs(cx) * 0.04) return shade(greens, 1 + hash2(x, y) * 3);
            } else {
                const d = Math.hypot(cx, cy * 1.1);
                if (d < 7.4) return shade(greens, d > 6.4 ? 0 : 3.3 - d * 0.28 - cx * 0.1 + (hash2(x >> 1, y >> 1) - 0.5) * 1.6);
            }
        }
        if (snow && noise2(x / 9, y / 7) > 0.42) return shade(PAL.snow, 3.6 + hash2(x >> 1, y >> 1) * 1.6);
        return shade(PAL.soil, 1.4 + (inside && Math.abs(cy - 9) < 2 ? -1 : 0.4) + (hash2(x >> 1, y >> 1) - 0.5) * 1.6);
    });
}
// Lanterne sur poteau, éteinte ou allumée
function lanternPix(lit) {
    return pixelCanvas(26, 60, (x, y) => {
        const d = Math.abs(x - 12.5);
        if (y > 25 && d < 2.6) return shade(PAL.bark, d > 1.6 ? 0 : 3.6 - (x - 11));
        if (y > 55 && d < 6) return shade(PAL.stone, 3 - (x - 12) * 0.2);
        if (y < 3) return d < 4 + y * 1.6 ? rgb32('#f4f9ff') : 0;
        if (y < 7) return d < 9.6 ? (d > 8.6 || y === 6 ? PAL.bark[0] : PAL.bark[3]) : 0;
        if (y < 23 && d < 8) {
            if (d > 6.6 || y === 22 || (d < 1 && !lit)) return PAL.bark[0];
            if (!lit) return shade(ramp('#1c2748 #2a3a66 #41568c #6f88bd'), 2.4 - (x - 9) * 0.3 - (y - 9) * 0.06);
            const f = Math.hypot(x - 12.5, (y - 16) * 0.8);
            return rgb32(f < 3 ? '#fffbe0' : f < 5 ? '#ffe28a' : '#ffb53c');
        }
        if (y < 26 && d < 9.6) return d > 8.6 ? PAL.bark[0] : PAL.bark[2];
        return 0;
    });
}

// ---------- Panneaux et caneton ----------
const DUCK_COLORS = { o: rgb32('#5a3a18'), y: rgb32('#ffd84a'), l: rgb32('#fff0a0'), d: rgb32('#e0a52c'), b: rgb32('#f2803a'), k: rgb32('#2b1b17') };
const DUCK_FRAMES = [
    ['    ooo   ', '   oylyo  ', '   oykyobb', '   oyyyobb', ' o  oyyo  ', 'oyooyyyyo ', 'oydyylyyo ', ' oyddyyo  ', '  oooooo  ', '   b  b   '],
    ['    ooo   ', '   oylyo  ', '   oykyobb', '   oyyyobb', ' o  oyyo  ', 'oyooyyyyo ', 'oydyylyyo ', ' oyddyyo  ', '  oooooo  ', '    bb    ']
];
const HEN_ICON = ['     rr      ', '    rrwo     ', '    owkwyy   ', 'o   owwwrr   ', 'owo owwwo    ', 'owwowwwwwo   ', 'owwwwwddwo   ', ' owwwddwwo   ', '  owwwwwo    ', '   ooooo     ', '    y y      ', '    y y      '];
const HEN_COLORS = { r: rgb32('#e2473c'), w: rgb32('#fffdf2'), o: rgb32('#5a3a2a'), k: rgb32('#20130f'), y: rgb32('#f7a531'), d: rgb32('#d8cdb8') };
// Enseigne : une grosse poule (ou un caneton) pour savoir où rapporter les animaux
function signPix(kind, snow) {
    const icon = kind === 'canard' ? DUCK_FRAMES[0] : HEN_ICON, colors = kind === 'canard' ? DUCK_COLORS : HEN_COLORS;
    const iw = Math.max(...icon.map(r => r.trimEnd().length)), ox = Math.round((44 - iw * 2) / 2), oy = Math.round((32 - icon.length * 2) / 2) + 3;
    return pixelCanvas(44, 60, (x, y) => {
        if (y < 38 && y > 1) {
            if (snow && y < 5) return x > 1 && x < 42 ? rgb32('#f4f9ff') : 0;
            if (x === 0 || x === 43 || y === 2 || y === 37) return PAL.wood[0];
            const c = (icon[(y - oy) >> 1] || '')[(x - ox) >> 1];
            if (y >= oy && x >= ox && c && c !== ' ') return colors[c];
            if (x < 3 || x > 40 || y < 5 || y > 34) return shade(PAL.wood, 3 + hash2(x >> 2, y));
            return shade(ramp('#e8c98c #f0d59c #f7e2b2'), hash2(x >> 3, y >> 1) * 3);
        }
        if (y >= 38 && (Math.abs(x - 10) < 3 || Math.abs(x - 33) < 3)) return shade(PAL.wood, 3 - ((x + 1) % 5) * 0.4);
        return 0;
    });
}

// ---------- Bâtiments ----------
function stoneWall(x, y, seed) {
    const row = Math.floor(y / 11), off = (hash2(row, seed) * 20) | 0, bw = 15 + ((hash2(row, seed + 3) * 7) | 0);
    const cell = Math.floor((x + off) / bw), px = (x + off) % bw, py = y % 11;
    if (px === 0 || py === 0) return shade(PAL.wall, 0.6);
    const tone = hash2(cell + seed, row * 3);
    return shade(PAL.wall, 2.1 + tone * 2.4 + (py < 3 ? 0.9 : 0) - (py > 8 ? 0.9 : 0) - (px > bw - 3 ? 0.7 : 0) + (hash2(x, y) - 0.5) * 0.7);
}
function plankWall(x, y, vertical = true) {
    const a = vertical ? x : y, b = vertical ? y : x, p = a % 8, n = Math.floor(a / 8);
    if (p === 0) return PAL.wood[1];
    return shade(PAL.wood, 2.8 + hash2(n, 5) * 1.4 + (p < 3 ? 0.6 : 0) - (p > 6 ? 0.7 : 0) + (hash2(a, b >> 3) - 0.5) * 1.3);
}
function windowPix(x, y, w, h, lit) {
    if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) return shade(PAL.wood, x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 0 : 4);
    if (Math.abs(x - w / 2) < 1 || Math.abs(y - h / 2) < 1) return PAL.wood[2];
    if (lit) return rgb32(y < h / 2 ? '#fff1b8' : '#ffc861');
    return rgb32((x + y) % 11 < 3 ? '#a9dcf5' : y < h / 2 ? '#3f7fb5' : '#2b5f98');
}
const snowDepth = (x, seed) => 7 + noise2(x / 9, seed) * 9;

// Chaumière : murs de pierre, toit de chaume, cheminée, porte et fenêtre fleurie
function cottagePix(snow, lit) {
    const W = 180, H = 214, cx = 86;
    const top = x => { const u = Math.abs(x - cx) / 84; return 8 + Math.pow(u, 1.75) * 112 + (hash2(x >> 1, 4) - 0.5) * 3; };
    const low = x => { const d = Math.abs(x - cx); return Math.min(142 + (hash2(x >> 1, 9) - 0.5) * 6, 76 + d * 0.98 + (hash2(x >> 1, 12) - 0.5) * 6); };
    return pixelCanvas(W, H, (x, y) => {
        const dx = x - cx, ad = Math.abs(dx);
        // cheminée
        if (x > 122 && x < 148 && y > 26 && y < top(x) + 14) {
            if (y < 34) return snow && y < 31 ? PAL.snow[5] : x < 124 || x > 146 || y === 33 ? PAL.stone[0] : shade(PAL.stone, 4.2 - (x - 123) * 0.08);
            if (x > 124 && x < 146) return x === 125 || x === 145 ? PAL.stone[0] : darken(stoneWall(x + 7, y, 31), x > 138 ? 0.7 : 0.92);
        }
        if (ad < 84) {
            const t = top(x), l = low(x);
            if (y >= t && y < l) {
                // le chaume : brins couchés dans le sens de la pente, en trois épaisseurs
                const slope = dx * 0.55, band = (y - t) / (l - t);
                const strand = hash2((x + ((y * slope / 60) | 0)) >> 1, (y >> 3) + 40), fine = hash2(x, y >> 1);
                let v = 4.9 - band * 1.9 - dx / 84 * 1.1 + (strand - 0.5) * 2.6 + (fine - 0.5) * 0.9;
                if (l - y < 15) v = 3.3 + (strand - 0.5) * 3 - dx / 84 * 0.8 - (l - y < 4 ? 2 : 0) + (l - y > 12 ? -1.8 : 0);
                if (snow && l - y > 15) {
                    const n = noise2(x / 9, y / 13);
                    if (y - t > -1 && (l - y) > snowDepth(x, 3) + 9) return shade(PAL.snow, 4.7 - (x / W - 0.4) * 2.2 + (n - 0.5) * 2.4 - ((l - y) < 32 ? 1 : 0) + dither(x, y) * 0.7);
                }
                return shade(PAL.thatch, v);
            }
            // sous le toit : pignon en pierre, poutres
            if (y >= l && ad < 68 && y < H - 3) {
                const wx = x - (cx - 68), wy = y;
                const shadowed = y - l < 7 ? 0.55 : 1;
                if (ad > 61) return darken(shade(PAL.wood, 3.4 + (hash2(x, y >> 3) - 0.5) * 1.5 - (ad > 66 ? 2.5 : 0)), shadowed);
                if (wy > 132 && wy < 140) return shade(PAL.wood, wy === 133 || wy === 139 ? 0 : 3.4 + (hash2(x >> 3, wy) - 0.5) * 1.4);
                // lucarne du pignon
                if (x > cx - 12 && x < cx + 12 && y > 104 && y < 128) return windowPix(x - cx + 11, y - 105, 23, 23, lit);
                // porte
                const px = x - (cx - 48), py = y - 152;
                if (px >= 0 && px < 40 && py >= 0) {
                    if (px < 4 || px > 35 || py < 5) return shade(PAL.wood, px === 0 || px === 39 || py === 0 ? 0 : 4.4 - px * 0.02);
                    if (Math.hypot(px - 30, py - 30) < 2.4) return rgb32('#f3c450');
                    if (py === 14 || py === 15 || py === 44 || py === 45) return PAL.stone[1];
                    return darken(plankWall(px + 3, py), 0.86);
                }
                // fenêtre et jardinière
                const fx = x - (cx + 8), fy = y - 156;
                if (fx >= 0 && fx < 40 && fy >= 0 && fy < 28) return windowPix(fx, fy, 40, 28, lit);
                if (fx >= -3 && fx < 43 && fy >= 26 && fy < 40) {
                    if (fy < 33) {
                        const c = hash2(fx >> 1, fy >> 1);
                        return c > 0.72 ? rgb32('#ff6f7d') : c > 0.55 ? rgb32('#ffd84d') : shade(PAL.leaf, 1 + c * 5);
                    }
                    return shade(PAL.wood, fy === 33 || fy === 39 || fx < -2 || fx > 41 ? 0 : 3.6);
                }
                if (y > H - 10) return shade(PAL.wood, y === H - 9 ? 0 : 2.6 + (hash2(x >> 3, y) - 0.5) * 1.4);
                return darken(stoneWall(wx, wy, 17), shadowed);
            }
        }
        return 0;
    }, PAL.bark[0]);
}
// Poulailler : planches, toit de tuiles, porte ronde pleine de paille, rampe
function coopPix(snow) {
    const W = 100, H = 142, cx = 50;
    const top = x => 6 + Math.abs(x - cx) * 1.32, low = x => Math.min(96, 42 + Math.abs(x - cx) * 1.3);
    return pixelCanvas(W, H, (x, y) => {
        const dx = x - cx, ad = Math.abs(dx);
        if (ad < 47 && y >= top(x) && y < low(x)) {
            const l = low(x), t = top(x), d = l - y;
            if (snow && d > snowDepth(x, 7) - 2) return shade(PAL.snow, 4.6 - dx / 47 * 1.1 + (noise2(x / 8, y / 10) - 0.5) * 2.2 + dither(x, y) * 0.7);
            if (d < 7) return shade(PAL.wood, d < 1 || d > 6 ? 0 : 4 - dx * 0.02);
            const row = Math.floor((y - ad * 0.35) / 9), py = ((y - ad * 0.35) % 9 + 9) % 9, px = ((x + (row & 1) * 5) % 10 + 10) % 10;
            if (py < 1 || px === 0) return PAL.tile[1];
            return shade(PAL.tile, 3.6 + (hash2(row, Math.floor((x + (row & 1) * 5) / 10)) - 0.5) * 1.7 + (py < 4 ? 0.7 : -0.4) - dx / 47 * 0.9 - (y - t < 3 ? -0.8 : 0));
        }
        if (ad < 38 && y >= low(x) && y < H - 18) {
            const under = y - low(x) < 6 ? 0.55 : 1;
            if (ad > 33) return darken(shade(PAL.wood, 4 - (ad > 36 ? 4 : 0)), under);
            // petit œil-de-bœuf
            const r = Math.hypot(dx, y - 68);
            if (r < 7) return r > 5 ? PAL.wood[1] : rgb32('#2a1a14');
            // ouverture
            const door = Math.abs(dx) < 17 && y > 84 + (dx * dx) / 40;
            if (door) {
                if (Math.abs(dx) > 14.5 || y < 87.5 + (dx * dx) / 40) return shade(PAL.wood, 4.6);
                if (y > 108 + Math.sin(x * 0.9) * 2) return shade(PAL.straw, 1.8 + hash2(x, y >> 1) * 3);
                return rgb32('#24140f');
            }
            return darken(plankWall(x + 2, y), under);
        }
        // pieds et rampe
        if (y >= H - 18 && y < H - 2) {
            if (ad > 28 && ad < 36) return shade(PAL.wood, 2.4 - (ad > 34 || ad < 29.5 ? 2 : 0));
            if (Math.abs(dx) < 15) return (y & 3) === 0 ? PAL.wood[1] : shade(PAL.wood, Math.abs(dx) > 13 ? 1 : 3.8 + (hash2(x >> 2, y) - 0.5));
            if (y < H - 13 && ad < 38) return PAL.wood[0];
        }
        return 0;
    }, PAL.bark[0]);
}
// Moulin à eau : soubassement de pierre, étage en bois, toit de tuiles
function millPix() {
    const W = 170, H = 214, cx = 80;
    const top = x => 6 + Math.pow(Math.abs(x - cx) / 80, 1.15) * 84, low = x => 46 + Math.abs(x - cx) * 0.86;
    return pixelCanvas(W, H, (x, y) => {
        const dx = x - cx, ad = Math.abs(dx);
        if (ad < 78 && y >= top(x) && y < Math.min(112, low(x))) {
            const d = Math.min(112, low(x)) - y;
            if (d < 8) return shade(PAL.wood, d < 1 || d > 7 ? 0 : 4.4 - dx * 0.012);
            const row = Math.floor((y - ad * 0.3) / 10), py = ((y - ad * 0.3) % 10 + 10) % 10, px = ((x + (row & 1) * 6) % 12 + 12) % 12;
            if (py < 1 || px === 0) return PAL.rust[1];
            return shade(PAL.tile, 3.4 + (hash2(row + 9, Math.floor((x + (row & 1) * 6) / 12)) - 0.5) * 2 + (py < 4 ? 0.7 : -0.4) - dx / 78 * 1.1);
        }
        if (ad < 64 && y >= Math.min(112, low(x)) && y < H - 3) {
            const under = y - Math.min(112, low(x)) < 7 ? 0.58 : 1;
            if (y < 142) {
                if (ad > 57 || y > 135) return darken(shade(PAL.wood, y === 136 || y === 141 || ad > 62 ? 0 : 4), under);
                const wx = x - cx, wy = y - 84;
                if (Math.abs(wx) < 14 && wy >= 0 && wy < 28) return windowPix(wx + 14, wy, 28, 28, true);
                // colombages
                if (Math.abs(Math.abs(dx) - 34) < 3) return darken(PAL.wood[3], under);
                return darken(shade(ramp('#a8895c #c4a573 #dbc08e #ecd8ab'), 1.4 + noise2(x / 6, y / 6) * 2.4 + (hash2(x, y) - 0.5) * 0.6), under);
            }
            // porte voûtée
            const door = Math.abs(dx + 20) < 18 && y > 158 + ((dx + 20) ** 2) / 34;
            if (door) return Math.abs(dx + 20) > 15 || y < 162 + ((dx + 20) ** 2) / 34 ? shade(PAL.wood, 4.6) : darken(plankWall(x + 3, y), 0.8);
            const wx = x - (cx + 18), wy = y - 160;
            if (wx >= 0 && wx < 28 && wy >= 0 && wy < 26) return windowPix(wx, wy, 28, 26, true);
            return stoneWall(x, y, 53);
        }
        return 0;
    }, PAL.bark[0]);
}
// Roue du moulin : 12 pales, 6 images suffisent pour un tour qui boucle sans saut
function wheelFrames() {
    const S = 116, c = S / 2, R = 54;
    return Array.from({ length: 6 }, (_, f) => pixelCanvas(S, S, (x, y) => {
        const dx = x - c + 0.5, dy = y - c + 0.5, r = Math.hypot(dx, dy);
        if (r > R + 3) return 0;
        const a = Math.atan2(dy, dx) - f / 6 * (Math.PI / 6), k = ((a / (Math.PI / 6)) % 1 + 1) % 1, off = Math.abs(k - 0.5) * (Math.PI / 6) * r;
        if (r < 8) return shade(PAL.stone, r < 3 ? 5 : r > 6.5 ? 0 : 3);
        if (r > R - 14 && off < 3.2) return shade(PAL.wood, off > 2.2 || r > R + 1.6 ? 0 : 4.6 - dy / R);
        if (Math.abs(r - (R - 4)) < 2.6 || Math.abs(r - (R - 15)) < 2.2) return shade(PAL.wood, Math.abs(r - (R - 4)) > 1.8 && Math.abs(r - (R - 15)) > 1.4 ? 0 : 3.6 - dy / R * 0.8);
        if (r < R - 14 && off < 2) return shade(PAL.wood, off > 1.2 ? 1 : 3.6);
        return 0;
    }));
}
