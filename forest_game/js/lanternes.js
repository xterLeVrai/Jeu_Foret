// Niveau 3 : trois lanternes à allumer, deux animaux derrière chacune, et l'aube au sixième retour

const LANTERN_REACH = 70;       // Manon l'allume en s'approchant
const LANTERN_SAFETY = 190;     // les renards n'aiment pas la lumière
let lanterns = [];              // { x, y, lit, glow }
let nightFoxTimer = 0;
let dawn = 0;                   // 0 : pleine nuit, 1 : jour levé
const dawnLevel = () => dawn;

const lanternPlace = l => randomReachable((x, y) => {
    const d = Math.hypot(x - l.x, y - l.y);
    return d > 180 && d < 350 && Math.hypot(x - navX(coop), y - coop.y - 42) > 150 && Math.hypot(x - navX(player), y - navY(player)) > 170;
}, 600);

RULES.lanternes = {
    init() {
        lanterns = level.lanternes.map(([x, y]) => ({ x, y, lit: false, glow: 0 }));
        nightFoxTimer = 20 * STEPS_PER_SECOND;
        dawn = 0;
    },
    update() {
        if (lanterns.some(l => l.lit)) {
            if (nightFoxTimer > 0) nightFoxTimer--;
            else if (!foxes.length) {
                spawnFox();
                nightFoxTimer = 28 * STEPS_PER_SECOND;
            }
        }
        for (const fox of foxes) {
            if (fox.state === 'hunting' && lanterns.some(l => l.lit && Math.hypot(l.x - navX(fox), l.y - navY(fox)) < LANTERN_SAFETY)) {
                scareFoxAway(fox, false);
                floatingTexts.push(new FloatingText(fox.x + 24, fox.y - 8, 'Trop de lumière !', '#ffd98a'));
            }
        }
        updateFoxes();
    },
    afterMove() {
        for (const l of lanterns) if (!l.lit && Math.hypot(l.x - navX(player), l.y - navY(player) - 10) < LANTERN_REACH) this.light(l);
    },
    // Une lanterne allumée le reste jusqu'à la fin
    light(l) {
        l.lit = true;
        animals.push(new Animal('chicken', lanternPlace(l)), new Animal('rabbit', lanternPlace(l)));
        vibrate('lanterne');
        playLanternSound();
        spawnCaptureParticles(l.x, l.y - 42, '#ffc861');
        const left = lanterns.filter(o => !o.lit).length;
        showHudMessage(left ? `🏮 Une poule et un lapin sortent de l’ombre ! Encore ${plural(left, 'lanterne')}.` : '🏮 Toutes les lanternes brillent ! Ramène les animaux.', '#ffe0a0');
    },
    // Avance aussi après la victoire : le jour se lève sous les yeux de l'enfant
    ambience() {
        for (const l of lanterns) if (l.lit && l.glow < 40) l.glow++;
        const goal = gameWon ? 1 : (score / targetScore) * 0.3;
        dawn += clampTo(goal - dawn, -0.002, gameWon ? 0.0045 : 0.003);
    },
    whistleTargets: RULES.course.whistleTargets,
    noTarget: '🏮 Suis la flèche dorée : une lanterne éteinte t’attend.',
    // Rien n'est jamais perdu : l'animal emporté revient près d'une lanterne allumée
    stolenGone(type) {
        const lit = lanterns.filter(l => l.lit);
        animals.push(new Animal(type, lanternPlace(lit[Math.floor(Math.random() * lit.length)])));
        showHudMessage(`🏮 ${isMasculine(type) ? 'Le lapin s’est échappé : il' : 'La poule s’est échappée : elle'} attend près d’une lanterne.`, '#ffe0a0');
    },
    chip: () => ({ label: 'Lanternes', value: `${lanterns.filter(l => l.lit).length} / ${lanterns.length}` })
};
