// Menus, bandeau, messages, records et démarrage

const byId = id => document.getElementById(id);
const showElement = (id, visible) => byId(id).classList.toggle('hidden', !visible);

// N'écrit dans la page que ce qui a changé
const shownTexts = {};
function setText(id, value) {
    if (shownTexts[id] === value) return;
    shownTexts[id] = value;
    byId(id).textContent = value;
}

function spawnAnimals(count) {
    for (let i = 0; i < count; i++) animals.push(new Animal(Math.random() > 0.45 ? 'chicken' : 'rabbit'));
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

// ---------- Records, séparés par niveau ----------
const scoresKey = id => 'forestGameScores' + (id === 1 ? '' : id);
function getHighScores(id = level.id) {
    try {
        const parsed = JSON.parse(readStorage(scoresKey(id)) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function saveHighScore() {
    const scores = getHighScores();
    const entry = { name: playerName, time: (elapsedTime / 1000).toFixed(1), date: new Date().toLocaleDateString('fr-FR') };
    scores.push(entry);
    scores.sort((a, b) => parseFloat(a.time) - parseFloat(b.time));
    lastRunIsRecord = scores[0] === entry;
    writeStorage(scoresKey(level.id), JSON.stringify(scores.slice(0, 10)));
    displayHighScores();
}

const formatTime = seconds => (seconds >= 60 ? Math.floor(seconds / 60) + ' min ' + String(Math.floor(seconds % 60)).padStart(2, '0') + ' s' : Number(seconds).toFixed(1).replace('.', ',') + ' s');

function displayHighScores() {
    const scores = getHighScores();
    let html = `<h2>Meilleurs temps</h2><p class="scores-level">${escapeHtml(level.nom)}</p>`;
    if (!scores.length) html += '<p>Aucun record pour le moment. À toi de jouer !</p>';
    else {
        html += '<ol>' + scores.map((s, i) => `<li><span>${['🥇', '🥈', '🥉'][i] || i + 1 + '.'}</span><b>${escapeHtml(s.name)}</b><span>${escapeHtml(formatTime(parseFloat(s.time) || 0))}</span></li>`).join('') + '</ol>';
    }
    byId('victory-high-scores').innerHTML = html;
    byId('high-scores').innerHTML = html + (scores.length ? '<button type="button" class="small" onclick="resetHighScores()">Effacer ces records</button>' : '');
    document.querySelectorAll('.level-card').forEach(card => {
        const best = getHighScores(Number(card.dataset.level))[0];
        card.querySelector('.card-record').textContent = best ? '🏆 ' + formatTime(parseFloat(best.time)) : 'Pas encore de record';
    });
}

function resetHighScores() {
    if (!confirm('Effacer tous les records de « ' + level.nom + ' » ?')) return;
    removeStorage(scoresKey(level.id));
    displayHighScores();
}

// ---------- Choix du niveau ----------
function selectLevel(id) {
    useLevel(id);
    writeStorage('forestGameLevel', String(level.id));
    document.querySelectorAll('.level-card').forEach(card => card.setAttribute('aria-pressed', String(Number(card.dataset.level) === level.id)));
    resetGame(false);
    displayHighScores();
}

// Vignettes des cartes : les vrais dessins du jeu
function drawLevelCards() {
    const pictures = {
        1: g => { g.drawImage(pinePix(5, PAL.pine), 2, -16, 62, 90); g.drawImage(coopPix(false), 74, -22, 72, 102); },
        2: g => { [0, 1, 0].forEach((f, i) => g.drawImage(duckSprites()[f], 22 + i * 42, 32 - (i % 2) * 4, 38, 38)); },
        3: g => { g.drawImage(pinePix(8, PAL.pineSnow, PAL.snow), 4, -14, 62, 90); g.drawImage(lanternPix(true), 84, 4, 32, 74); }
    };
    document.querySelectorAll('.level-card').forEach(card => {
        const c = card.querySelector('canvas');
        if (!c) return;
        const g = c.getContext('2d'), id = Number(card.dataset.level), lvl = LEVELS[id - 1];
        c.width = 150;
        c.height = 80;
        g.imageSmoothingEnabled = false;
        const sky = g.createLinearGradient(0, 0, 0, 80);
        [['#bfe8ff', '#8fd18a'], ['#ffd9a0', '#e2a34e'], ['#26356f', '#7f95d0']][id - 1].forEach((color, i) => sky.addColorStop(i, color));
        g.fillStyle = sky;
        g.fillRect(0, 0, 150, 80);
        if (id === 3) {
            g.fillStyle = '#ffffff';
            for (let i = 0; i < 26; i++) g.fillRect(hash2(i, 5) * 150 | 0, hash2(i, 6) * 66 | 0, 2, 2);
            const halo = g.createRadialGradient(100, 28, 2, 100, 28, 46);
            halo.addColorStop(0, 'rgba(255,214,130,.9)');
            halo.addColorStop(1, 'rgba(255,190,90,0)');
            g.fillStyle = halo;
            g.fillRect(40, 0, 110, 80);
        }
        g.fillStyle = id === 2 ? '#2f7f86' : '#' + (lvl.sol[id === 3 ? 4 : 3] & 0xffffff).toString(16).padStart(6, '0').replace(/(..)(..)(..)/, '$3$2$1');
        g.fillRect(0, 66, 150, 14);
        pictures[id](g);
    });
}

// ---------- Écrans ----------
function returnToMenu() {
    isPlaying = false;
    isCountingDown = false;
    isPaused = false;
    gameWon = false;
    stopVibrations();
    resetGame(false);
    showElement('start-screen', true);
    showElement('victory-screen', false);
    showElement('pause-screen', false);
    document.body.classList.remove('in-game');
    displayHighScores();
    byId('start-btn').focus();
}

function showVictoryScreen() {
    setText('victory-title', 'Bravo ' + playerName + ' !');
    const done = { course: 'Les 30 points sont atteints', canetons: 'Les six canetons sont au nid', lanternes: 'Le jour se lève et tout le monde est rentré' }[level.regle];
    setText('victory-msg', `${done}. ${lastRunIsRecord ? 'Nouveau record' : 'Ton temps'} : ${formatTime(elapsedTime / 1000)}.`);
    showElement('victory-next', level.id < LEVELS.length);
    showElement('victory-screen', true);
    displayHighScores();
    byId('replay-btn').focus();
}
function playNextLevel() {
    selectLevel(Math.min(LEVELS.length, level.id + 1));
    startCountdown();
}

function showPauseScreen() {
    showElement('pause-screen', isPaused);
    if (isPaused) byId('resume-btn').focus();
}

function startGame() {
    if (!assetsReady) return;
    const input = byId('player-name-input');
    if (input && input.value.trim() !== '') {
        playerName = input.value.trim();
        writeStorage('forestGamePlayerName', playerName);
    }
    startCountdown();
}

function startCountdown() {
    showElement('start-screen', false);
    showElement('pause-screen', false);
    document.body.classList.add('in-game');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    resetGame(false);
    isCountingDown = true;
    countdown = 3;
    countdownTicks = 0;
    screenFade = 1;
    playCountdownSound(false);
    layoutView();
    updateCamera(1);
}

// Remet la partie à zéro pour le niveau choisi
function resetGame(shouldStart = true) {
    prepareScene();
    score = 0;
    gameWon = false;
    isPaused = false;
    isCountingDown = false;
    victoryTicks = 0;
    victoryScreenShown = false;
    animals = [];
    foxes = [];
    particles = [];
    floatingTexts = [];
    footprints = [];
    dustParticles = [];
    powerups = [];
    ducklings = [];
    line = [];
    lanterns = [];
    carriedAnimal = null;
    speedBoostTimer = 0;
    hudMessage.timer = 0;
    playTicks = 0;
    elapsedTime = 0;
    showElement('victory-screen', false);

    player.x = level.depart[0] - player.width / 2;
    player.y = level.depart[1] - player.height / 2;
    player.vx = player.vy = 0;
    player.speed = normalSpeed;
    player.facingLeft = false;
    player.isMoving = false;
    player.idleTicks = 0;
    nudgeOutOfObstacles(player);
    updateCamera(1);
    dog = new Dog();
    rules().init();
    isPlaying = shouldStart;
}

// ---------- Bandeau et messages, mis à jour à chaque image ----------
function updateInterface() {
    setText('hud-score', String(score));
    setText('hud-goal', '/ ' + targetScore);
    setText('hud-score-label', { course: 'Points', canetons: 'Au nid', lanternes: 'Rentrés' }[level.regle]);
    setText('hud-timer', formatTime(Math.floor(elapsedTime / 100) / 10));
    setText('hud-level', level.nom);
    const chip = rules().chip();
    showElement('hud-extra', !!chip);
    if (chip) {
        setText('hud-extra-label', chip.label);
        setText('hud-extra-value', chip.value);
    }
    const painting = !!scenePainter;
    showElement('loading', painting && isCountingDown);
    if (painting) setText('loading-value', Math.round(sceneProgress * 100) + ' %');

    showElement('banner', !painting && (isCountingDown || gameWon) && !victoryScreenShown && !isPaused);
    if (isCountingDown) {
        setText('banner-big', String(countdown));
        setText('banner-text', level.consigne);
    } else if (gameWon) {
        setText('banner-big', 'Bravo !');
        setText('banner-text', level.regle === 'lanternes' ? 'Tout le monde est rentré : le jour se lève…' : 'Tout le monde est bien rentré !');
    }
    const visible = hudMessage.timer > 0 && !isCountingDown && !gameWon && document.body.classList.contains('in-game');
    showElement('message', visible);
    if (visible) {
        setText('message', hudMessage.text);
        byId('message').style.color = hudMessage.color;
    }
}
