// Monde : obstacles, collisions, chemins A*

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
