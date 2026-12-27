import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, fakeGamepad } from './harness.mjs';
import { playRace } from './bot.mjs';

// Règles communes et niveau 1. Les niveaux 2 et 3 sont dans niveaux.test.mjs, les vibrations dans commandes.test.mjs.

const MINUTES = 60 * 60;

test('A1 : siffler sans bouger ne fait jamais gagner', () => {
    for (let seed = 1; seed <= 12; seed++) {
        const g = createGame({ seed });
        g.start();
        g.run(`for (let i = 0; i < ${15 * MINUTES}; i++) { if (i % 30 === 0 && !dog.herdTarget) whistleDog(); update(); }`);
        assert.equal(g.run('gameWon'), false, `graine ${seed}`);
        assert.equal(g.run('score'), 0, `graine ${seed}`);
    }
});

test('A1/A2 : rester immobile contre le poulailler ne rapporte rien', () => {
    for (let seed = 1; seed <= 12; seed++) {
        const g = createGame({ seed });
        g.start();
        g.run('player.x = coop.x + coop.width / 2 - 24; player.y = coop.y + coop.height - 20;');
        g.run('nudgeOutOfObstacles(player)');
        g.run(`for (let i = 0; i < ${15 * MINUTES}; i++) { if (i % 30 === 0 && !dog.herdTarget) whistleDog(); update(); }`);
        assert.equal(g.run('gameWon'), false, `graine ${seed}`);
        assert.ok(g.run('score') <= 4, `graine ${seed} : ${g.run('score')} points sans bouger`);
    }
});

test("A2 : l'aboiement du chien fait fuir le renard sans donner de point", () => {
    const g = createGame({ seed: 3 });
    g.start();
    g.run(`foxes = [new Fox()]; foxes[0].x = dog.x + 60; foxes[0].y = dog.y; player.x -= 0; dog.barkCooldown = 0;`);
    g.run('player.x = dog.x - 300; nudgeOutOfObstacles(player); dog.update();');
    assert.equal(g.run('foxes[0].state'), 'fleeing');
    assert.equal(g.run('score'), 0);
});

test('A2 : Manon qui court vers un renard gagne 1 point', () => {
    const g = createGame({ seed: 3 });
    g.start();
    g.run(`dog.barkCooldown = 9999; foxes = [new Fox()]; foxes[0].x = player.x + 10; foxes[0].y = player.y; keys['ArrowRight'] = true; update();`);
    assert.equal(g.run('foxes[0].state'), 'fleeing');
    assert.equal(g.run('score'), 1);
});

test('A1 : le chien garde un animal, Manon le touche, il est raccompagné et compté', () => {
    const g = createGame({ seed: 5 });
    g.start();
    g.run('whistleDog()');
    for (let i = 0; i < 3000 && !g.run('animals.some(a => a.guarded)'); i++) g.step();
    assert.ok(g.run('animals.some(a => a.guarded)'), 'le chien rejoint et garde un animal');
    const before = g.run('({ x: dog.herdTarget.x, y: dog.herdTarget.y })');
    g.step(300);
    assert.deepEqual(g.run('({ x: dog.herdTarget.x, y: dog.herdTarget.y })'), before, "l'animal gardé attend");
    g.run('foxes = []; player.x = dog.herdTarget.x; player.y = dog.herdTarget.y;');
    g.step();
    assert.equal(g.run('dog.herdTarget.herded'), true);
    assert.equal(g.run('carriedAnimal'), null);
    for (let i = 0; i < 4000 && g.run('dog.herdTarget'); i++) g.step();
    assert.ok(g.run('animals.filter(a => a.captured).length') >= 1);
});

test('A3/A4 : à la victoire, le score est figé et le record enregistré une seule fois, tout de suite', () => {
    const storage = {};
    const g = createGame({ seed: 2, storage });
    g.start();
    g.step(120);
    g.run('addScore(30, 0, 0)');
    assert.equal(g.run('gameWon'), true);
    const saved = () => Object.entries(storage).filter(([k]) => /Scores/.test(k)).map(([, v]) => v).join('');
    const first = saved();
    assert.ok(first.includes('"time"'), 'enregistré sans attendre');
    const time = g.run('elapsedTime');
    g.run(`foxes.push(new Fox()); keys['ArrowLeft'] = true;`);
    const pos = g.run('player.x');
    g.step(900);
    g.run('addScore(10, 0, 0)');
    assert.equal(g.run('score'), 30);
    assert.equal(g.run('elapsedTime'), time);
    assert.equal(g.run('player.x'), pos);
    assert.equal(saved(), first);
});

test("A5 : même partie à 30, 60, 144 Hz et avec des à-coups", () => {
    const runAt = frames => {
        const g = createGame({ seed: 9 });
        g.start();
        g.run(`keys['ArrowRight'] = true; lastFrameTime = 0; stepAccumulator = 0;`);
        let t = 0;
        for (const dt of frames) { t += dt; g.run(`advanceSimulation(${t})`); }
        return g.run('({ playTicks, x: Math.round(player.x * 1000), n: animals.length, ax: Math.round(animals[0].x * 1000) })');
    };
    const ref = runAt(Array(600).fill(1000 / 60));
    assert.equal(ref.playTicks, 600);
    assert.deepEqual(runAt(Array(300).fill(1000 / 30)), ref);
    assert.deepEqual(runAt(Array(1440).fill(1000 / 144)), ref);
    assert.deepEqual(runAt(Array(100).fill([30, 70, 5, 8, 47, 40]).flat().slice(0, 300)), ref);
});

test('A6 : la pause gèle temps, bonus, poule dorée, messages et météo', () => {
    const g = createGame({ seed: 4 });
    g.start();
    g.run(`powerups = [new PowerUp()]; animals.push(new Animal('golden')); speedBoostTimer = 200; showHudMessage('essai');`);
    g.step(5);
    g.press('KeyP');
    const snap = () => g.run(`JSON.stringify([playTicks, elapsedTime, powerups.map(p => p.life), animals.map(a => [a.x, a.y, a.lifeTime]), speedBoostTimer, hudMessage.timer, ambientTicks, player.x, player.y, dog.x])`);
    const before = snap();
    g.press('ArrowRight');
    g.step(1200);
    assert.equal(snap(), before);
    g.release('ArrowRight');
    g.press('KeyP');
    g.step(1);
    assert.notEqual(snap(), before);
});

test("A6 : quitter la fenêtre met en pause et relâche les touches, y compris pendant le compte à rebours", () => {
    const g = createGame({ seed: 4 });
    g.run('assetsReady = true; startCountdown()');
    g.press('ArrowRight');
    g.fire('blur');
    assert.equal(g.run('isPaused'), true);
    assert.equal(g.run(`!!keys['ArrowRight']`), false);
    const c = g.run('countdown');
    g.step(600);
    assert.equal(g.run('countdown'), c);
});

test('A6 : Start à la manette met en pause sans faire bouger Manon ; maintenir P ne fait pas clignoter la pause', () => {
    const pad = fakeGamepad();
    const g = createGame({ seed: 4, gamepads: [pad] });
    g.start();
    g.step(2);
    pad.axes[0] = 1;
    pad.buttons[9] = { pressed: true, value: 1 };
    const x = g.run('player.x');
    g.step(30);
    assert.equal(g.run('isPaused'), true);
    assert.equal(g.run('player.x'), x);
    g.fire('keydown', { code: 'KeyP', repeat: true });
    assert.equal(g.run('isPaused'), true);
});

test('A7 : le chien ne traverse jamais la rivière hors des ponts', () => {
    for (let seed = 1; seed <= 8; seed++) {
        const g = createGame({ seed });
        g.start();
        const bad = g.run(`(() => {
            let bad = 0;
            for (let i = 0; i < 9000; i++) {
                if (i % 1500 === 0) { player.x = i % 3000 ? 800 : 300; player.y = i % 3000 ? 1080 : 600; nudgeOutOfObstacles(player); }
                if (i % 400 === 200) whistleDog();
                gameWon = false; foxes = []; update();
                if (collidesWithEnvironment(dog.x, dog.y, dog.width, dog.height)) bad++;
            }
            return bad;
        })()`);
        assert.equal(bad, 0, `graine ${seed}`);
        assert.ok(g.run('Math.hypot(dog.x - player.x, dog.y - player.y)') < 1600);
    }
});

test('Niveau 1 : gagnable par un joueur simulé', () => {
    for (let seed = 1; seed <= 6; seed++) {
        const g = createGame({ seed });
        g.start();
        const r = playRace(g, 10 * MINUTES);
        assert.ok(r.won, `graine ${seed} : ${JSON.stringify(r)}`);
    }
});

test('Stockage du navigateur refusé : la partie fonctionne quand même', () => {
    const storage = new Proxy({}, { get() { throw new Error('refusé'); }, set() { throw new Error('refusé'); }, has() { throw new Error('refusé'); } });
    const g = createGame({ seed: 1, storage });
    g.start();
    g.run('addScore(30, 0, 0)');
    g.step(200);
    assert.equal(g.run('victoryScreenShown'), true);
});