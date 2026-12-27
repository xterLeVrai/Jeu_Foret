// Règles : score, vols, livraisons

// Central scoring helper: updates score, shows floating text and triggers victory
function addScore(points, x, y, text, color = '#FFD700') {
    if (!points || gameWon) return;
    score += points;
    if (text) floatingTexts.push(new FloatingText(x, y, text, color));
    if (score >= targetScore) winGame();
}

// Victoire : le résultat est enregistré tout de suite, puis plus rien ne peut changer le score
function winGame() {
    if (gameWon) return;
    gameWon = true;
    victoryTicks = 0;
    victoryScreenShown = false;
    saveHighScore();
}

// Après la victoire, seuls les effets visuels vivent encore
function updateVictory() {
    victoryTicks++;
    if (victoryTicks < VICTORY_SCREEN_DELAY && victoryTicks % 9 === 1) spawnFirework();
    else if (Math.random() < 0.05) spawnFirework();
    updateEffects();
    if (victoryTicks >= VICTORY_SCREEN_DELAY && !victoryScreenShown) {
        victoryScreenShown = true;
        showVictoryScreen();
    }
}

// Libellés avec le bon article
function animalWithArticle(type) {
    return (type === 'rabbit' ? 'un ' : 'une ') + animalTypeLabel(type);
}

function animalTypeLabel(type) {
    if (type === 'golden') return "poule d'or";
    if (type === 'chicken') return 'poule';
    return 'lapin';
}

function getRecoveryPenalty(type) {
    if (type === 'golden') return 3;
    if (type === 'chicken') return 1;
    return 0;
}

// Recover an animal stolen by a fleeing fox (with a small point penalty)
function recoverStolenAnimal(fox) {
    if (!fox || !fox.stolenData) return;
    const { type, penalty, recoveredPoints } = fox.stolenData;
    fox.stolenData = null;
    fox.stolenType = null;

    const rescued = new Animal(type);
    rescued.captured = true;
    rescued.points = recoveredPoints;
    rescued.lifeTime = -1;
    const margin = 8;
    rescued.x = coop.x + margin + Math.random() * Math.max(0, coop.width - margin * 2 - rescued.width);
    rescued.y = coop.y + margin + Math.random() * Math.max(0, coop.height - margin * 2 - rescued.height);
    rescued.dx = (Math.random() - 0.5) * 0.5;
    rescued.dy = (Math.random() - 0.5) * 0.5;
    animals.push(rescued);

    const fx = fox.x + fox.width / 2;
    const fy = fox.y - 10;
    const badge = penalty > 0 ? `+${recoveredPoints} (malus -${penalty})` : `+${recoveredPoints} 🦊`;
    if (recoveredPoints > 0) {
        addScore(recoveredPoints, fx, fy, badge, '#a8e6cf');
    } else {
        floatingTexts.push(new FloatingText(fx, fy, 'Récupéré ! (0 pt)', '#a8e6cf'));
    }

    spawnCaptureParticles(fox.x + fox.width / 2, fox.y + fox.height / 2);
    spawnCaptureParticles(coop.x + coop.width / 2, coop.y + coop.height / 2);
    playCaptureSound();
    if (type === 'chicken' || type === 'golden') {
        playChickenSound();
    }

    const ptLabel = recoveredPoints + ' point' + (recoveredPoints > 1 ? 's' : '');
    const penaltyText = penalty > 0 ? ` (malus -${penalty})` : '';
    showHudMessage(`🦊 ${type === 'rabbit' ? 'Lapin récupéré' : animalTypeLabel(type)[0].toUpperCase() + animalTypeLabel(type).slice(1) + ' récupérée'} ! +${ptLabel}${penaltyText}`, '#a8e6cf');
}

// Deliver a captured animal to the coop (player deposit or dog herding)
function deliverAnimalToCoop(animal, source = 'player') {
    if (dog && dog.herdTarget === animal) dog.herdTarget = null;
    animal.herded = false;
    animal.guarded = false;
    animal.carried = false;
    animal.captured = true;
    animal.herdPath = [];
    animal.herdStuckFrames = 0;
    animal.stuckFrames = 0;
    animal.escapeTimer = 0;
    if (animal.type === 'golden') animal.lifeTime = -1;
    const margin = 8;
    animal.x = coop.x + margin + Math.random() * Math.max(0, coop.width - margin * 2 - animal.width);
    animal.y = coop.y + margin + Math.max(0, coop.height - margin * 2 - animal.height);
    animal.dx = (Math.random() - 0.5) * 0.5;
    animal.dy = (Math.random() - 0.5) * 0.5;

    const prefix = (source === 'dog') ? '🐕 +' : '+';
    addScore(animal.points, coop.x + coop.width / 2, coop.y - 10, prefix + animal.points, '#FFD700');
    spawnCaptureParticles(coop.x + coop.width / 2, coop.y + coop.height / 2);
    playCaptureSound();
    if (animal.type === 'chicken' || animal.type === 'golden') {
        playChickenSound();
    }
    if (source === 'dog') {
        showHudMessage("🐕 Le chien a ramené " + animalWithArticle(animal.type) + " ! +" + animal.points + " point" + (animal.points > 1 ? "s" : ""), "#a8e6cf");
    }
}

// Un renard effrayé s'enfuit. Il ne rapporte un point que si Manon l'a chassé en se déplaçant :
// ni l'aboiement du chien, ni une joueuse immobile au poulailler ne font monter le score.
const ACTIVE_PLAYER_TICKS = 45;
function scareFoxAway(fox, byPlayer = false) {
    if (fox.state !== 'hunting') return;
    fox.state = 'fleeing';
    if (byPlayer && player.idleTicks < ACTIVE_PLAYER_TICKS) {
        addScore(1, fox.x + fox.width / 2, fox.y - 6, '+1 🦊', '#ff9f43');
    }
    for (let i = 0; i < 6; i++) {
        const p = new Particle(fox.x + fox.width / 2, fox.y + fox.height / 2, '#ff9f43');
        p.life = 22;
        p.maxLife = 22;
        particles.push(p);
    }
}

// Fallback waypoint for an animal herded by the dog to the coop (uses a bridge to cross the river)
function getHerdedTarget(animal) {
    const cx = animal.x + animal.width / 2;
    const cy = animal.y + animal.height / 2;
    const aligned = isInsideBridgeCorridor(animal.x, animal.width);
    const isSouthOfRiver = cy > river.y + river.height / 2;
    const isOnRiverBand = cy >= river.y - 26 && cy <= river.y + river.height + 16;

    if (isSouthOfRiver || (isOnRiverBand && aligned)) {
        let nearest = bridges[0];
        let best = Infinity;
        for (const b of bridges) {
            const bx = b.x + b.width / 2;
            const d = Math.abs(bx - cx);
            if (d < best) { best = d; nearest = b; }
        }
        const bx = nearest.x + nearest.width / 2;
        if (!aligned) {
            // Rejoindre l'entrée sud du pont le plus proche (bien au sud de la berge)
            return { x: bx, y: river.y + river.height + 40 };
        }
        // Traverser le pont vers le nord (bien au nord de la berge)
        return { x: bx, y: river.y - 50 };
    }
    return { x: coop.x + coop.width / 2, y: coop.y + coop.height / 2 };
}
