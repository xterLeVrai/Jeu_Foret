// Rendu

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
