// Rendu : monde trié par profondeur, lumière, flèches et mini-carte

const MAP_W = 132;
const MAP_H = 99;
function drawMiniMap() {
    const mapX = SCREEN_WIDTH - MAP_W - 12;
    const mapY = SCREEN_HEIGHT - MAP_H - 12;
    const X = x => mapX + x * MAP_W / WORLD_WIDTH;
    const Y = y => mapY + y * MAP_H / WORLD_HEIGHT;
    const dot = (x, y, r, color, border) => {
        ctx.beginPath();
        ctx.arc(X(x), Y(y), r, 0, Math.PI * 2);
        if (border) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = border;
            ctx.stroke();
        }
        ctx.fillStyle = color;
        ctx.fill();
    };
    ctx.save();
    ctx.fillStyle = '#0b1c13';
    ctx.fillRect(mapX - 4, mapY - 4, MAP_W + 8, MAP_H + 8);
    ctx.fillStyle = '#f0d59c';
    ctx.fillRect(mapX - 2, mapY - 2, MAP_W + 4, MAP_H + 4);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(scene.mini, mapX, mapY, MAP_W, MAP_H);
    if (level.lumiere === 'nuit') {
        ctx.fillStyle = `rgba(30, 40, 110, ${0.42 * (1 - dawnLevel())})`;
        ctx.fillRect(mapX, mapY, MAP_W, MAP_H);
    }
    ctx.beginPath();
    ctx.rect(mapX, mapY, MAP_W, MAP_H);
    ctx.clip();

    ctx.fillStyle = '#ffd35c';
    ctx.strokeStyle = '#4a2818';
    ctx.lineWidth = 2;
    ctx.strokeRect(X(coop.x + 20), Y(coop.y - 20), 9, 9);
    ctx.fillRect(X(coop.x + 20), Y(coop.y - 20), 9, 9);
    if (level.regle === 'lanternes') lanterns.forEach(l => dot(l.x, l.y, 3, l.lit ? '#ffc64a' : '#7d88b8', '#141a3c'));
    if (level.regle === 'canetons') ducklings.forEach(d => { if (d.state !== 'nid') dot(d.x + 10, d.y + 10, 2.4, '#ffe14a', '#5a3a18'); });
    animals.forEach(a => {
        if (a.captured) return;
        dot(a.x + 20, a.y + 20, a.type === 'golden' ? 3.5 : 2.2, { golden: '#ffd700', chicken: '#ffffff' }[a.type] || '#ffc9b0', 'rgba(30,20,20,.7)');
    });
    foxes.forEach(f => {
        if (f.state === 'hunting' || f.stolenData) dot(f.x + 24, f.y + 24, 3.4, f.stolenData ? '#ffb020' : '#ff4757', '#ffffff');
    });
    dot(player.x + 24, player.y + 24, 3.6, '#2ecc71', '#ffffff');
    ctx.restore();
}

// Flèches au bord de l'écran : renards, poule d'or, refuge quand on ramène, lanterne à allumer, chien en mission
function drawOffscreenAlerts() {
    const targets = [];
    const add = (x, y, color, icon) => targets.push({ x, y, color, icon });
    foxes.forEach(f => {
        if (f.stolenData) add(f.x + 24, f.y + 24, '#ffa502', '🦊');
        else if (f.state === 'hunting') add(f.x + 24, f.y + 24, '#ff4757', '🦊');
    });
    animals.forEach(a => { if (a.type === 'golden' && !a.captured && !a.carried) add(a.x + 20, a.y + 20, '#ffd700', '🌟'); });
    if (carriedAnimal || line.length) add(coop.x + coop.width / 2, coop.y + 20, '#ffe9b0', '🏠');
    if (level.regle === 'lanternes') {
        const dark = lanterns.filter(l => !l.lit).sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
        if (dark.length && !carriedAnimal) add(dark[0].x, dark[0].y - 30, '#ffc64a', '🏮');
    }
    if (dog && dog.herdTarget) add(dog.x + 16, dog.y + 16, '#bfeee0', '🐕');

    const pad = 28;
    for (const t of targets) {
        const sx = t.x - camera.x;
        const sy = t.y - camera.y;
        if (sx >= 10 && sx <= SCREEN_WIDTH - 10 && sy >= 10 && sy <= SCREEN_HEIGHT - 10) continue;
        const angle = Math.atan2(sy - SCREEN_HEIGHT / 2, sx - SCREEN_WIDTH / 2);
        let x = clampTo(sx, pad, SCREEN_WIDTH - pad);
        const y = clampTo(sy, pad, SCREEN_HEIGHT - pad);
        // Ne pas passer sur la mini-carte
        if (x > SCREEN_WIDTH - MAP_W - 40 && y > SCREEN_HEIGHT - MAP_H - 40) x = SCREEN_WIDTH - MAP_W - 42;
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.fillStyle = t.color;
        ctx.strokeStyle = '#10231a';
        ctx.lineWidth = 3;
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(25, 0);
        ctx.lineTo(13, -8);
        ctx.lineTo(13, 8);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();
        ctx.fillStyle = '#10231a';
        ctx.font = "17px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.icon, 0, 1);
        ctx.restore();
    }
}

function drawPlayer() {
    const t = ambientTime();
    // Sur la glace, sans pousser, Manon glisse debout
    const anim = carriedAnimal ? (player.isMoving ? 'carryWalk' : 'carryIdle') : (player.isMoving ? 'walk' : 'idle');
    drawShadow(player.x + 24, player.y + 45, 46);
    if (speedBoostTimer > 0) {
        ctx.fillStyle = 'rgba(255, 235, 90, 0.3)';
        ctx.beginPath();
        ctx.arc(player.x + 24, player.y + 26, 30, 0, Math.PI * 2);
        ctx.fill();
    }
    drawSprite('girl', anim, player.x, player.y, player.width, player.height, player.facingLeft, t);
    if (carriedAnimal) carriedAnimal.draw();
}

function draw() {
    if (!scene || scene.level !== level) {
        ctx.fillStyle = '#10271a';
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
        return;
    }
    const t = ambientTime(), night = level.lumiere === 'nuit', queue = [];
    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));
    drawTerrain();
    footprints.forEach(f => f.draw());
    dustParticles.forEach(d => d.draw());

    // Du fond vers l'avant, selon la hauteur des pieds
    const items = [];
    const bodies = [player, ...line, ...animals.filter(a => !a.captured), ...foxes];
    for (const o of world.objects) {
        if (o.x + o.w < camera.x - 40 || o.x - o.w > camera.x + SCREEN_WIDTH + 40 || o.y < camera.y - 10 || o.y - o.h > camera.y + SCREEN_HEIGHT + 10) continue;
        items.push([o.y, () => drawObject(o, t, bodies)]);
    }
    const actor = (e, foot) => items.push([e.y + foot, () => e.draw()]);
    animals.forEach(a => { if (!a.carried) actor(a, 38); });
    foxes.forEach(f => actor(f, 44));
    powerups.forEach(p => actor(p, 30));
    if (level.regle === 'canetons') ducklings.forEach(d => actor(d, 18));
    if (dog) actor(dog, 29);
    items.push([player.y + 44, drawPlayer]);
    items.sort((a, b) => a[0] - b[0]);
    // De nuit, les personnages dessinés ici sont repris après l'obscurité avec un contour clair
    if (night) nightQueue = queue;
    items.forEach(item => item[1]());
    nightQueue = null;
    drawSmoke(t);
    ctx.restore();

    if (level.lumiere === 'matin') drawMorning(t);
    else if (level.lumiere === 'soir') drawEvening(t);
    else drawNight(t, queue);
    drawFloaters(t);
    drawVignette();

    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));
    particles.forEach(p => p.draw());
    floatingTexts.forEach(f => f.draw());
    ctx.restore();

    if ((isPlaying || isCountingDown) && !gameWon) {
        drawOffscreenAlerts();
        drawMiniMap();
    }
    if (screenFade > 0) {
        ctx.fillStyle = `rgba(14, 26, 18, ${screenFade})`;
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    }
}
