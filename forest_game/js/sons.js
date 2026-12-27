// Sons

const dogBarkAudio = new Audio('dog_bark.wav');
const chickenAudio = new Audio('poule.wav');

// Rien ne joue quand le son est coupé dans les réglages
function soundReady() {
    if (!settings.son) return false;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return true;
}

// Une petite suite de notes : [fréquence, départ, durée]
function playNotes(notes, type = 'triangle', volume = 0.07) {
    if (!soundReady()) return;
    const now = audioCtx.currentTime;
    for (const [frequency, start, length] of notes) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(frequency, now + start);
        gain.gain.setValueAtTime(volume, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + length);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + start);
        osc.stop(now + start + length);
    }
}
const playLanternSound = () => playNotes([[659, 0, 0.5], [988, 0.09, 0.7], [1319, 0.18, 0.9]], 'sine');
const playVictorySound = () => playNotes([[523, 0, 0.25], [659, 0.13, 0.25], [784, 0.26, 0.25], [1047, 0.4, 0.8]]);
const playDuckSound = () => playNotes([[1250, 0, 0.07], [1500, 0.09, 0.08]], 'square', 0.025);

// Sound effects
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playCaptureSound() {
    if (!soundReady()) return;
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(1046.5, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.1);
}

function playFoxSound() {
    if (!soundReady()) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.3);
}

function playGoldenSound() {
    if (!soundReady()) return;
    for (let i = 0; i < 3; i++) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.frequency.setValueAtTime(800 + i * 200, audioCtx.currentTime + i * 0.05);
        osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.2 + i * 0.05);
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.2 + i * 0.05);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + i * 0.05); osc.stop(audioCtx.currentTime + 0.2 + i * 0.05);
    }
}

function playBarkSound() {
    if (!soundReady()) return;
    const sound = dogBarkAudio.cloneNode();
    sound.volume = 0.3;
    sound.play().catch(() => { /* lecture refusée par le navigateur : sans gravité */ });
}

function playWhistleSound() {
    if (!soundReady()) return;
    const now = audioCtx.currentTime;
    [0, 0.14].forEach((offset, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 1400 : 1900, now + offset);
        osc.frequency.exponentialRampToValueAtTime(i === 0 ? 1900 : 1500, now + offset + 0.11);
        gain.gain.setValueAtTime(0.06, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.008, now + offset + 0.12);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.13);
    });
}

function playChickenSound() {
    if (!soundReady()) return;
    const sound = chickenAudio.cloneNode();
    sound.volume = 0.35;
    sound.play().catch(() => { /* lecture refusée par le navigateur : sans gravité */ });
}

function playCountdownSound(isGo = false) {
    if (!soundReady()) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.2);
}
