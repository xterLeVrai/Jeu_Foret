// Réglages du joueur (son, vibrations, mode calme), gardés d'une partie à l'autre, et vibrations

const SETTINGS_KEY = 'forestGameSettings';
const settings = {
    son: true,
    vibrations: true,
    // Mode calme : ni secousse, ni vibration, moins de mouvements. Suit le choix du système au premier lancement.
    calme: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
};
try {
    const saved = JSON.parse(readStorage(SETTINGS_KEY) || '{}');
    for (const key of Object.keys(settings)) if (typeof saved[key] === 'boolean') settings[key] = saved[key];
} catch (e) { /* réglages illisibles : on garde ceux par défaut */ }

function toggleSetting(key) {
    settings[key] = !settings[key];
    writeStorage(SETTINGS_KEY, JSON.stringify(settings));
    if (!settings.vibrations || settings.calme) stopVibrations();
    showSettings();
    if (key === 'vibrations') vibrate('prise'); // petit essai immédiat, sauf en pause
}
// Un même réglage a plusieurs boutons (menu, pause, bandeau) : tous affichent le même état
function showSettings() {
    document.querySelectorAll('[data-setting]').forEach(button => {
        button.setAttribute('aria-pressed', String(settings[button.dataset.setting]));
    });
    document.body.classList.toggle('calme', settings.calme);
}

// Vibrations courtes et douces : durée en ms, moteur lent (strong), moteur rapide (weak), motif pour téléphone
const VIBRATIONS = {
    prise: { duration: 60, strong: 0.1, weak: 0.35, phone: 25 },
    depot: { duration: 110, strong: 0.25, weak: 0.5, phone: 40 },
    vol: { duration: 180, strong: 0.55, weak: 0.3, phone: [60, 50, 60] },
    lanterne: { duration: 200, strong: 0.15, weak: 0.45, phone: 55 },
    victoire: { duration: 380, strong: 0.4, weak: 0.6, phone: [60, 60, 60, 60, 120] }
};
// Les navigateurs n'autorisent la vibration du téléphone qu'après un premier toucher
function phoneCanVibrate() {
    return document.body.classList.contains('touch-device') && !!navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive);
}
function vibrate(kind) {
    if (!settings.vibrations || settings.calme || isPaused || document.hidden) return false;
    const v = VIBRATIONS[kind];
    const pad = getActiveGamepad();
    const motor = pad && pad.vibrationActuator;
    try {
        if (motor && motor.playEffect) {
            // Certaines manettes refusent l'effet : la promesse rejetée est ignorée
            Promise.resolve(motor.playEffect('dual-rumble', { startDelay: 0, duration: v.duration, strongMagnitude: v.strong, weakMagnitude: v.weak })).catch(() => {});
            return true;
        }
        if (!pad && phoneCanVibrate()) return navigator.vibrate(v.phone);
    } catch (e) { /* pas de vibration sur cet appareil */ }
    return false;
}
function stopVibrations() {
    try {
        const pad = getActiveGamepad();
        if (pad && pad.vibrationActuator && pad.vibrationActuator.reset) Promise.resolve(pad.vibrationActuator.reset()).catch(() => {});
        if (phoneCanVibrate()) navigator.vibrate(0);
    } catch (e) { /* rien à arrêter */ }
}
