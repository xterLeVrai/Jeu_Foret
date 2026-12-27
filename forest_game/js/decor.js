// Décor : le sol d'un niveau est peint une seule fois, par petites étapes, puis simplement recopié.

let scene = null;        // décor prêt à l'emploi du niveau courant
let scenePainter = null; // peinture en cours
let sceneProgress = 0;

function prepareScene() {
    if (scene && scene.level === level) { scenePainter = null; return; }
    if (scenePainter && scenePainter.level === level) return;
    scene = null;
    sceneProgress = 0;
    scenePainter = paintScene(level, world);
    scenePainter.level = level;
}
// Avance la peinture pendant un court instant ; renvoie vrai tant qu'il reste du travail
function advanceScene(budgetMs = 24) {
    if (!scenePainter) return false;
    const end = performance.now() + budgetMs;
    do {
        const step = scenePainter.next();
        if (step.done) {
            scene = step.value;
            scenePainter = null;
            return false;
        }
        sceneProgress = step.value;
    } while (performance.now() < end);
    return true;
}

// Interpole une grandeur lisse calculée tous les 4 pixels
function coarseField(fn) {
    const W = WORLD_WIDTH / 4 + 1, H = WORLD_HEIGHT / 4 + 1, f = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f[y * W + x] = fn(x * 4, y * 4);
    return (x, y) => {
        const cx = x >> 2, cy = y >> 2, u = (x & 3) / 4, v = (y & 3) / 4, i = cy * W + cx;
        return (f[i] * (1 - u) + f[i + 1] * u) * (1 - v) + (f[i + W] * (1 - u) + f[i + W + 1] * u) * v;
    };
}

const GROUND = { herbe: 0, chemin: 1, eau: 2, rive: 3, berge: 4, cour: 5 };

function* paintScene(lvl, w) {
    const W = WORLD_WIDTH, H = WORLD_HEIGHT, rnd = rngOf(lvl.graine + 500);
    const waterAt = coarseField(lvl.eau);
    yield 0.03;
    const pathAt = coarseField((x, y) => pathDistance(lvl, x, y));
    yield 0.08;
    const forestAt = coarseField(lvl.foret);

    // Images des objets, partagées entre tous les objets d'un même genre
    const images = new Map();
    for (const o of w.objects) {
        const key = o.kind + (o.length ? o.length : '');
        if (images.has(key)) continue;
        if (o.kind === 'cloture') images.set(key, [fencePix(o.length, lvl.neige)]);
        else if (o.kind === 'clotureV') images.set(key, [fenceSidePix(o.length, lvl.neige)]);
        else images.set(key, Array.from({ length: KINDS[o.kind].n }, (_, i) => KINDS[o.kind].make(lvl.graine * 13 + i * 7 + 1, lvl, i)));
        yield 0.08 + 0.1 * (images.size / 14);
    }

    const base = makeCanvas(W, H), g = base.getContext('2d'), im = g.createImageData(W, H), b = new Uint32Array(im.data.buffer);
    const light = new Float32Array(W * H), mat = new Uint8Array(W * H);
    const yard = lvl.refuge;
    const warm = lvl.dore, snow = lvl.neige, ice = lvl.glace;
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const i = y * W + x, rough = (noise2(x / 9, y / 9) - 0.5) * 13 + (hash2(x >> 1, y >> 1) - 0.5) * 4;
            const wd = waterAt(x, y), pd = pathAt(x, y) + rough, bd = dither(x, y);
            if (wd > 0) {
                mat[i] = GROUND.eau;
                const up = y > 9 ? waterAt(x, y - 9) : 9;
                if ((up <= 0 && !ice) || up <= -2) {
                    b[i] = shade(lvl.berge, up < -5 ? 2.7 + bd + hash2(x >> 1, y >> 2) : 1.2 + bd + hash2(x >> 2, y));
                    mat[i] = GROUND.berge;
                    continue;
                }
                let v = (ice ? 3.7 : 3.3) - Math.min(wd / (warm ? 30 : 16), 2.2) * (ice ? 0.75 : 0.9) + (noise2(x / 60, y / 9) - 0.5) * 2.1 + bd * 0.9;
                if (warm) v += clampTo((noise2(x / 170 + 2, y / 46) - 0.44) * 7, 0, 3.1) - 0.7;
                if (y > 16 && waterAt(x, y - 14) <= 0) v -= 1.2;
                if (wd < 2.4) v += 1.8;
                if (ice) {
                    const crack = Math.abs(noise2(x / 34 + 5, y / 19) - 0.5);
                    if (crack < 0.012) v = 5.4;
                    else if (((x * 2 + y * 5 + (noise2(x / 50, y / 50) * 90 | 0)) % 97) < 1 && hash2(x >> 4, y >> 3) > 0.55) v += 1.4;
                    if (noise2(x / 40 + 40, y / 22) > 0.67) v = 4.6 + bd;
                }
                b[i] = shade(lvl.eauTeintes, v);
                continue;
            }
            if (wd > -5 + rough * 0.18 && !snow) {
                mat[i] = GROUND.rive;
                b[i] = shade(lvl.berge, 2.6 + wd * 0.25 + bd + hash2(x >> 1, y >> 1) * 0.9);
                continue;
            }
            // Cour paillée du refuge
            const yd = Math.max(Math.abs(x - yard.x) - 70, Math.abs(y - yard.y - 30) - 42) + rough * 0.35;
            if (yd < 0) {
                mat[i] = GROUND.cour;
                const straw = hash2((x + (y & 1)) >> 2, y);
                b[i] = straw > 0.45 ? shade(PAL.straw, 1.5 + straw * 2.4 + bd - (yd > -4 ? 1.4 : 0)) : shade(lvl.terre, 2 + straw * 2 + bd);
                if (snow && noise2(x / 12, y / 9) > 0.62) b[i] = shade(PAL.snow, 3.6 + bd + straw);
                continue;
            }
            if (pd < 0) {
                mat[i] = GROUND.chemin;
                let v = 2.6 + (noise2(x / 22, y / 13) - 0.5) * 1.9 + bd * 0.8 + (hash2(x >> 1, y >> 1) - 0.5) * 0.7;
                if (pd > -3.5) v -= 1.5;
                if (hash2((x + 3) >> 2, (y + 1) >> 1) > 0.972) v += 1.5;
                b[i] = shade(lvl.terre, v);
                continue;
            }
            const l = clampTo((fbm2(x / 150, y / 120) - 0.5) * 2.1 + (noise2(x / 30, y / 24) - 0.5) * 0.8 + lvl.clarte - forestAt(x, y) * (snow ? 0.24 : 0.34), 0.05, 1);
            light[i] = l;
            b[i] = shade(lvl.sol, l * (snow ? 2.5 : 4.3) + (snow ? 3 : 0) + bd * (snow ? 0.85 : 0.6));
        }
        if (y % 24 === 23) yield 0.18 + 0.5 * (y / H);
    }

    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) b[y * W + x] = c; };
    const stamp = (x, y, rows, colors) => rows.forEach((row, j) => [...row].forEach((c, k) => { if (c !== ' ' && colors[c]) put(x + k, y + j, colors[c]); }));

    // Brins d'herbe, dessinés de haut en bas : ils donnent la matière de la prairie
    if (!snow) {
        for (let y = 2; y < H; y += 3) {
            for (let x0 = 0; x0 < W; x0 += 3) {
                const x = x0 + (rnd() * 3 | 0), i = y * W + x;
                if (x >= W || mat[i] !== GROUND.herbe || rnd() < 0.14) continue;
                const l = light[i] * 4.5 + (rnd() - 0.45) * 1.9, h = 3 + rnd() * 4 | 0, tip = l + 0.8, lean = rnd() < 0.25 ? (rnd() < 0.5 ? -1 : 1) : 0;
                for (let q = 0; q < h; q++) put(x + (q > h - 3 ? lean : 0), y - q, shade(lvl.sol, q >= h - 2 ? tip : l - (q === 0 ? 1 : 0)));
            }
            if (y % 72 === 2) yield 0.68 + 0.12 * (y / H);
        }
    } else {
        for (let i = 0; i < 2600; i++) {
            const x = rnd() * W | 0, y = rnd() * H | 0;
            if (mat[y * W + x]) continue;
            if (rnd() < 0.55) { put(x, y, lvl.sol[6]); put(x + 1, y, lvl.sol[6]); }
            else if (rnd() < 0.22) for (let k = 0; k < 4; k++) for (let q = 0; q < 4 + rnd() * 4; q++) put(x + k * 2 + (q > 3 ? k - 1 : 0), y - q, rgb32(k & 1 ? '#6f7f9f' : '#8a93a8'));
        }
    }
    // Fleurs par massifs, champignons, touffes
    const mushroom = { o: rgb32('#3b1420'), r: rgb32('#d8392f'), w: rgb32('#fff3e4'), s: rgb32('#e8d3b0') };
    const flowerColors = lvl.fleurs.map(rgb32);
    for (let i = 0; i < (snow ? 0 : 1700); i++) {
        const x = rnd() * W | 0, y = rnd() * (H - 12) | 0, i0 = y * W + x;
        if (mat[i0] || waterAt(x, y) > -16 || pathAt(x, y) < 9) continue;
        if (noise2(x / 70 + 50, y / 70) > 0.52) {
            const c = flowerColors[(noise2(x / 90, y / 90 + 70) * flowerColors.length * 1.4 | 0) % flowerColors.length], n = 1 + rnd() * 3 | 0;
            for (let q = 0; q < n; q++) stamp(x + (rnd() * 16 | 0), y + (rnd() * 10 | 0), [' a ', 'aba', ' a ', ' g '], { a: c, b: rgb32('#ffc83a'), g: lvl.sol[0] });
        } else if (rnd() < 0.15 * lvl.champignons) {
            stamp(x, y, ['  oooo  ', ' orrwro ', 'orwrrrro', 'orrrrwro', ' oossoo ', '   ss   ', '   ss   '], mushroom);
        } else if (rnd() < 0.4) {
            for (let k = 0; k < 7; k++) {
                const h = 5 + rnd() * 6 | 0;
                for (let q = 0; q < h; q++) put(x + k * 2 + (q > h / 2 ? (k < 3 ? -1 : k > 3 ? 1 : 0) : 0), y - q, shade(lvl.sol, 1.4 + q / h * 3.6 + light[i0] * 1.6));
            }
        }
    }
    yield 0.84;
    const deckHit = (x, y, p) => lvl.ponts.some(d => x > d[0] - p && x < d[0] + d[2] + p && y > d[1] - p && y < d[1] + d[3] + p);
    if (lvl.vegetation.nenuphars) for (let i = 0; i < 700; i++) {
        const x = rnd() * W | 0, y = rnd() * H | 0, w0 = waterAt(x, y);
        if (w0 < 12 || w0 > 62 || deckHit(x, y, 16) || noise2(x / 60 + 20, y / 60) < 0.52) continue;
        const r = 5 + rnd() * 5;
        for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) {
            const e = u * u + v * v * 2.4;
            if (e > r * r || (u > 0 && Math.abs(v) < u * 0.35)) continue;
            put(x + u | 0, (y + v) | 0, shade(warm ? PAL.marsh : PAL.leaf, e > r * r * 0.7 ? 1 : 2.8 - v / r + hash2(x + u | 0, y + v | 0)));
        }
        if (rnd() < 0.35) stamp(x - 3, y - 4, ['  a  ', ' aba ', 'abcba', ' aba '], { a: rgb32('#ff9db5'), b: rgb32('#ffd9e2'), c: rgb32('#ffd84d') });
    }
    // Ombres portées : une seule par objet, déjà dans le sol
    const long = warm ? 1.9 : 1;
    for (const o of w.objects) {
        if (o.kind === 'roseaux' || o.kind === 'clotureV') continue;
        const flat = o.kind === 'cloture', sw = o.w * (o.building ? 0.52 : flat ? 0.5 : o.kind === 'lanterne' ? 0.7 : 0.44), sh = clampTo(o.h * 0.13, 5, 17), ox = flat ? 0 : sw * 0.26 * long;
        for (let v = -sh; v <= sh; v++) for (let u = -sw; u <= sw * long; u++) {
            const X = o.x + o.dx + u + ox * 0.3 | 0, Y = o.y - 3 + v | 0;
            if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
            const e = (u < 0 ? u / sw : u / (sw * long)) ** 2 + (v / sh) ** 2 + dither(X, Y) * 0.4;
            if (e < 0.9 && mat[Y * W + X] !== GROUND.eau) b[Y * W + X] = darken(b[Y * W + X], snow ? 0.78 : 0.66);
        }
    }
    yield 0.9;
    // Lisière du monde
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const d = Math.min(x, y, W - x, H - y);
        if (d < 34 && d + dither(x, y) * 18 + (hash2(x >> 2, y >> 2) - 0.5) * 12 < 17) b[y * W + x] = darken(b[y * W + x], 0.55);
    }
    g.putImageData(im, 0, 0);
    yield 0.94;
    if (lvl.potager) {
        const [x, y, cols, rows] = lvl.potager, plot = gardenPix(cols, rows, snow);
        g.drawImage(plot, x - (plot.width >> 1), y - (plot.height >> 1));
    }
    for (const [x, y, dw, dh, vertical] of lvl.ponts) {
        g.fillStyle = 'rgba(5, 15, 30, 0.42)';
        g.fillRect(x + 7, y + 9, dw, dh);
        g.drawImage(deckPix(dw, dh, vertical, snow), x, y);
    }
    // Reflets animés et masque de la glace
    const glints = [];
    for (let i = 0; i < 12000 && glints.length < 640; i++) {
        const x = rnd() * W | 0, y = rnd() * H | 0;
        if (mat[y * W + x] === GROUND.eau && waterAt(x, y) > 8 && !deckHit(x, y, 10)) glints.push([x, y, 4 + rnd() * 12 | 0, rnd() * 6.28, rnd()]);
    }
    let iceMask = null;
    if (ice) {
        iceMask = makeCanvas(W / 2, H / 2);
        const k = iceMask.getContext('2d'), m = k.createImageData(W / 2, H / 2);
        for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) if (mat[y * 2 * W + x * 2] === GROUND.eau) m.data[(y * W / 2 + x) * 4 + 3] = 255;
        k.putImageData(m, 0, 0);
        for (const [x, y, dw, dh] of lvl.ponts) k.clearRect(x / 2 - 3, y / 2 - 3, dw / 2 + 6, dh / 2 + 6);
    }
    // Miniature de la carte
    const mini = makeCanvas(160, 120), mk = mini.getContext('2d');
    mk.imageSmoothingEnabled = true;
    mk.imageSmoothingQuality = 'high';
    mk.drawImage(base, 0, 0, 160, 120);
    yield 0.97;
    // Brume et ombres de nuages, à partir d'un bruit qui se répète sans couture
    const fog = pixelCanvas(256, 256, (x, y) => {
        const f = (a, c) => fbm2(a / 38, c / 20), u = x / 256, v = y / 256;
        const n = (f(x, y) * (1 - u) + f(x - 256, y) * u) * (1 - v) + (f(x, y - 256) * (1 - u) + f(x - 256, y - 256) * u) * v;
        return (((clampTo((n - 0.47) * 3.4, 0, 1) * 255 | 0) << 24) | 0xffffff) >>> 0;
    });
    const veil = makeCanvas(256, 256), vk = veil.getContext('2d');
    vk.drawImage(fog, 0, 0);
    vk.globalCompositeOperation = 'source-in';
    vk.fillStyle = lvl.lumiere === 'matin' ? '#02140f' : '#fff3dc';
    vk.fillRect(0, 0, 256, 256);
    // Nappe de brume : une bande du voile, fondue en haut et en bas
    const mist = makeCanvas(256, 120), mm = mist.getContext('2d'), fade = mm.createLinearGradient(0, 0, 0, 120);
    mm.drawImage(veil, 0, -60);
    [[0, 0], [0.35, 1], [0.65, 1], [1, 0]].forEach(([p, a]) => fade.addColorStop(p, `rgba(0,0,0,${a})`));
    mm.globalCompositeOperation = 'destination-in';
    mm.fillStyle = fade;
    mm.fillRect(0, 0, 256, 120);
    return { level: lvl, base, images, glints, iceMask, mini, veil, mist, wheel: lvl.regle === 'canetons' ? wheelFrames() : null };
}

function drawTerrain() {
    const cx = Math.round(camera.x), cy = Math.round(camera.y);
    ctx.drawImage(scene.base, cx, cy, SCREEN_WIDTH, SCREEN_HEIGHT, cx, cy, SCREEN_WIDTH, SCREEN_HEIGHT);
    if (level.glace) return;
    // Reflets en tirets, à cadence volontairement basse pour rester pixel-art
    const t = ambientTime(), tq = Math.floor(t * 6) / 6, warm = level.dore;
    for (const [x, y, w, p, k] of scene.glints) {
        if (x < cx - 20 || x > cx + SCREEN_WIDTH || y < cy || y > cy + SCREEN_HEIGHT) continue;
        const s = Math.sin(tq * (settings.calme ? 0.4 : 1) * (1 + k) + p);
        if (s < 0.1) continue;
        const X = x + ((tq * 7 * (k + 0.3)) % 14) | 0, l = w * s | 0;
        ctx.fillStyle = warm ? (k > 0.5 ? 'rgba(255,232,170,.85)' : 'rgba(255,190,120,.6)') : (k > 0.6 ? 'rgba(232,251,255,.85)' : 'rgba(150,220,242,.7)');
        ctx.fillRect(X - (l >> 1), y, l, 1);
        if (k > 0.7) ctx.fillRect(X - (l >> 2), y + 2, l >> 1, 1);
    }
}

// Un arbre devient translucide quand Manon, un animal ou un caneton passe derrière lui
function hidesSomeone(o, bodies) {
    if (o.h < 90) return false;
    for (const a of bodies) {
        const x = a.x + a.width / 2, y = a.y + a.height;
        if (Math.abs(x - o.x - o.dx) < o.w * 0.4 && y < o.y - 2 && y > o.y - o.h * 0.92) return true;
    }
    return false;
}

function objectImage(o) {
    const variant = o.lantern !== undefined ? (lanterns[o.lantern] && lanterns[o.lantern].lit ? 1 : 0) : o.variant;
    return scene.images.get(o.kind + (o.length ? o.length : ''))[variant];
}

function drawObject(o, t, bodies) {
    const def = KINDS[o.kind];
    const img = objectImage(o);
    const x = Math.round(o.x - o.w / 2), y = Math.round(o.y - o.h + 3);
    const goal = hidesSomeone(o, bodies) ? (o.building ? 0.62 : 0.42) : 1;
    o.fade = o.fade === undefined ? goal : o.fade + (goal - o.fade) * 0.18;
    ctx.globalAlpha = o.fade;
    if (def.sway && !settings.calme) {
        const s = Math.round(Math.sin(t * 1.1 + o.x * 0.02 + o.y * 0.013) * 1.4), cut = o.h * def.sway | 0;
        ctx.drawImage(img, 0, 0, o.w, cut, x + s, y, o.w, cut);
        ctx.drawImage(img, 0, cut, o.w, o.h - cut, x, y + cut, o.w, o.h - cut);
    } else ctx.drawImage(img, x, y);
    ctx.globalAlpha = 1;
    if (o.kind === 'moulin' && scene.wheel) drawWheel(o, t);
}

function drawWheel(o, t) {
    const speed = settings.calme ? 3 : 7, cx = Math.round(o.x + 84), cy = Math.round(o.y - 34);
    ctx.fillStyle = PAL_AXLE;
    ctx.fillRect(o.x + 50, cy - 4, 36, 8);
    ctx.drawImage(scene.wheel[Math.floor(t * speed) % 6], cx - 58, cy - 58);
    // Écume au pied de la roue
    const f = Math.floor(t * 8);
    for (let i = 0; i < 14; i++) {
        const k = hash2(i * 7 + (f >> 1), i), q = hash2(i, f >> 1);
        ctx.fillStyle = k > 0.5 ? 'rgba(255,255,255,.9)' : 'rgba(210,240,240,.7)';
        ctx.fillRect(cx - 34 + (hash2(i, 9) * 68 | 0), cy + 44 + (q * 18 | 0), 2 + (k * 5 | 0), 2);
    }
}
const PAL_AXLE = '#4a2818';
