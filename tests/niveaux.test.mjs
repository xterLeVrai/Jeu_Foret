import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './harness.mjs';
import { playDucklings, playLanterns } from './bot.mjs';

const MINUTES = 60 * 60;
const begin = (id, seed = 1, options = {}) => {
    const g = createGame({ seed, ...options });
    g.start(`selectLevel(${id})`);
    return g;
};

test('Les trois niveaux : départ, refuge, ponts, cachettes et lanternes reliés par un chemin praticable', () => {
    for (const id of [1, 2, 3]) {
        const g = begin(id);
        const bad = g.run(`(() => {
            const bad = [];
            const from = { x: player.x + 24, y: player.y + 24 };
            const reach = (name, x, y, tolerance) => {
                const p = findNavPath(from.x, from.y, x, y), end = p[p.length - 1];
                if (!end || Math.hypot(end.x - x, end.y - y) > tolerance) bad.push(name + ' ' + x + ',' + y + ' -> ' + (end ? Math.round(end.x) + ',' + Math.round(end.y) : 'rien'));
                let prev = from;
                for (const q of p) { if (!isLineClear(prev.x - 24, prev.y - 24, q.x - 24, q.y - 24, 48, 48)) bad.push(name + ' : passage bouché'); prev = q; }
            };
            if (collidesWithEnvironment(player.x, player.y, player.width, player.height)) bad.push('départ dans un obstacle');
            reach('refuge', coop.x + coop.width / 2, coop.y + coop.height / 2, 60);
            level.ponts.forEach(([x, y, w, h, vertical]) => {
                reach('pont', x + w / 2, y + h / 2, 40);
                if (vertical) { reach('pont nord', x + w / 2, y - 30, 50); reach('pont sud', x + w / 2, y + h + 30, 60); }
            });
            (level.cachettes || []).forEach(([x, y]) => reach('cachette', x, y, 40));
            (level.lanternes || []).forEach(([x, y]) => reach('lanterne', x, y + 34, 50));
            return bad;
        })()`);
        assert.deepEqual(bad, [], `niveau ${id}`);
    }
});

test('Niveau 2 : gagnable par un joueur simulé, trois canetons au plus dans la file', () => {
    for (let seed = 1; seed <= 6; seed++) {
        const r = playDucklings(begin(2, seed), 10 * MINUTES);
        assert.ok(r.won, `graine ${seed} : ${JSON.stringify(r)}`);
        assert.equal(r.score, 6);
        assert.equal(r.longest, 3);
    }
});

test('Niveau 2 : les retours partiels comptent, un caneton à la fois', () => {
    const r = playDucklings(begin(2, 4), 15 * MINUTES, 1);
    assert.ok(r.won, JSON.stringify(r));
    assert.equal(r.longest, 1);
});

test('Niveau 2 : un quatrième caneton attend, sans quitter sa cachette', () => {
    const g = begin(2, 2);
    for (let i = 0; i < 4; i++) {
        g.run(`{ const d = ducklings.filter(d => d.state === 'cache')[0]; player.x = d.x - 14; player.y = d.y - 28; trail = []; }`);
        g.step();
    }
    assert.equal(g.run('line.length'), 3);
    assert.equal(g.run(`ducklings.filter(d => d.state === 'cache').length`), 3);
});

test('Niveau 2 : le renard ralentit la file mais ne la disperse pas et ne vole rien', () => {
    const g = begin(2, 3);
    g.run(`{ const d = ducklings[0]; player.x = d.x - 14; player.y = d.y - 28; }`);
    g.step(2);
    assert.equal(g.run('line.length'), 1);
    g.run(`foxes = [new Fox()]; foxes[0].entering = false; foxes[0].x = player.x + 90; foxes[0].y = player.y; dog.barkCooldown = 99999;`);
    let scared = false;
    for (let i = 0; i < 1200; i++) {
        g.step();
        scared = scared || g.run('lineScared');
        assert.equal(g.run('line.length'), 1);
        assert.equal(g.run('foxes.some(f => f.stolenData)'), false);
    }
    assert.ok(scared, 'le renard a bien inquiété la file');
    assert.equal(g.run('score'), 0);
});

test('Niveau 2 : la file ne passe jamais dans l’eau', () => {
    const g = begin(2, 5);
    g.run(`globalThis.__wet = 0; { const u = update; update = () => { u(); for (const d of line) if (level.eau(d.x + 10, d.y + 16) > 6 && !level.ponts.some(p => d.x + 10 > p[0] - 4 && d.x + 10 < p[0] + p[2] + 4 && d.y + 16 > p[1] - 4 && d.y + 16 < p[1] + p[3] + 4)) __wet++; }; }`);
    const r = playDucklings(g, 10 * MINUTES);
    assert.ok(r.won);
    assert.equal(g.run('__wet'), 0);
});

test('Niveau 3 : gagnable par un joueur simulé ; lanternes définitives et aube après six retours', () => {
    for (let seed = 1; seed <= 6; seed++) {
        const g = begin(3, seed);
        const r = playLanterns(g, 15 * MINUTES);
        assert.ok(r.won, `graine ${seed} : ${JSON.stringify(r)}`);
        assert.deepEqual([r.score, r.lit], [6, 3]);
        assert.ok(g.run('dawnLevel()') < 0.5, 'il fait encore nuit au sixième retour');
        g.step(400);
        assert.ok(g.run('dawnLevel()') > 0.95, 'le jour est levé');
        assert.equal(g.run('victoryScreenShown'), true);
    }
});

test('Niveau 3 : chaque lanterne fait sortir une poule et un lapin, une seule fois', () => {
    const g = begin(3, 2);
    assert.equal(g.run('animals.length'), 0);
    for (let i = 0; i < 3; i++) {
        g.run(`player.x = lanterns[${i}].x - 24; player.y = lanterns[${i}].y + 6; foxes = [];`);
        g.step(5);
        assert.equal(g.run('lanterns.filter(l => l.lit).length'), i + 1);
        assert.deepEqual(g.run(`['chicken', 'rabbit'].map(t => animals.filter(a => a.type === t).length + (carriedAnimal && carriedAnimal.type === t && !animals.includes(carriedAnimal) ? 1 : 0))`), [i + 1, i + 1]);
    }
    g.step(3 * MINUTES);
    assert.equal(g.run('lanterns.every(l => l.lit)'), true, 'aucune extinction');
});

test('Niveau 3 : un animal emporté par le renard revient près d’une lanterne allumée', () => {
    const g = begin(3, 6);
    g.run('player.x = lanterns[0].x - 24; player.y = lanterns[0].y + 6;');
    g.step(3);
    g.run(`carriedAnimal = null; animals.forEach(a => a.carried = false); const hen = animals.find(a => a.type === 'chicken'); deliverAnimalToCoop(hen);
        foxes = [new Fox()]; foxes[0].entering = false; foxes[0].steal();`);
    assert.equal(g.run('score'), 0);
    assert.equal(g.run('!!foxes[0].stolenData'), true);
    g.run('player.x = 60; player.y = 640; nudgeOutOfObstacles(player);');
    for (let i = 0; i < 70 * 60 && g.run('foxes.some(f => f.stolenData)'); i++) g.step();
    assert.equal(g.run('foxes.some(f => f.stolenData)'), false);
    assert.equal(g.run(`animals.filter(a => a.type === 'chicken').length`), 1, 'la poule est toujours là');
    assert.equal(g.run('animals.length'), 2);
});

test('Niveau 3 : la glace glisse un peu, mais reste maîtrisable et facultative', () => {
    const g = begin(3, 1);
    const spot = g.run(`(() => { for (let x = 300; x < 700; x += 10) for (let y = 720; y < 900; y += 10) { player.x = x; player.y = y; if (isOnIce(player) && isOnIce({ ...player, x: x + 90 }) && !collidesWithEnvironment(x, y, 48, 48) && !collidesWithEnvironment(x + 90, y, 48, 48)) return [x, y]; } })()`);
    assert.ok(spot, 'la rivière gelée est praticable');
    g.run('foxes = []');
    g.press('ArrowRight');
    let top = 0;
    for (let i = 0; i < 25; i++) { g.step(); top = Math.max(top, g.run('Math.hypot(player.vx, player.vy)')); }
    g.release('ArrowRight');
    const x = g.run('player.x');
    let ticks = 0;
    while (g.run('Math.hypot(player.vx, player.vy)') > 0 && ticks < 300) { g.step(); ticks++; }
    const slide = g.run('player.x') - x;
    assert.ok(slide > 8, `glisse perceptible : ${slide}`);
    assert.ok(slide < 80, `glisse courte : ${slide}`);
    assert.ok(ticks < 90, `arrêt en moins de 1,5 s : ${ticks} pas`);
    assert.ok(top <= g.run('player.speed') * 1.2, 'pas d’emballement');
    // Le pont évite la glace : le détour existe toujours
    assert.equal(g.run(`isOnIce({ x: level.ponts[0][0] + 28, y: level.ponts[0][1] + 50, width: 48, height: 48 })`), false);
});

test('A1/A2 sur les niveaux 2 et 3 : siffler sans bouger ou attendre au refuge ne fait pas gagner', () => {
    for (const id of [2, 3]) for (const atCoop of [false, true]) for (let seed = 1; seed <= 4; seed++) {
        const g = begin(id, seed);
        if (atCoop) g.run('player.x = coop.x + coop.width / 2 - 24; player.y = coop.y + coop.height - 20; nudgeOutOfObstacles(player);');
        g.run(`for (let i = 0; i < ${10 * MINUTES}; i++) { if (i % 30 === 0 && !dog.herdTarget) whistleDog(); update(); }`);
        assert.equal(g.run('gameWon'), false, `niveau ${id}, graine ${seed}`);
        assert.equal(g.run('score'), 0, `niveau ${id}, graine ${seed}`);
    }
});

test('Records séparés par niveau, anciens records du niveau 1 conservés', () => {
    const storage = { forestGameScores: JSON.stringify([{ name: 'Ancien', time: 12.5 }]) };
    const g = createGame({ seed: 1, storage });
    for (const [id, points] of [[2, 6], [3, 6]]) {
        g.start(`selectLevel(${id})`);
        g.step(60 * id);
        g.run(`addScore(${points}, 0, 0)`);
        assert.equal(g.run('gameWon'), true);
        g.run('returnToMenu()');
    }
    const times = k => JSON.parse(storage[k]).map(s => s.time);
    assert.deepEqual(times('forestGameScores'), [12.5]);
    assert.equal(times('forestGameScores2').length, 1);
    assert.equal(times('forestGameScores3').length, 1);
    assert.notDeepEqual(times('forestGameScores2'), times('forestGameScores3'));
});

test('Changer de niveau repart d’un état propre', () => {
    const g = begin(2, 1);
    g.run(`{ const d = ducklings[0]; player.x = d.x - 14; player.y = d.y - 28; }`);
    g.step(3);
    g.run('returnToMenu()');
    g.start('selectLevel(1)');
    assert.deepEqual(g.run('[line.length, score, targetScore, gameWon]'), [0, 0, 30, false]);
    g.run('returnToMenu()');
    g.start('selectLevel(3)');
    assert.deepEqual(g.run('[line.length, score, targetScore, lanterns.filter(l => l.lit).length, dawnLevel()]'), [0, 0, 6, 0, 0]);
});
