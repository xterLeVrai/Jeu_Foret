// Monde : pose des objets, collisions, chemins A* (tout vient des données du niveau)

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh, padding = 0) {
    return ax < bx + bw + padding &&
           ax + aw + padding > bx &&
           ay < by + bh + padding &&
           ay + ah + padding > by;
}

function segmentDistance(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clampTo(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t);
}
// Distance au bord du chemin le plus proche (négative : sur le chemin)
function pathDistance(lvl, x, y) {
    let best = 999;
    for (const [half, points] of lvl.chemins) {
        for (let i = 0; i < points.length - 1; i++) {
            const d = segmentDistance(x, y, points[i], points[i + 1]) - half;
            if (d < best) best = d;
        }
    }
    return best;
}

// Genres d'objets : taille du dessin, emprise au sol [largeur, hauteur], dessin (navigateur seulement)
const RED_BERRY = rgb32('#e2473c');
const KINDS = {
    sapin: { w: 88, h: 128, n: 5, solid: [26, 16], sway: 0.6, make: s => pinePix(s, PAL.pine) },
    sapinNeige: { w: 88, h: 128, n: 5, solid: [26, 16], sway: 0.6, make: s => pinePix(s, PAL.pineSnow, PAL.snow) },
    feuillu: { w: 92, h: 108, n: 3, solid: [24, 16], sway: 0.6, make: s => crownPix(s, PAL.leaf, 92, 108, 26) },
    feuilluNeige: { w: 88, h: 104, n: 2, solid: [24, 16], sway: 0.6, make: s => crownPix(s, PAL.roundSnow, 88, 104, 28, { snow: PAL.snow }) },
    dore: { w: 96, h: 112, n: 3, solid: [24, 16], sway: 0.6, make: s => crownPix(s, PAL.gold, 96, 112, 28) },
    roux: { w: 86, h: 102, n: 3, solid: [24, 16], sway: 0.6, make: s => crownPix(s, PAL.rust, 86, 102, 26) },
    saule: { w: 132, h: 136, n: 3, solid: [26, 16], sway: 0.74, make: s => willowPix(s) },
    buisson: { w: 54, h: 42, n: 3, solid: [38, 18], make: s => crownPix(s, PAL.leaf, 54, 42, 0, { berry: RED_BERRY }) },
    buissonDore: { w: 56, h: 42, n: 3, solid: [38, 18], make: s => crownPix(s, PAL.marsh, 56, 42, 0) },
    buissonNeige: { w: 54, h: 42, n: 3, solid: [38, 18], make: s => crownPix(s, PAL.bushSnow, 54, 42, 0, { snow: PAL.snow, berry: RED_BERRY }) },
    rocher: { w: 52, h: 40, n: 3, solid: [42, 20], make: s => rockPix(s, 52, 40, PAL.leaf) },
    rocherNeige: { w: 52, h: 40, n: 3, solid: [42, 20], make: s => rockPix(s, 52, 40, PAL.snow) },
    roseaux: { w: 40, h: 52, n: 4, sway: 0.7, make: (s, lvl) => reedsPix(s, lvl.neige ? ramp('#6a5a4a #8a7458 #a88f6a #c9b388') : PAL.willow, lvl.neige) },
    foin: { w: 36, h: 30, n: 1, solid: [36, 18], make: () => hayPix() },
    tonneau: { w: 22, h: 30, n: 1, solid: [22, 14], make: () => barrelPix() },
    lanterne: { w: 26, h: 60, n: 2, solid: [12, 8], make: (s, lvl, i) => lanternPix(i === 1) },
    enseigne: { w: 44, h: 60, n: 1, solid: [34, 8], make: (s, lvl) => signPix(lvl.refuge.enseigne, lvl.neige) },
    poulailler: { w: 100, h: 142, n: 1, solid: [74, 40], make: (s, lvl) => coopPix(lvl.neige) },
    chaumiere: { w: 180, h: 214, n: 1, solid: [138, 84], dx: -4, make: () => cottagePix(false, false) },
    chaumiereNeige: { w: 180, h: 214, n: 1, solid: [138, 84], dx: -4, make: () => cottagePix(true, true) },
    moulin: { w: 170, h: 214, n: 1, solid: [130, 84], dx: -5, make: () => millPix() }
};
const isTree = kind => !!KINDS[kind].sway && kind !== 'roseaux';

const GRID = 4; // finesse des collisions, en pixels
const GRID_W = WORLD_WIDTH / GRID;
const GRID_H = WORLD_HEIGHT / GRID;
const NAV_CELL = 20;
const NAV_COLS = WORLD_WIDTH / NAV_CELL;
const NAV_ROWS = WORLD_HEIGHT / NAV_CELL;
const NAV_BODY = 48; // les chemins calculés conviennent à Manon, aux animaux et aux renards
const WORLD_BORDER = 14;

let level = LEVELS[0];
let world = null;
const worldCache = new Map();

function placeObjects(lvl) {
    const rnd = rngOf(lvl.graine);
    const objects = [];
    const add = (kind, x, y, extra) => {
        const def = KINDS[kind];
        const w = kind === 'cloture' ? extra.length * 28 + 8 : def.w, h = kind === 'clotureV' ? extra.length * 24 + 34 : def.h;
        objects.push({ kind, x, y, w, h, dx: def.dx || 0, variant: Math.floor(rnd() * def.n), phase: rnd() * 6.28, ...extra });
    };
    lvl.batiments.forEach(([kind, x, y]) => add(kind, x, y, { building: true }));
    const r = lvl.refuge;
    add('poulailler', r.x, r.y, { building: true });
    add('enseigne', r.x - 98, r.y + 66);
    add('clotureV', r.x - 74, r.y + 70, { length: 2 });
    add('clotureV', r.x + 74, r.y + 70, { length: 2 });
    for (const [kind, x, y, length] of lvl.objets) add(kind, x, y, { length });
    (lvl.lanternes || []).forEach(([x, y], i) => add('lanterne', x, y, { lantern: i, variant: 0 }));
    const fixed = objects.length;

    const decks = lvl.ponts;
    const nearDeck = (x, y, p) => decks.some(d => x > d[0] - p && x < d[0] + d[2] + p && y > d[1] - p && y < d[1] + d[3] + p);
    const buildings = objects.filter(o => o.building);
    const spots = lvl.cachettes || [];
    let trees = 0;
    for (let i = 0; i < 7000 && trees < lvl.maxArbres; i++) {
        const x = 12 + rnd() * (WORLD_WIDTH - 24), y = 40 + rnd() * (WORLD_HEIGHT - 44);
        const rim = Math.min(x, y - 30, WORLD_WIDTH - x, WORLD_HEIGHT - y) < 44;
        const f = Math.max(lvl.foret(x, y), rim ? 0.85 : 0);
        if (rnd() > f) continue;
        // Lisibilité : un arbre ne pousse ni dans l'eau (gelée ou non), ni devant un chemin ou un pont
        if (lvl.eau(x, y) > -20 || lvl.eau(x, y - 14) > -12 || pathDistance(lvl, x, y) < 24 || pathDistance(lvl, x, y - 35) < 16 || pathDistance(lvl, x, y - 75) < 10) continue;
        if (decks.some(d => Math.abs(x - d[0] - d[2] / 2) < d[2] / 2 + 42 && y > d[1] - 10 && y < d[1] + d[3] + 120) || nearDeck(x, y, 34)) continue;
        // La glace reste dégagée : aucune cime ne la recouvre depuis la rive sud
        if (lvl.glace && [30, 60, 90, 115].some(d => lvl.eau(x, y - d) > -4)) continue;
        if (lvl.degage.some(([zx, zy, zw, zh]) => x > zx && x < zx + zw && y > zy && y < zy + zh)) continue;
        if (buildings.some(b => Math.abs(x - b.x) < 125 && y > b.y - 170 && y < b.y + 90)) continue;
        if (spots.some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 60)) continue;
        const gap = rim ? 58 : lvl.ecart + (1 - f) * 40;
        if (objects.some(o => Math.hypot(o.x - x, (o.y - y) * 1.25) < gap)) continue;
        let pick = rnd(), kind = lvl.arbres[0][0];
        for (const [name, share] of lvl.arbres) if ((pick -= share) < 0) { kind = name; break; }
        add(kind, x, y);
        trees++;
    }
    // Roseaux au bord de l'eau et rochers isolés
    for (let i = 0, reeds = 0; i < 1600 && reeds < (lvl.glace ? 14 : 70); i++) {
        const x = 20 + rnd() * (WORLD_WIDTH - 40), y = 40 + rnd() * (WORLD_HEIGHT - 60), w = lvl.eau(x, y);
        if (w < -8 || w > 6 || nearDeck(x, y, 20) || pathDistance(lvl, x, y) < 8) continue;
        if (buildings.some(b => Math.abs(x - b.x) < 120 && Math.abs(y - b.y) < 60)) continue;
        if (objects.some((o, k) => (k < fixed || o.kind === 'roseaux') && Math.hypot(o.x - x, o.y - y) < 22)) continue;
        add('roseaux', x, y + 6);
        reeds++;
    }
    for (let i = 0, rocks = 0; i < 500 && rocks < 12; i++) {
        const x = 40 + rnd() * (WORLD_WIDTH - 80), y = 60 + rnd() * (WORLD_HEIGHT - 90);
        if (lvl.eau(x, y) > -26 || pathDistance(lvl, x, y) < 20 || nearDeck(x, y, 30)) continue;
        if (lvl.degage.some(([zx, zy, zw, zh]) => x > zx && x < zx + zw && y > zy && y < zy + zh)) continue;
        if (objects.some(o => Math.hypot(o.x - x, o.y - y) < (o.building ? 130 : 84)) || spots.some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 60)) continue;
        add(lvl.neige ? 'rocherNeige' : 'rocher', x, y);
        rocks++;
    }
    return objects.sort((a, b) => a.y - b.y);
}

// Table de sommes : savoir si un rectangle touche un obstacle ne coûte que quatre lectures
function prefixSum(cells) {
    const sums = new Int32Array((GRID_W + 1) * (GRID_H + 1));
    for (let y = 0; y < GRID_H; y++) {
        let row = 0;
        for (let x = 0; x < GRID_W; x++) {
            row += cells[y * GRID_W + x];
            sums[(y + 1) * (GRID_W + 1) + x + 1] = sums[y * (GRID_W + 1) + x + 1] + row;
        }
    }
    return sums;
}
function touches(sums, x, y, w, h) {
    const x0 = clampTo(Math.floor(x / GRID), 0, GRID_W), x1 = clampTo(Math.ceil((x + w) / GRID), 0, GRID_W);
    const y0 = clampTo(Math.floor(y / GRID), 0, GRID_H), y1 = clampTo(Math.ceil((y + h) / GRID), 0, GRID_H);
    if (x1 <= x0 || y1 <= y0) return false;
    const W = GRID_W + 1;
    return sums[y1 * W + x1] - sums[y0 * W + x1] - sums[y1 * W + x0] + sums[y0 * W + x0] > 0;
}

function buildWorld(lvl) {
    if (worldCache.has(lvl.id)) return worldCache.get(lvl.id);
    const water = new Uint8Array(GRID_W * GRID_H);
    const solid = new Uint8Array(GRID_W * GRID_H);
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
        if (lvl.eau(x * GRID + 2, y * GRID + 2) > 2) water[y * GRID_W + x] = 1;
    }
    const fill = (cells, x, y, w, h, value) => {
        for (let cy = Math.max(0, Math.round(y / GRID)); cy < Math.min(GRID_H, Math.round((y + h) / GRID)); cy++) {
            for (let cx = Math.max(0, Math.round(x / GRID)); cx < Math.min(GRID_W, Math.round((x + w) / GRID)); cx++) cells[cy * GRID_W + cx] = value;
        }
    };
    for (const [x, y, w, h, vertical] of lvl.ponts) {
        // On peut entrer par les deux bouts ; les longs côtés gardent un rebord
        if (vertical) fill(water, x + 4, y - 14, w - 8, h + 28, 0);
        else fill(water, x - 14, y + 4, w + 28, h - 8, 0);
    }
    const objects = placeObjects(lvl);
    for (const o of objects) {
        const size = objectSolid(o);
        if (size) fill(solid, o.x + o.dx - size[0] / 2, o.y - size[1], size[0], size[1], 1);
    }
    const w = {
        level: lvl, objects,
        water: prefixSum(lvl.glace ? new Uint8Array(GRID_W * GRID_H) : water),
        solid: prefixSum(solid),
        ice: lvl.glace ? water : null,
        nav: new Uint8Array(NAV_COLS * NAV_ROWS), reachable: [], exits: []
    };
    const previous = world;
    world = w;
    for (let row = 0; row < NAV_ROWS; row++) for (let col = 0; col < NAV_COLS; col++) {
        const x = col * NAV_CELL + NAV_CELL / 2 - NAV_BODY / 2, y = row * NAV_CELL + NAV_CELL / 2 - NAV_BODY / 2;
        w.nav[row * NAV_COLS + col] = collidesWithEnvironment(x, y, NAV_BODY, NAV_BODY) ? 0 : 1;
    }
    // Zone reliée au départ : tout ce qui apparaît (animaux, renards) y est placé, rien n'est jamais inaccessible
    const start = findNearestWalkableCell(Math.floor(lvl.depart[0] / NAV_CELL), Math.floor(lvl.depart[1] / NAV_CELL));
    const seen = new Uint8Array(NAV_COLS * NAV_ROWS), queue = [start.row * NAV_COLS + start.col];
    seen[queue[0]] = 1;
    for (let i = 0; i < queue.length; i++) {
        const c = queue[i] % NAV_COLS, r = Math.floor(queue[i] / NAV_COLS);
        w.reachable.push({ x: c * NAV_CELL + NAV_CELL / 2, y: r * NAV_CELL + NAV_CELL / 2 });
        if (c <= 2 || r <= 2 || c >= NAV_COLS - 3 || r >= NAV_ROWS - 3) w.exits.push(w.reachable[i]);
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const n = (r + dr) * NAV_COLS + c + dc;
            if (isNavCellWalkable(c + dc, r + dr) && !seen[n]) { seen[n] = 1; queue.push(n); }
        }
    }
    // Hors de la zone reliée, la grille est fermée : aucun chemin ne peut y mener
    for (let i = 0; i < seen.length; i++) if (!seen[i]) w.nav[i] = 0;
    world = previous;
    worldCache.set(lvl.id, w);
    return w;
}
function objectSolid(o) {
    if (o.kind === 'cloture') return [o.w, 10];
    if (o.kind === 'clotureV') return [8, o.h - 26];
    return KINDS[o.kind].solid;
}
KINDS.cloture = { w: 0, h: 34, n: 1, make: null };
KINDS.clotureV = { w: 9, h: 82, n: 1, make: null };

function useLevel(id) {
    level = LEVELS.find(l => l.id === id) || LEVELS[0];
    world = buildWorld(level);
    const r = level.refuge;
    // Zone de dépôt : la cour paillée devant la porte
    coop.x = r.x - 72;
    coop.y = r.y - 12;
    coop.width = 144;
    coop.height = 84;
    targetScore = level.but;
}

// Collision d'un personnage avec l'eau, le décor et les bords ; seuls les pieds comptent
function collidesWithEnvironment(x, y, w, h, ignoreWater = false, ignoreBorder = false) {
    if (!ignoreBorder && (x < WORLD_BORDER || y < WORLD_BORDER || x + w > WORLD_WIDTH - WORLD_BORDER || y + h > WORLD_HEIGHT - WORLD_BORDER)) return true;
    if (touches(world.solid, x + 6, y + h * 0.5, w - 12, h * 0.45)) return true;
    return !ignoreWater && touches(world.water, x + 8, y + h - 14, w - 16, 12);
}
function isOnIce(entity) {
    if (!world.ice) return false;
    const c = clampTo(Math.floor((entity.x + entity.width / 2) / GRID), 0, GRID_W - 1);
    const r = clampTo(Math.floor((entity.y + entity.height - 6) / GRID), 0, GRID_H - 1);
    return world.ice[r * GRID_W + c] === 1;
}

// Un endroit accessible au hasard, avec une condition facultative
function randomReachable(accept = () => true, tries = 160) {
    let p = world.reachable[0];
    for (let i = 0; i < tries; i++) {
        p = world.reachable[Math.floor(Math.random() * world.reachable.length)];
        if (accept(p.x, p.y)) return p;
    }
    return p;
}

// --- Chemins A* ---
function isNavCellWalkable(col, row) {
    if (col < 0 || col >= NAV_COLS || row < 0 || row >= NAV_ROWS) return false;
    return world.nav[row * NAV_COLS + col] === 1;
}

function findNearestWalkableCell(col, row, maxRadius = 14) {
    const sc = clampTo(col, 0, NAV_COLS - 1), sr = clampTo(row, 0, NAV_ROWS - 1);
    if (isNavCellWalkable(sc, sr)) return { col: sc, row: sr };
    for (let r = 1; r <= maxRadius; r++) {
        let best = null, bestDist = Infinity;
        for (let dr = -r; dr <= r; dr++) for (let dc = -r; dc <= r; dc++) {
            if (Math.abs(dr) !== r && Math.abs(dc) !== r) continue;
            if (!isNavCellWalkable(sc + dc, sr + dr)) continue;
            const d = dc * dc + dr * dr;
            if (d < bestDist) { bestDist = d; best = { col: sc + dc, row: sr + dr }; }
        }
        if (best) return best;
    }
    return null;
}

const NAV_DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]];
const navScore = new Float32Array(NAV_COLS * NAV_ROWS);
const navFrom = new Int32Array(NAV_COLS * NAV_ROWS);
function findNavPath(startX, startY, goalX, goalY) {
    const start = findNearestWalkableCell(Math.floor(startX / NAV_CELL), Math.floor(startY / NAV_CELL));
    const goal = findNearestWalkableCell(Math.floor(goalX / NAV_CELL), Math.floor(goalY / NAV_CELL));
    if (!start || !goal) return [];
    const startIdx = start.row * NAV_COLS + start.col, goalIdx = goal.row * NAV_COLS + goal.col;
    if (startIdx === goalIdx) return [{ x: goalX, y: goalY }];
    navScore.fill(Infinity);
    navFrom.fill(-1);
    navScore[startIdx] = 0;
    // Tas binaire : [priorité, case]
    const heap = [[0, startIdx]];
    const push = item => {
        let i = heap.push(item) - 1;
        while (i > 0) {
            const p = (i - 1) >> 1;
            if (heap[p][0] <= item[0]) break;
            heap[i] = heap[p];
            i = p;
        }
        heap[i] = item;
    };
    const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
            let i = 0;
            for (;;) {
                let c = 2 * i + 1;
                if (c >= heap.length) break;
                if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
                if (heap[c][0] >= last[0]) break;
                heap[i] = heap[c];
                i = c;
            }
            heap[i] = last;
        }
        return top;
    };
    while (heap.length) {
        const [, current] = pop();
        if (current === goalIdx) {
            const path = [];
            for (let cur = current; cur !== -1 && cur !== startIdx; cur = navFrom[cur]) {
                path.push({ x: (cur % NAV_COLS) * NAV_CELL + NAV_CELL / 2, y: Math.floor(cur / NAV_COLS) * NAV_CELL + NAV_CELL / 2 });
            }
            return path.reverse();
        }
        const cc = current % NAV_COLS, cr = Math.floor(current / NAV_COLS);
        for (const [dc, dr, cost] of NAV_DIRS) {
            const nc = cc + dc, nr = cr + dr;
            if (!isNavCellWalkable(nc, nr)) continue;
            // Ne pas couper les coins des obstacles ou des berges
            if (dc && dr && (!isNavCellWalkable(nc, cr) || !isNavCellWalkable(cc, nr))) continue;
            const idx = nr * NAV_COLS + nc, g = navScore[current] + cost;
            if (g < navScore[idx] - 0.0001) {
                navScore[idx] = g;
                navFrom[idx] = current;
                push([g + Math.hypot(goal.col - nc, goal.row - nr), idx]);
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
