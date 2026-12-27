// Banc d'essai : charge les vrais scripts du jeu (dans l'ordre de index.html) avec un navigateur factice.
// Aucun rendu : seules les règles, le monde et les commandes sont exécutés.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const GAME_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'forest_game');

export function gameScripts() {
    const html = readFileSync(path.join(GAME_DIR, 'index.html'), 'utf8');
    return [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
}

let compiled = null;
function compile() {
    if (compiled) return compiled;
    const source = gameScripts().map(f => readFileSync(path.join(GAME_DIR, f), 'utf8')).join('\n;\n');
    const names = ['window', 'document', 'navigator', 'localStorage', 'Image', 'Audio', 'Math', 'performance',
        'requestAnimationFrame', 'setTimeout', 'clearTimeout', 'confirm', 'location', 'addEventListener'];
    compiled = new Function('env', `const {${names.join(',')}} = env;\n${source}\n;return code => eval(code);`);
    return compiled;
}

export function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Objet « absorbant » : toute propriété ou tout appel renvoie l'objet lui-même.
function sink() {
    const target = function () {};
    const proxy = new Proxy(target, {
        get(t, key) {
            if (key === Symbol.toPrimitive) return () => 0;
            if (key === Symbol.iterator) return function* () {};
            if (key === 'then') return undefined;
            if (key === 'length' || key === 'width' || key === 'height') return 0;
            return proxy;
        },
        set: () => true,
        apply: () => proxy,
        construct: () => proxy
    });
    return proxy;
}

function fakeElement(id) {
    const classes = new Set();
    const listeners = {};
    const ctx = sink();
    return {
        id, listeners, style: {}, dataset: {}, children: [], textContent: '', innerText: '', innerHTML: '',
        value: '', checked: false, disabled: false, tagName: 'DIV', width: 800, height: 600, offsetWidth: 800,
        classList: {
            add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
            toggle: (c, on) => { const v = on === undefined ? !classes.has(c) : !!on; v ? classes.add(c) : classes.delete(c); return v; }
        },
        addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
        setAttribute() {}, removeAttribute() {}, getAttribute: () => null, focus() {}, blur() {},
        append() {}, appendChild() {}, replaceChildren() {}, querySelector: () => null, querySelectorAll: () => [],
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
        setPointerCapture() {}, getContext: () => ctx
    };
}

/** Crée une partie isolée. options : seed, storage (objet clé/valeur), gamepads (tableau modifiable). */
export function createGame(options = {}) {
    const elements = new Map();
    const listeners = {};
    const storage = options.storage || {};
    const gamepads = options.gamepads || [];
    const vibrations = [];
    let now = 0;
    if (options.touch) options.userActivation = options.userActivation ?? { hasBeenActive: true };
    const listen = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
    const body = fakeElement('body');
    const document = {
        body, hidden: false, documentElement: fakeElement('html'),
        getElementById: id => { if (!elements.has(id)) elements.set(id, fakeElement(id)); return elements.get(id); },
        createElement: tag => fakeElement(tag), querySelector: () => null, querySelectorAll: () => [],
        addEventListener: listen
    };
    class FakeImage {
        constructor() { this.complete = true; this.naturalWidth = 24; this.width = 24; this.height = 24; }
        addEventListener() {}
    }
    class FakeAudio { cloneNode() { return new FakeAudio(); } play() { return Promise.resolve(); } pause() {} }
    const math = Object.create(Math, { random: { value: seededRandom(options.seed ?? 1) } });
    const window = {
        AudioContext: sink(), devicePixelRatio: 1, innerWidth: 1280, innerHeight: 900,
        addEventListener: listen, matchMedia: () => ({ matches: false, addEventListener() {} })
    };
    const env = {
        window, document, math, Math: math, Image: FakeImage, Audio: FakeAudio,
        navigator: { userActivation: options.userActivation, getGamepads: () => gamepads, vibrate: p => { vibrations.push(p); return true; } },
        localStorage: {
            getItem: k => (k in storage ? storage[k] : null),
            setItem: (k, v) => { storage[k] = String(v); }, removeItem: k => { delete storage[k]; }
        },
        performance: { now: () => now }, requestAnimationFrame: () => 0,
        setTimeout: () => 0, clearTimeout: () => {}, confirm: () => true,
        location: { hash: '', search: '' }, addEventListener: listen
    };
    const run = compile()(env);
    const fire = (type, event = {}) => (listeners[type] || []).forEach(fn => fn({ preventDefault() {}, target: null, repeat: false, ...event }));
    return {
        run, storage, gamepads, vibrations, elements, document, fire,
        press: code => fire('keydown', { code, key: code }),
        release: code => fire('keyup', { code, key: code }),
        advanceClock: ms => { now += ms; },
        /** Lance la partie et saute le compte à rebours. */
        start(setup = '') {
            run(`assetsReady = true; ${setup}; startCountdown();`);
            for (let i = 0; i < 400 && !run('isPlaying'); i++) run('update()');
            if (!run('isPlaying')) throw new Error("la partie ne démarre pas");
        },
        step(n = 1) { run(`for (let i = 0; i < ${n}; i++) update();`); }
    };
}

export function fakeGamepad(overrides = {}) {
    const effects = [];
    return {
        connected: true, id: 'Manette simulée', index: 0, axes: [0, 0, 0, 0], effects,
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
        vibrationActuator: { playEffect(type, params) { effects.push({ type, ...params }); return Promise.resolve('complete'); }, reset: () => Promise.resolve('complete') },
        ...overrides
    };
}
