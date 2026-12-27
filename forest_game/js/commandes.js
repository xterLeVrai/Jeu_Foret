// Pause, clavier, manette et écran tactile

// Pause : toute la simulation s'arrête (temps, bonus, messages, météo)
function setPaused(paused) {
    if (gameWon || (!isPlaying && !isCountingDown)) return;
    if (paused && !isPaused) stopVibrations();
    isPaused = paused;
    releaseAllInputs();
    showPauseScreen();
}
function togglePause() {
    setPaused(!isPaused);
}

// Quand on quitte la fenêtre, aucune touche ne doit rester enfoncée
function releaseAllInputs() {
    keys = {};
    gamepadState = {};
    resetTouchVector();
}
window.addEventListener('blur', () => { releaseAllInputs(); setPaused(true); });
document.addEventListener('visibilitychange', () => {
    if (document.hidden) { releaseAllInputs(); setPaused(true); }
});

window.addEventListener('keydown', (e) => {
    const isTyping = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;
    keys[e.code] = true;
    if (e.code === 'KeyP' || e.code === 'Escape') {
        if (!e.repeat) togglePause();
    } else if (e.code === 'KeyM') {
        if (!e.repeat) toggleSetting('son');
    } else if (isPlaying && !isPaused && !gameWon) {
        // En jeu, ni défilement de la page ni bouton actionné par mégarde
        if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
        if ((e.code === 'KeyE' || e.code === 'Space') && !e.repeat) whistleDog();
    }
});
window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Direction progressive : zone morte, puis vitesse proportionnelle jusqu'au bout de la course
const STICK_DEAD_ZONE = 0.2;
function analogVector(x, y) {
    const mag = Math.hypot(x, y);
    if (mag <= STICK_DEAD_ZONE) return { x: 0, y: 0 };
    const k = Math.min(1, (mag - STICK_DEAD_ZONE) / (0.95 - STICK_DEAD_ZONE)) / mag;
    return { x: x * k, y: y * k };
}

// Direction demandée, longueur 0 à 1 : clavier, puis croix, stick et joystick tactile
function readDirection() {
    const on = (...codes) => codes.some(c => keys[c] || gamepadState[c]);
    const x = (on('ArrowRight', 'KeyD') ? 1 : 0) - (on('ArrowLeft', 'KeyA', 'KeyQ') ? 1 : 0);
    const y = (on('ArrowDown', 'KeyS') ? 1 : 0) - (on('ArrowUp', 'KeyW', 'KeyZ') ? 1 : 0);
    if (x || y) return x && y ? { x: x / Math.SQRT2, y: y / Math.SQRT2 } : { x, y };
    if (gamepadState.stick && (gamepadState.stick.x || gamepadState.stick.y)) return gamepadState.stick;
    return analogVector(touchVector.x, touchVector.y);
}

// --- Manette ---
const gamepadPrev = {};
function getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    // Ne pas supposer que la manette est à l'index 0 (d'autres périphériques peuvent l'occuper)
    for (const gp of navigator.getGamepads()) if (gp && gp.connected) return gp;
    return null;
}
window.addEventListener('gamepadconnected', () => {
    showHudMessage('🎮 Manette connectée : B, X ou Y pour siffler, Start pour la pause', '#a8e6cf');
});

function handleGamepad() {
    const gp = getActiveGamepad();
    if (!gp) {
        gamepadState = {};
        for (const k of Object.keys(gamepadPrev)) delete gamepadPrev[k];
        return;
    }
    const axes = gp.axes || [];
    const btn = (...list) => list.some(i => !!(gp.buttons && gp.buttons[i] && gp.buttons[i].pressed));
    const pushed = (name, down) => {
        const first = down && !gamepadPrev[name];
        gamepadPrev[name] = down;
        return first;
    };
    gamepadState = {
        ArrowLeft: btn(14), ArrowRight: btn(15), ArrowUp: btn(12), ArrowDown: btn(13),
        stick: analogVector(axes[0] || 0, axes[1] || 0)
    };
    const inMenu = !isPlaying && !isCountingDown && !gameWon;

    // Menu : croix ou stick pour choisir le niveau, A pour jouer
    const left = pushed('left', btn(14) || axes[0] < -0.6), right = pushed('right', btn(15) || axes[0] > 0.6);
    if (inMenu && (left || right)) selectLevel(clampTo(level.id + (right ? 1 : -1), 1, LEVELS.length));
    const a = pushed('a', btn(0)), whistle = pushed('whistle', btn(1, 2, 3)), start = pushed('start', btn(9, 8));
    if (a || start) {
        if (inMenu) startGame();
        else if (gameWon && victoryScreenShown) startCountdown();
        else if (start) togglePause();
        else if (isPaused) setPaused(false);
    }
    // Sifflet en jeu ; sur l'écran de victoire, le même bouton ramène au menu
    if (whistle) {
        if (gameWon && victoryScreenShown) returnToMenu();
        else whistleDog();
    }
}

// --- Commandes tactiles : joystick, sifflet, pause (placés hors de la carte) ---
const joystickEl = document.getElementById('joystick');
const joystickKnobEl = document.getElementById('joystick-knob');
const touchVector = { x: 0, y: 0, id: null };

function setKnobOffset(dx, dy) {
    joystickKnobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
function resetTouchVector() {
    touchVector.x = 0;
    touchVector.y = 0;
    touchVector.id = null;
    setKnobOffset(0, 0);
}
function updateTouchVector(e) {
    const rect = joystickEl.getBoundingClientRect();
    const radius = rect.width * 0.34;
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const k = Math.min(1, radius / (Math.hypot(dx, dy) || 1));
    dx *= k;
    dy *= k;
    touchVector.x = dx / radius;
    touchVector.y = dy / radius;
    setKnobOffset(dx, dy);
}
joystickEl.addEventListener('pointerdown', (e) => {
    if (touchVector.id !== null) return;
    touchVector.id = e.pointerId;
    try { joystickEl.setPointerCapture(e.pointerId); } catch (err) { /* capture facultative */ }
    updateTouchVector(e);
    e.preventDefault();
});
joystickEl.addEventListener('pointermove', (e) => {
    if (e.pointerId === touchVector.id) updateTouchVector(e);
});
for (const type of ['pointerup', 'pointercancel']) {
    joystickEl.addEventListener(type, (e) => {
        if (e.pointerId === touchVector.id) resetTouchVector();
    });
}
document.getElementById('touch-whistle-btn').addEventListener('click', () => whistleDog());

// Les commandes tactiles apparaissent sur un écran tactile, ou au premier toucher réel
if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch-device');
window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || document.body.classList.contains('touch-device')) return;
    document.body.classList.add('touch-device');
    layoutView();
}, { passive: true });
