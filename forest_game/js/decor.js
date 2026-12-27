// Décor : végétation, terrain, rivière, ponts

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
