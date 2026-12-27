import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, fakeGamepad } from './harness.mjs';

// Partie avec manette simulée, sans renard ni effet déjà enregistré
function withPad(level = 1, overrides = {}, options = {}) {
    const pad = fakeGamepad(overrides);
    const g = createGame({ seed: 7, gamepads: [pad], ...options });
    g.start(`selectLevel(${level})`);
    g.run('foxes = []');
    pad.effects.length = 0;
    return { g, pad };
}
const grab = g => {
    g.run('animals.forEach(a => { a.escapeTimer = 0; }); player.x = animals[0].x; player.y = animals[0].y;');
    g.step();
    assert.ok(g.run('carriedAnimal'), 'un animal est pris');
};

test('Vibrations : prise, dépôt, vol, lanterne et victoire, toutes courtes et douces', () => {
    const { g, pad } = withPad(1);
    grab(g);
    assert.equal(pad.effects.length, 1, 'prise');
    g.run('player.x = coop.x + 20; player.y = coop.y + 20;');
    g.step();
    assert.equal(pad.effects.length, 2, 'dépôt');
    g.run('foxes = [new Fox()]; foxes[0].entering = false; foxes[0].steal();');
    assert.equal(pad.effects.length, 3, 'vol');
    g.run('foxes = []; addScore(30, 0, 0)');
    assert.equal(pad.effects.length, 4, 'victoire');
    const night = withPad(3);
    night.g.run('player.x = lanterns[0].x - 24; player.y = lanterns[0].y + 6;');
    night.g.step();
    assert.ok(night.pad.effects.length >= 1, 'lanterne');
    for (const e of [...pad.effects, ...night.pad.effects]) {
        assert.equal(e.type, 'dual-rumble');
        assert.ok(e.duration > 0 && e.duration <= 400, `durée ${e.duration}`);
        assert.ok(e.strongMagnitude <= 0.6 && e.weakMagnitude <= 0.6, 'intensité douce');
    }
});

test('Vibrations : niveau 2, prise d’un caneton et dépôt au nid', () => {
    const { g, pad } = withPad(2);
    g.run('player.x = ducklings[0].x - 14; player.y = ducklings[0].y - 28;');
    g.step();
    assert.equal(pad.effects.length, 1);
    g.run('player.x = coop.x + 20; player.y = coop.y + 20;');
    g.step();
    assert.equal(pad.effects.length, 2);
});

test('Vibrations : aucune en pause, réglage coupé, mode calme ou page cachée', () => {
    const { g, pad } = withPad(1);
    g.run('setPaused(true)');
    assert.equal(g.run(`vibrate('prise')`), false);
    g.run(`toggleSetting('vibrations'); toggleSetting('vibrations')`);
    assert.equal(pad.effects.length, 0, 'même en changeant le réglage pendant la pause');
    g.run(`setPaused(false); toggleSetting('vibrations')`);
    grab(g);
    assert.equal(pad.effects.length, 0, 'réglage coupé');
    g.run(`toggleSetting('vibrations')`);
    pad.effects.length = 0;
    g.run(`toggleSetting('calme'); vibrate('depot')`);
    assert.equal(pad.effects.length, 0, 'mode calme');
    g.run(`toggleSetting('calme')`);
    g.document.hidden = true;
    g.run(`vibrate('depot')`);
    assert.equal(pad.effects.length, 0, 'page cachée');
    g.document.hidden = false;
    g.run(`vibrate('depot')`);
    assert.equal(pad.effects.length, 1);
});

test('Vibrations : repli silencieux sans moteur, ou si la manette refuse', async () => {
    for (const vibrationActuator of [undefined, null, {}, { playEffect: () => Promise.reject(new Error('non géré')) }, { playEffect() { throw new Error('non géré'); } }]) {
        const { g } = withPad(1, { vibrationActuator });
        grab(g);
        g.step(10);
        await new Promise(r => setImmediate(r));
    }
});

test('Le réglage des vibrations est retenu d’une partie à l’autre', () => {
    const storage = {};
    createGame({ storage }).run(`toggleSetting('vibrations')`);
    assert.equal(createGame({ storage }).run('settings.vibrations'), false);
});

test('Téléphone : vibration après un premier toucher seulement, avec le même réglage', () => {
    const activation = { hasBeenActive: false };
    const g = createGame({ seed: 7, userActivation: activation });
    g.start();
    g.document.body.classList.add('touch-device');
    g.run(`vibrate('prise')`);
    assert.equal(g.vibrations.length, 0);
    activation.hasBeenActive = true;
    g.run(`vibrate('prise')`);
    assert.equal(g.vibrations.length, 1);
    g.run(`toggleSetting('vibrations')`);
    const n = g.vibrations.length;
    g.run(`vibrate('prise')`);
    assert.equal(g.vibrations.length, n);
});

test('Manette : le stick est progressif et ignore les petits tremblements', () => {
    const run = axis => {
        const { g, pad } = withPad(1);
        g.run('dog.barkCooldown = 9999');
        pad.axes[0] = axis;
        const x = g.run('player.x');
        g.step(10);
        return g.run('player.x') - x;
    };
    assert.equal(run(0.12), 0);
    const half = run(0.55), full = run(1);
    assert.ok(half > 0 && half < full * 0.8, `${half} / ${full}`);
});

test('La diagonale n’est pas plus rapide que la ligne droite', () => {
    const dist = codes => {
        const g = createGame({ seed: 7 });
        g.start();
        g.run('foxes = []');
        codes.forEach(c => g.press(c));
        const p = g.run('[player.x, player.y]');
        g.step(8);
        const q = g.run('[player.x, player.y]');
        return Math.hypot(q[0] - p[0], q[1] - p[1]);
    };
    const straight = dist(['ArrowRight']), diagonal = dist(['ArrowRight', 'ArrowDown']);
    assert.ok(straight > 0);
    assert.ok(Math.abs(diagonal - straight) < 0.5, `${diagonal} / ${straight}`);
});
