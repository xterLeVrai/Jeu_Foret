// Un pas de simulation

function updateCamera() {
    const targetCamX = Math.max(0, Math.min(WORLD_WIDTH - SCREEN_WIDTH, player.x + player.width / 2 - SCREEN_WIDTH / 2));
    const targetCamY = Math.max(0, Math.min(WORLD_HEIGHT - SCREEN_HEIGHT, player.y + player.height / 2 - SCREEN_HEIGHT / 2));
    camera.x += (targetCamX - camera.x) * 0.12;
    camera.y += (targetCamY - camera.y) * 0.12;
}

// Ambiance : météo, nuages, fumée et messages avancent avec la simulation (donc figés en pause)
function updateAmbience() {
    if (screenFade > 0) screenFade = Math.max(0, screenFade - 0.04);
    if (hudMessage.timer > 0) hudMessage.timer--;
    updateWeather();
    updateCloudShadows();
    updateSmoke();
}

function updateEffects() {
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        if (particles[i].life <= 0) particles.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        floatingTexts[i].update();
        if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
    }
}

// Un pas de simulation : toujours 1/60 s, quel que soit l'écran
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

    if (Math.random() < 0.008 && foxes.length < 3) {
        foxes.push(new Fox());
        playFoxSound();
    }

    if (Math.random() < 0.0014) {
        animals.push(new Animal('golden'));
        playGoldenSound();
    }

    if (Math.random() < 0.0025 && powerups.length < 2) {
        powerups.push(new PowerUp());
    }

    if (speedBoostTimer > 0) {
        speedBoostTimer--;
        if (speedBoostTimer <= 0) {
            player.speed = normalSpeed;
        }
    }

    for (let i = foxes.length - 1; i >= 0; i--) {
        foxes[i].update();
        if (gameWon) return;
        if (foxes[i].x < -120 || foxes[i].x > WORLD_WIDTH + 120 ||
            foxes[i].y < -120 || foxes[i].y > WORLD_HEIGHT + 120) {
            if (foxes[i].stolenData) {
                showHudMessage("🦊 Le renard s'est échappé avec votre " + animalTypeLabel(foxes[i].stolenData.type) + "…", "#ff6b6b");
            }
            foxes.splice(i, 1);
        }
    }

    const activeAnimals = animals.filter(a => !a.captured).length;
    if (activeAnimals <= 5) {
        spawnAnimals(4 + Math.floor(Math.random() * 3));
    }

    // Directional inputs (Arrows + ZQSD / WASD + Gamepad)
    const up = keys['ArrowUp'] || keys['KeyW'] || keys['KeyZ'] || gamepadState['ArrowUp'];
    const down = keys['ArrowDown'] || keys['KeyS'] || gamepadState['ArrowDown'];
    const left = keys['ArrowLeft'] || keys['KeyA'] || keys['KeyQ'] || gamepadState['ArrowLeft'];
    const right = keys['ArrowRight'] || keys['KeyD'] || gamepadState['ArrowRight'];

    let moveX = 0;
    let moveY = 0;
    if (up) moveY -= 1;
    if (down) moveY += 1;
    if (left) moveX -= 1;
    if (right) moveX += 1;

    // Virtual joystick tactile (analogique, avec zone morte)
    let usingTouchJoystick = false;
    if (moveX === 0 && moveY === 0 && touchVector.active) {
        const mag = Math.hypot(touchVector.x, touchVector.y);
        if (mag > 0.18) {
            const factor = Math.min(1, (mag - 0.18) / 0.82);
            moveX = touchVector.x / mag * factor;
            moveY = touchVector.y / mag * factor;
            usingTouchJoystick = true;
        }
    }

    player.isMoving = (moveX !== 0 || moveY !== 0);
    player.idleTicks = player.isMoving ? 0 : player.idleTicks + 1;

    if (moveX !== 0 && moveY !== 0 && !usingTouchJoystick) {
        const inv = 1 / Math.SQRT2;
        moveX *= inv;
        moveY *= inv;
    }

    // Porter un animal ralentit légèrement la course (le renard menace le poulailler)
    const carrySpeedFactor = carriedAnimal ? 0.82 : 1;

    if (player.isMoving) {
        player.walkTimer += 0.25;
        player.stepTimer++;
        if (player.stepTimer % (speedBoostTimer > 0 ? 2 : 5) === 0) {
            dustParticles.push(new DustParticle(
                player.x + player.width / 2,
                player.y + player.height - 4,
                speedBoostTimer > 0
            ));
        }
        if (player.stepTimer >= 10) {
            player.stepTimer = 0;
            const footSide = (Math.floor(player.walkTimer) % 2 === 0) ? -5 : 5;
            footprints.push(new Footprint(
                player.x + player.width / 2 + footSide,
                player.y + player.height - 4,
                Math.atan2(moveY, moveX)
            ));
        }

        const nextX = player.x + moveX * player.speed * carrySpeedFactor;
        if (!collidesWithEnvironment(nextX, player.y, player.width, player.height)) {
            player.x = nextX;
        }
        const nextY = player.y + moveY * player.speed * carrySpeedFactor;
        if (!collidesWithEnvironment(player.x, nextY, player.width, player.height)) {
            player.y = nextY;
        }
    } else {
        player.walkTimer = 0;
    }

    if (moveX < -0.1) player.facingLeft = true;
    else if (moveX > 0.1) player.facingLeft = false;

    updateCamera();

    // Update footprints & dust particles
    for (let i = footprints.length - 1; i >= 0; i--) {
        footprints[i].update();
        if (footprints[i].life <= 0) footprints.splice(i, 1);
    }
    for (let i = dustParticles.length - 1; i >= 0; i--) {
        dustParticles[i].update();
        if (dustParticles[i].life <= 0) dustParticles.splice(i, 1);
    }

    // Powerups collision
    for (let i = powerups.length - 1; i >= 0; i--) {
        const p = powerups[i];
        p.life--;
        if (p.life <= 0) { powerups.splice(i, 1); continue; }
        if (rectsOverlap(player.x, player.y, player.width, player.height, p.x, p.y, p.width, p.height)) {
            speedBoostTimer = 300;
            player.speed = boostedSpeed;
            floatingTexts.push(new FloatingText(player.x, player.y, "VITESSE MAX!", "#fffa65"));
            powerups.splice(i, 1);
        }
    }

    // Deposit: reaching the coop with a carried animal scores its points
    if (carriedAnimal &&
        rectsOverlap(player.x, player.y, player.width, player.height, coop.x, coop.y, coop.width, coop.height)) {
        const animal = carriedAnimal;
        carriedAnimal = null;
        deliverAnimalToCoop(animal, 'player');
    }

    if (gameWon) return;

    // Animals update & pickup (the player carries one animal, the dog can herd another)
    for (let i = animals.length - 1; i >= 0; i--) {
        const animal = animals[i];
        animal.update();
        if (gameWon) break; // livraison gagnante : on fige tout de suite

        if (animal.removed) {
            animals.splice(i, 1);
            continue;
        }

        const pickupPadding = (animal.type === 'golden') ? 8 : 2;
        if (animal.guarded && dog && dog.herdTarget === animal &&
            rectsOverlap(player.x, player.y, player.width, player.height, animal.x, animal.y, animal.width, animal.height, pickupPadding)) {
            entrustToDog(animal);
            continue;
        }
        if (!animal.captured && !animal.carried && !animal.herded && !carriedAnimal &&
            rectsOverlap(player.x, player.y, player.width, player.height, animal.x, animal.y, animal.width, animal.height, pickupPadding)) {

            animal.carried = true;
            animal.fleeing = false;
            animal.alertTimer = 0;
            carriedAnimal = animal;
            floatingTexts.push(new FloatingText(player.x, player.y - 14, "Au poulailler !", "#ffffff"));
            if (animal.type === 'chicken' || animal.type === 'golden') {
                playChickenSound();
            }
        }
    }

    updateEffects();
}
