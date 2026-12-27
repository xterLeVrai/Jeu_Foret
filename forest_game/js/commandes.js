// Pause, clavier, manette et écran tactile

// Pause : toute la simulation s'arrête (temps, bonus, messages, météo)
function setPaused(paused) {
    if (gameWon || (!isPlaying && !isCountingDown)) return;
    isPaused = paused;
    releaseAllInputs();
}
function togglePause() {
    setPaused(!isPaused);
}

// Quand on quitte la fenêtre, aucune touche ne doit rester enfoncée
function releaseAllInputs() {
    keys = {};
    gamepadState = {};
    if (typeof resetTouchVector === 'function') resetTouchVector();
}
window.addEventListener('blur', () => { releaseAllInputs(); setPaused(true); });
document.addEventListener('visibilitychange', () => {
    if (document.hidden) { releaseAllInputs(); setPaused(true); }
});

// Input handling
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    const isTyping = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (e.code === 'KeyP' || e.code === 'Escape') {
        if (!e.repeat) togglePause();
    } else if ((e.code === 'KeyE' || e.code === 'Space') && !isTyping) {
        if (isPlaying && !isPaused) e.preventDefault();
        if (!e.repeat) whistleDog();
    }
});
window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Gamepad Support
const gamepadPrev = { a: false, start: false, whistle: false };
function getActiveGamepad() {
    if (!navigator.getGamepads) return null;
    const gamepads = navigator.getGamepads();
    // Ne pas supposer que la manette est à l'index 0 (d'autres périphériques peuvent l'occuper)
    for (const gp of gamepads) {
        if (gp && gp.connected) return gp;
    }
    return null;
}
window.addEventListener('gamepadconnected', () => {
    showHudMessage('🎮 Manette connectée : Stick/Croix = déplacer, B/X/Y = siffler, Start = pause', '#a8e6cf');
});

function handleGamepad() {
    const gp = getActiveGamepad();
    if (!gp) {
        gamepadState = {};
        gamepadPrev.a = false;
        gamepadPrev.start = false;
        gamepadPrev.whistle = false;
        return;
    }

    const threshold = 0.25;
    const axes = gp.axes || [];
    const btn = (i) => !!(gp.buttons && gp.buttons[i] && gp.buttons[i].pressed);

    gamepadState['ArrowLeft'] = (axes[0] || 0) < -threshold || btn(14);
    gamepadState['ArrowRight'] = (axes[0] || 0) > threshold || btn(15);
    gamepadState['ArrowUp'] = (axes[1] || 0) < -threshold || btn(12);
    gamepadState['ArrowDown'] = (axes[1] || 0) > threshold || btn(13);

    // Bouton A / Croix : valider / rejouer (sur front montant)
    const aPressed = btn(0);
    if (aPressed && !gamepadPrev.a) {
        if (!isPlaying && !gameWon && !isCountingDown) {
            const input = document.getElementById('player-name-input');
            if (input && input.value.trim() === '') input.value = playerName || 'Joueur';
            startGame();
        } else if (gameWon && victoryScreenShown) {
            startCountdown();
        }
    }
    gamepadPrev.a = aPressed;

    // Start ou Select : pause / reprendre (sur front montant)
    const startPressed = btn(9) || btn(8);
    const pausePressedNow = startPressed && !gamepadPrev.start;
    gamepadPrev.start = startPressed;
    if (pausePressedNow) togglePause();

    // B / X / Y : sifflet pour envoyer le chien chercher un animal (sur front montant)
    const whistlePressed = btn(1) || btn(2) || btn(3);
    if (whistlePressed && !gamepadPrev.whistle) whistleDog();
    gamepadPrev.whistle = whistlePressed;
}

// --- Touch controls (virtual joystick + pause button) ---
const joystickEl = document.getElementById('joystick');
const joystickKnobEl = document.getElementById('joystick-knob');
const touchPauseBtnEl = document.getElementById('touch-pause-btn');
const touchVector = { x: 0, y: 0, active: false, id: null };
let resetTouchVector = null;

if (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window)) {
    document.body.classList.add('touch-device');
}
// Filet de sécurité : afficher les contrôles tactiles dès le premier toucher réel
window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') document.body.classList.add('touch-device');
}, { passive: true });

if (joystickEl && joystickKnobEl) {
    const JOYSTICK_RADIUS = 36; // px, doit rester cohérent avec la taille du knob en CSS
    const JOYSTICK_DEAD_ZONE = 0.18;

    function setKnobOffset(dx, dy) {
        joystickKnobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    }

    function updateTouchVector(e) {
        const rect = joystickEl.getBoundingClientRect();
        let dx = e.clientX - (rect.left + rect.width / 2);
        let dy = e.clientY - (rect.top + rect.height / 2);
        const len = Math.hypot(dx, dy);
        if (len > JOYSTICK_RADIUS) {
            dx = dx / len * JOYSTICK_RADIUS;
            dy = dy / len * JOYSTICK_RADIUS;
        }
        touchVector.x = dx / JOYSTICK_RADIUS;
        touchVector.y = dy / JOYSTICK_RADIUS;
        touchVector.active = Math.hypot(touchVector.x, touchVector.y) > JOYSTICK_DEAD_ZONE;
        setKnobOffset(dx, dy);
    }

    resetTouchVector = function () {
        touchVector.x = 0;
        touchVector.y = 0;
        touchVector.active = false;
        touchVector.id = null;
        setKnobOffset(0, 0);
    };

    joystickEl.addEventListener('pointerdown', (e) => {
        if (touchVector.id !== null) return;
        touchVector.id = e.pointerId;
        try { joystickEl.setPointerCapture(e.pointerId); } catch (err) { /* capture optionnelle */ }
        updateTouchVector(e);
        e.preventDefault();
    });
    joystickEl.addEventListener('pointermove', (e) => {
        if (e.pointerId === touchVector.id) updateTouchVector(e);
    });
    joystickEl.addEventListener('pointerup', (e) => {
        if (e.pointerId === touchVector.id) resetTouchVector();
    });
    joystickEl.addEventListener('pointercancel', (e) => {
        if (e.pointerId === touchVector.id) resetTouchVector();
    });
}

if (touchPauseBtnEl) {
    touchPauseBtnEl.addEventListener('click', () => togglePause());
}
const touchWhistleBtnEl = document.getElementById('touch-whistle-btn');
if (touchWhistleBtnEl) {
    touchWhistleBtnEl.addEventListener('click', () => whistleDog());
}
