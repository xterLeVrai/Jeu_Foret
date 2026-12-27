// Menus, records et démarrage

// Animals array
let animals = [];
function spawnAnimals(count) {
    for (let i = 0; i < count; i++) {
        const type = (Math.random() > 0.45) ? 'chicken' : 'rabbit';
        animals.push(new Animal(type));
    }
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

// High Score Logic
function getHighScores() {
    try {
        const raw = readStorage('forestGameScores');
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function saveHighScore() {
    const scores = getHighScores();
    scores.push({
        name: playerName,
        time: (elapsedTime / 1000).toFixed(1),
        date: new Date().toLocaleDateString()
    });
    scores.sort((a, b) => parseFloat(a.time) - parseFloat(b.time));
    lastRunIsRecord = parseFloat(scores[0].time) >= elapsedTime / 1000 - 0.05;
    writeStorage('forestGameScores', JSON.stringify(scores.slice(0, 10)));
    displayHighScores();
}

function displayHighScores() {
    const scores = getHighScores();
    const containers = [document.getElementById('high-scores'), document.getElementById('victory-high-scores')];

    containers.forEach(container => {
        if (!container) return;

        if (scores.length === 0) {
            container.innerHTML = "<p>Aucun record pour le moment</p>";
            return;
        }

        let html = "<strong>🏆 Top 10 des Meilleurs Temps</strong><ul style='list-style:none; padding:0; margin: 10px 0;'>";
        scores.forEach((s, index) => {
            let medal = "";
            if (index === 0) medal = "🥇 ";
            else if (index === 1) medal = "🥈 ";
            else if (index === 2) medal = "🥉 ";
            else medal = `${index + 1}. `;

            html += `<li style="padding: 3px 0; border-bottom: 1px dotted rgba(255,255,255,0.1); display: flex; align-items: center;">
                <span style="display:inline-block; width: 30px;">${medal}</span>
                <strong style="color: #ffd700; margin-right: 5px;">${escapeHtml(s.name)}</strong> : ${escapeHtml(s.time)}s
            </li>`;
        });
        html += "</ul>";
        if (container.id === 'high-scores') {
            html += "<button onclick='resetHighScores()' style='font-size: 0.7em; background: #eb4d4b; padding: 5px 10px; margin-top: 10px;'>Effacer les scores 🗑️</button>";
        }
        container.innerHTML = html;
    });
}

function resetHighScores() {
    if (confirm("Voulez-vous vraiment effacer tous les records ?")) {
        removeStorage('forestGameScores');
        displayHighScores();
    }
}

// Menu Navigation
function returnToMenu() {
    isPlaying = false;
    isCountingDown = false;
    isPaused = false;
    gameWon = false;
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('victory-screen').classList.add('hidden');
    displayHighScores();
    hudElement.classList.add('hidden');
    mainTitle.classList.remove('hidden');
}

function showVictoryScreen() {
    document.getElementById('victory-title').innerText = "BRAVO " + playerName.toUpperCase() + " !";
    document.getElementById('victory-msg').innerText = (lastRunIsRecord ? "Nouveau record : " : "Ton temps : ") + (elapsedTime / 1000).toFixed(1) + " secondes.";
    document.getElementById('victory-screen').classList.remove('hidden');
    displayHighScores();
}

// Start Game Logic
function startGame() {
    if (!assetsReady) return;
    const input = document.getElementById('player-name-input');
    if (input && input.value.trim() !== "") {
        playerName = input.value.trim();
        writeStorage('forestGamePlayerName', playerName);
    }
    document.getElementById('start-screen').classList.add('hidden');
    startCountdown();
}

function startCountdown() {
    isPlaying = false;
    isPaused = false;
    isCountingDown = true;
    countdown = 3;
    countdownTicks = 0;
    screenFade = 1.0;
    playCountdownSound(false);
    resetGame(false);

    hudElement.classList.remove('hidden');
    mainTitle.classList.add('hidden');
    hudPlayerName.innerText = playerName;
}

// Reset game logic
function resetGame(shouldStart = true) {
    score = 0;
    gameWon = false;
    isPaused = false;
    victoryTicks = 0;
    victoryScreenShown = false;
    particles = [];
    foxes = [];
    carriedAnimal = null;
    floatingTexts = [];
    footprints = [];
    dustParticles = [];
    powerups = [];
    speedBoostTimer = 0;
    player.speed = normalSpeed;
    player.facingLeft = false;
    player.isMoving = false;
    player.walkTimer = 0;

    document.getElementById('victory-screen').classList.add('hidden');

    isPlaying = shouldStart;
    playTicks = 0;
    elapsedTime = 0;
    player.idleTicks = 0;
    hudMessage.timer = 0;

    // Player starts near house
    player.x = house.x + house.width / 2 - player.width / 2;
    player.y = house.y + house.height + 10;

    // Snap camera immediately on player at start
    camera.x = Math.max(0, Math.min(WORLD_WIDTH - SCREEN_WIDTH, player.x + player.width / 2 - SCREEN_WIDTH / 2));
    camera.y = Math.max(0, Math.min(WORLD_HEIGHT - SCREEN_HEIGHT, player.y + player.height / 2 - SCREEN_HEIGHT / 2));

    dog = new Dog();

    generateObstacles();
    generateFoliage();
    generateCloudShadows();
    generateFireflies();
    initWeather();
    smokeParticles = [];

    animals = [];
    spawnAnimals(12); // More animals across the expanded 1600x1200 world
}
