// Règles : score, victoire, vols et livraisons. Chaque niveau désigne sa règle (level.regle) dans RULES.
// Une règle fournit : init(), update() à chaque pas, whistleTargets() pour le chien, chip() pour le bandeau.
const RULES = {};
const rules = () => RULES[level.regle];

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
    vibrate('victoire');
    playVictorySound();
}

// Le niveau 3 laisse à l'aube le temps de se lever avant l'écran de victoire
const victoryScreenDelay = () => (level.regle === 'lanternes' ? 300 : 120);

// Après la victoire, seuls les effets visuels vivent encore
function updateVictory() {
    victoryTicks++;
    const delay = victoryScreenDelay();
    if (victoryTicks < delay ? victoryTicks % (settings.calme ? 60 : 14) === 1 : Math.random() < 0.03) spawnFirework();
    updateEffects();
    if (victoryTicks >= delay && !victoryScreenShown) {
        victoryScreenShown = true;
        showVictoryScreen();
    }
}

// Libellés avec le bon article
const isMasculine = type => type === 'rabbit' || type === 'duckling';
function animalTypeLabel(type) {
    return { golden: "poule d'or", chicken: 'poule', duckling: 'caneton' }[type] || 'lapin';
}
function animalWithArticle(type) {
    return (isMasculine(type) ? 'un ' : 'une ') + animalTypeLabel(type);
}
const plural = (n, word) => n + ' ' + word + (n > 1 ? 's' : '');

function getRecoveryPenalty(type) {
    if (level.regle !== 'course') return 0;
    if (type === 'golden') return 3;
    if (type === 'chicken') return 1;
    return 0;
}

// Place un animal dans la cour du refuge
function settleInYard(animal) {
    const margin = 8;
    animal.x = coop.x + margin + Math.random() * Math.max(0, coop.width - margin * 2 - animal.width);
    animal.y = coop.y + margin + Math.random() * Math.max(0, coop.height - margin * 2 - animal.height);
    animal.dx = (Math.random() - 0.5) * 0.5;
    animal.dy = (Math.random() - 0.5) * 0.5;
}

// Reprend l'animal des pattes d'un renard en fuite (avec un petit malus au niveau 1)
function recoverStolenAnimal(fox) {
    if (!fox || !fox.stolenData) return;
    const { type, penalty, recoveredPoints } = fox.stolenData;
    fox.stolenData = null;
    fox.stolenType = null;

    const rescued = new Animal(type);
    rescued.captured = true;
    rescued.points = recoveredPoints;
    rescued.lifeTime = -1;
    settleInYard(rescued);
    animals.push(rescued);

    const fx = fox.x + fox.width / 2;
    const fy = fox.y - 10;
    vibrate('prise');
    if (recoveredPoints > 0) addScore(recoveredPoints, fx, fy, `+${recoveredPoints}`, '#a8e6cf');
    else floatingTexts.push(new FloatingText(fx, fy, 'Récupéré !', '#a8e6cf'));
    spawnCaptureParticles(fx, fox.y + fox.height / 2);
    spawnCaptureParticles(coop.x + coop.width / 2, coop.y + coop.height / 2);
    playCaptureSound();
    if (type !== 'rabbit') playChickenSound();

    const label = animalTypeLabel(type);
    const detail = level.regle === 'course' ? ` +${plural(recoveredPoints, 'point')}${penalty ? ` (malus -${penalty})` : ''}` : '';
    showHudMessage(`🦊 ${label[0].toUpperCase() + label.slice(1)} ${isMasculine(type) ? 'récupéré' : 'récupérée'} !${detail}`, '#a8e6cf');
}

// Livraison au refuge : par Manon, ou par le chien qui raccompagne un animal confié
function deliverAnimalToCoop(animal, source = 'player') {
    if (dog && dog.herdTarget === animal) dog.herdTarget = null;
    animal.herded = false;
    animal.guarded = false;
    animal.carried = false;
    animal.captured = true;
    animal.stuckFrames = 0;
    animal.escapeTimer = 0;
    if (animal.type === 'golden') animal.lifeTime = -1;
    settleInYard(animal);

    vibrate('depot');
    addScore(animal.points, coop.x + coop.width / 2, coop.y - 10, (source === 'dog' ? '🐕 +' : '+') + animal.points);
    spawnCaptureParticles(coop.x + coop.width / 2, coop.y + coop.height / 2);
    playCaptureSound();
    if (animal.type !== 'rabbit') playChickenSound();
    if (gameWon) return;
    if (level.regle === 'lanternes') {
        showHudMessage(`${source === 'dog' ? '🐕' : '🏠'} Bien rentré ! Encore ${plural(targetScore - score, 'animal').replace('animals', 'animaux')} à ramener.`, '#a8e6cf');
    } else if (source === 'dog') {
        showHudMessage(`🐕 Le chien a ramené ${animalWithArticle(animal.type)} ! +${plural(animal.points, 'point')}`, '#a8e6cf');
    }
}

// Un renard effrayé s'enfuit. Il ne rapporte un point que si Manon l'a chassé en se déplaçant :
// ni l'aboiement du chien, ni une joueuse immobile au poulailler ne font monter le score.
const ACTIVE_PLAYER_TICKS = 45;
function scareFoxAway(fox, byPlayer = false) {
    if (fox.state !== 'hunting') return;
    fox.flee();
    if (byPlayer && player.idleTicks < ACTIVE_PLAYER_TICKS) {
        vibrate('prise');
        if (level.regle === 'course') addScore(1, fox.x + fox.width / 2, fox.y - 6, '+1 🦊', '#ff9f43');
        else floatingTexts.push(new FloatingText(fox.x + fox.width / 2, fox.y - 6, 'Ouste !', '#ff9f43'));
    }
    for (let i = 0; i < 6; i++) {
        const p = new Particle(fox.x + fox.width / 2, fox.y + fox.height / 2, '#ff9f43');
        p.life = p.maxLife = 22;
        particles.push(p);
    }
}

function updateFoxes() {
    for (let i = foxes.length - 1; i >= 0; i--) {
        const fox = foxes[i];
        fox.update();
        if (gameWon) return;
        if (!fox.gone) continue;
        foxes.splice(i, 1);
        if (fox.stolenData) rules().stolenGone(fox.stolenData.type);
    }
}
function spawnFox() {
    foxes.push(new Fox());
    playFoxSound();
}

// ---------- Niveau 1 : la course aux 30 points ----------
RULES.course = {
    init() { spawnAnimals(12); },
    update() {
        if (Math.random() < 0.008 && foxes.length < 3) spawnFox();
        if (Math.random() < 0.0014) {
            animals.push(new Animal('golden'));
            playGoldenSound();
        }
        if (Math.random() < 0.0025 && powerups.length < 2) powerups.push(new PowerUp());
        updateFoxes();
        if (!gameWon && animals.filter(a => !a.captured).length <= 5) spawnAnimals(4 + Math.floor(Math.random() * 3));
    },
    whistleTargets: () => animals.filter(a => !a.captured && !a.carried && !a.herded && !a.guarded && !a.removed),
    noTarget: 'Aucun animal à aller chercher !',
    stolenGone(type) { showHudMessage(`🦊 Le renard s'est échappé avec ${animalWithArticle(type)}…`, '#ff9b8a'); },
    chip: () => null
};
