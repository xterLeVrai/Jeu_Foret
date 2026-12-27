// Boucle principale et lancement

// L'affichage suit l'écran, la simulation avance toujours par pas de 1/60 s
const MAX_CATCH_UP_MS = 200; // après un gel, on ne rattrape pas plus de 0,2 s
let lastFrameTime = null;
let stepAccumulator = 0;
function advanceSimulation(frameTime) {
    if (lastFrameTime === null) lastFrameTime = frameTime;
    stepAccumulator += Math.min(MAX_CATCH_UP_MS, Math.max(0, frameTime - lastFrameTime));
    lastFrameTime = frameTime;
    let steps = 0;
    while (stepAccumulator >= STEP_MS - 0.001) {
        stepAccumulator -= STEP_MS;
        update();
        steps++;
    }
    return steps;
}

let cardsDrawn = false;
function gameLoop(frameTime) {
    requestAnimationFrame(gameLoop); // relancée d'abord : une erreur isolée ne fige pas le jeu
    if (!cardsDrawn) {
        cardsDrawn = true;
        drawLevelCards();
    }
    // Tant que le décor se peint, le jeu attend ; le menu, lui, reste utilisable
    if (advanceScene(document.body.classList.contains('in-game') ? 30 : 12)) {
        lastFrameTime = null;
        if (!isCountingDown) handleGamepad();
    } else {
        advanceSimulation(frameTime);
    }
    draw();
    updateInterface();
}

const nameInput = byId('player-name-input');
const savedPlayerName = readStorage('forestGamePlayerName');
if (savedPlayerName) {
    playerName = savedPlayerName;
    nameInput.value = savedPlayerName;
}
nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') startGame();
});
document.querySelectorAll('.level-card').forEach(card => {
    const lvl = LEVELS[Number(card.dataset.level) - 1];
    card.querySelector('.card-title').textContent = lvl.nom;
    card.querySelector('.card-text').textContent = lvl.resume;
    card.addEventListener('click', () => selectLevel(lvl.id));
});
document.querySelectorAll('[data-setting]').forEach(button => button.addEventListener('click', () => toggleSetting(button.dataset.setting)));

showSettings();
layoutView();
window.addEventListener('resize', layoutView);
selectLevel(Number(readStorage('forestGameLevel')) || 1);
requestAnimationFrame(gameLoop);
