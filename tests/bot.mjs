// Joueur simulé : il ne touche qu'aux touches de direction et au sifflet, comme un vrai joueur.
export function installBot(game) {
    game.run(`globalThis.__bot = null`);
    return game.run(`(() => {
        const bot = { path: [], ticks: 0, stuck: 0, lastX: 0, lastY: 0, dodge: 0, dodgeX: 0, dodgeY: 0, goalX: 0, goalY: 0 };
        bot.release = () => { for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) keys[k] = false; };
        bot.goTo = (gx, gy) => {
            const cx = player.x + player.width / 2, cy = player.y + player.height / 2;
            bot.ticks++;
            if (bot.ticks % 15 === 1 || Math.hypot(gx - bot.goalX, gy - bot.goalY) > 60) {
                bot.goalX = gx; bot.goalY = gy;
                bot.path = isLineClear(player.x, player.y, gx - 24, gy - 24, 48, 48) ? [] : findNavPath(cx, cy, gx, gy);
            }
            while (bot.path.length > 1 && Math.hypot(bot.path[0].x - cx, bot.path[0].y - cy) < 16) bot.path.shift();
            let t = bot.path.length > 1 ? bot.path[0] : { x: gx, y: gy };
            let dx = t.x - cx, dy = t.y - cy;
            if (Math.hypot(player.x - bot.lastX, player.y - bot.lastY) < 0.3) bot.stuck++; else bot.stuck = 0;
            bot.lastX = player.x; bot.lastY = player.y;
            if (bot.stuck > 12) { const a = bot.ticks * 2.4; bot.dodge = 14; bot.dodgeX = Math.cos(a) * 50; bot.dodgeY = Math.sin(a) * 50; bot.stuck = 0; }
            if (bot.dodge > 0) { bot.dodge--; dx = bot.dodgeX; dy = bot.dodgeY; }
            bot.release();
            const big = Math.max(Math.abs(dx), Math.abs(dy));
            if (Math.abs(dx) > 4 && Math.abs(dx) > big * 0.35) keys[dx > 0 ? 'ArrowRight' : 'ArrowLeft'] = true;
            if (Math.abs(dy) > 4 && Math.abs(dy) > big * 0.35) keys[dy > 0 ? 'ArrowDown' : 'ArrowUp'] = true;
        };
        bot.nearest = list => {
            let best = null, bd = Infinity;
            for (const a of list) { const d = Math.hypot(a.x - player.x, a.y - player.y); if (d < bd) { bd = d; best = a; } }
            return best;
        };
        bot.play = policy => { policy(bot); update(); };
        return bot;
    })()`);
}

// Niveau 1 : attraper le plus proche, le rapporter ; siffler dès que le chien est libre.
export function playRace(game, maxTicks) {
    const bot = installBot(game);
    game.run('policy => { globalThis.__p = policy; }');
    const runner = game.run(`(bot, maxTicks, useDog) => {
        for (let i = 0; i < maxTicks && !gameWon; i++) {
            if (useDog && i % 60 === 0 && dog && !dog.herdTarget) whistleDog();
            const thief = foxes.find(f => f.stolenData);
            const guarded = animals.find(a => a.guarded);
            if (carriedAnimal) bot.goTo(coop.x + coop.width / 2, coop.y + coop.height / 2);
            else if (thief && Math.hypot(thief.x - player.x, thief.y - player.y) < 260) bot.goTo(thief.x + 25, thief.y + 25);
            else {
                const t = guarded || bot.nearest(animals.filter(a => !a.captured && !a.herded && !a.removed));
                if (t) bot.goTo(t.x + 20, t.y + 20); else bot.release();
            }
            update();
        }
        bot.release();
        return { won: gameWon, seconds: elapsedTime / 1000, score };
    }`);
    return runner(bot, maxTicks, true);
}
// Niveau 2 : rejoindre le caneton caché le plus proche ; au nid dès que la file atteint `lineSize`.
export function playDucklings(game, maxTicks, lineSize = 3) {
    const bot = installBot(game);
    return game.run(`(bot, maxTicks, lineSize) => {
        let longest = 0;
        for (let i = 0; i < maxTicks && !gameWon; i++) {
            const hidden = ducklings.filter(d => d.state === 'cache');
            if (line.length >= lineSize || !hidden.length) bot.goTo(coop.x + coop.width / 2, coop.y + coop.height / 2);
            else { const d = bot.nearest(hidden); bot.goTo(d.x + 10, d.y - 4); }
            const before = line.length, nest = ducklings.filter(d => d.state === 'nid').length;
            update();
            longest = Math.max(longest, line.length);
            const after = ducklings.filter(d => d.state === 'nid').length;
            if (after < nest) throw new Error('un caneton a quitté le nid');
            if (line.length < before && after !== nest + before) throw new Error('un caneton a quitté la file');
        }
        bot.release();
        return { won: gameWon, seconds: elapsedTime / 1000, score, longest };
    }`)(bot, maxTicks, lineSize);
}

// Niveau 3 : allumer les lanternes, puis ramener les animaux un par un.
export function playLanterns(game, maxTicks) {
    const bot = installBot(game);
    return game.run(`(bot, maxTicks) => {
        for (let i = 0; i < maxTicks && !gameWon; i++) {
            const lit = lanterns.filter(l => l.lit).length, dark = lanterns.filter(l => !l.lit);
            const thief = foxes.find(f => f.stolenData && Math.hypot(f.x - player.x, f.y - player.y) < 260);
            const free = bot.nearest(animals.filter(a => !a.captured && !a.herded && !a.carried));
            if (carriedAnimal) bot.goTo(coop.x + coop.width / 2, coop.y + coop.height / 2);
            else if (thief) bot.goTo(thief.x + 24, thief.y + 24);
            else if (dark.length) { const l = dark.sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0]; bot.goTo(l.x, l.y + 34); }
            else if (free) bot.goTo(free.x + 20, free.y + 20);
            else bot.release();
            update();
            if (lanterns.filter(l => l.lit).length < lit) throw new Error('une lanterne s’est éteinte');
        }
        bot.release();
        return { won: gameWon, seconds: elapsedTime / 1000, score, lit: lanterns.filter(l => l.lit).length };
    }`)(bot, maxTicks);
}
