// Boucle principale et lancement

// Boucle : l'affichage suit l'écran, la simulation avance toujours par pas de 1/60 s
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
function gameLoop(frameTime) {
    requestAnimationFrame(gameLoop); // relancée d'abord : une erreur isolée ne fige pas le jeu
    advanceSimulation(frameTime);
    draw();
}

// Restore saved player name and enable Enter key on input
const nameInput = document.getElementById('player-name-input');
const savedPlayerName = readStorage('forestGamePlayerName');
if (savedPlayerName) {
    playerName = savedPlayerName;
    if (nameInput) nameInput.value = savedPlayerName;
}
if (nameInput) {
    nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            startGame();
        }
    });
}

// Initialize world preview behind start screen
resetGame(false);
displayHighScores();
requestAnimationFrame(gameLoop);
