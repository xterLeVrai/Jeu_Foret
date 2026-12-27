// Un pas de simulation : toujours 1/60 s, quel que soit l'écran

function updateCamera(k = 0.12) {
    const x = clampTo(player.x + player.width / 2 - SCREEN_WIDTH / 2, 0, WORLD_WIDTH - SCREEN_WIDTH);
    const y = clampTo(player.y + player.height / 2 - SCREEN_HEIGHT / 2, 0, WORLD_HEIGHT - SCREEN_HEIGHT);
    camera.x += (x - camera.x) * k;
    camera.y += (y - camera.y) * k;
}

// Ambiance (eau, météo, lumière, messages) : avance avec la simulation, donc figée en pause
function updateAmbience() {
    ambientTicks++;
    if (screenFade > 0) screenFade = Math.max(0, screenFade - 0.04);
    if (hudMessage.timer > 0) hudMessage.timer--;
    if (rules().ambience) rules().ambience();
}

function updateList(list) {
    for (let i = list.length - 1; i >= 0; i--) {
        list[i].update();
        if (list[i].life <= 0) list.splice(i, 1);
    }
}
function updateEffects() {
    updateList(particles);
    updateList(floatingTexts);
}

// Déplacement de Manon. Sur la glace, elle glisse un peu : l'élan est court et se maîtrise toujours.
const ICE_GRIP = 0.09;
const ICE_GLIDE = 0.94;
const ICE_SPEED = 1.15;
function movePlayer(moveX, moveY) {
    // Porter un animal ralentit légèrement ; une file inquiète aussi
    const speed = player.speed * (carriedAnimal ? 0.82 : 1) * (rules().playerSpeedFactor ? rules().playerSpeedFactor() : 1);
    if (isOnIce(player)) {
        if (player.isMoving) {
            player.vx += (moveX * speed * ICE_SPEED - player.vx) * ICE_GRIP;
            player.vy += (moveY * speed * ICE_SPEED - player.vy) * ICE_GRIP;
        } else {
            player.vx *= ICE_GLIDE;
            player.vy *= ICE_GLIDE;
            if (Math.hypot(player.vx, player.vy) < 0.05) player.vx = player.vy = 0;
        }
    } else {
        player.vx = moveX * speed;
        player.vy = moveY * speed;
    }
    if (player.vx && !collidesWithEnvironment(player.x + player.vx, player.y, player.width, player.height)) player.x += player.vx;
    else player.vx = 0;
    if (player.vy && !collidesWithEnvironment(player.x, player.y + player.vy, player.width, player.height)) player.y += player.vy;
    else player.vy = 0;
}

function leaveTracks(moveX, moveY) {
    player.stepTimer++;
    if (player.stepTimer % (speedBoostTimer > 0 ? 2 : 5) === 0 && !isOnIce(player)) {
        dustParticles.push(new DustParticle(player.x + player.width / 2, player.y + player.height - 4, speedBoostTimer > 0));
    }
    if (player.stepTimer < 10) return;
    player.stepTimer = 0;
    player.footSide = -(player.footSide || 5);
    if (!isOnIce(player)) footprints.push(new Footprint(player.x + player.width / 2 + player.footSide, player.y + player.height - 4, Math.atan2(moveY, moveX)));
}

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
    rules().update();
    if (gameWon) return;

    if (speedBoostTimer > 0 && --speedBoostTimer <= 0) player.speed = normalSpeed;

    const { x: moveX, y: moveY } = readDirection();
    player.isMoving = (moveX !== 0 || moveY !== 0);
    player.idleTicks = player.isMoving ? 0 : player.idleTicks + 1;
    movePlayer(moveX, moveY);
    if (player.isMoving) leaveTracks(moveX, moveY);
    if (moveX < -0.1) player.facingLeft = true;
    else if (moveX > 0.1) player.facingLeft = false;
    updateCamera();
    if (rules().afterMove) rules().afterMove();
    if (gameWon) return;

    updateList(footprints);
    updateList(dustParticles);

    // Bonus de vitesse
    for (let i = powerups.length - 1; i >= 0; i--) {
        const p = powerups[i];
        if (--p.life <= 0) { powerups.splice(i, 1); continue; }
        if (rectsOverlap(player.x, player.y, player.width, player.height, p.x, p.y, p.width, p.height)) {
            speedBoostTimer = 300;
            player.speed = boostedSpeed;
            vibrate('prise');
            floatingTexts.push(new FloatingText(player.x + 24, player.y, 'Vitesse max !', '#fffa65'));
            powerups.splice(i, 1);
        }
    }

    // Dépôt : arriver dans la cour avec un animal le fait compter
    if (carriedAnimal && rectsOverlap(player.x, player.y, player.width, player.height, coop.x, coop.y, coop.width, coop.height)) {
        const animal = carriedAnimal;
        carriedAnimal = null;
        deliverAnimalToCoop(animal, 'player');
    }
    if (gameWon) return;

    // Animaux : Manon en porte un, le chien peut en raccompagner un autre
    for (let i = animals.length - 1; i >= 0; i--) {
        const animal = animals[i];
        animal.update();
        if (gameWon) break; // livraison gagnante : on fige tout de suite
        if (animal.removed) {
            animals.splice(i, 1);
            continue;
        }
        if (animal.captured || animal.carried || animal.herded) continue;
        const padding = (animal.type === 'golden') ? 8 : 2;
        if (!rectsOverlap(player.x, player.y, player.width, player.height, animal.x, animal.y, animal.width, animal.height, padding)) continue;
        if (animal.guarded && dog && dog.herdTarget === animal) entrustToDog(animal);
        else if (!carriedAnimal) {
            animal.carried = true;
            animal.fleeing = false;
            animal.alertTimer = 0;
            carriedAnimal = animal;
            vibrate('prise');
            floatingTexts.push(new FloatingText(player.x + 24, player.y - 14, 'Au poulailler !', '#ffffff'));
            if (animal.type !== 'rabbit') playChickenSound();
        }
    }
    updateEffects();
}
