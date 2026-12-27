// Niveau 2 : les canetons suivent Manon à la file, trois au maximum, jusqu'au nid

const MAX_LINE = 3;
const FOLLOW_GAP = 26;      // espace entre deux canetons, en pixels parcourus par Manon
const FIRST_FOX_TICKS = 15 * 60;
let ducklings = [];
let line = [];              // canetons qui suivent, dans l'ordre
let trail = [];             // derniers points où Manon est passée
let lineScared = false;     // un renard rôde : la file se serre et ralentit, elle ne se disperse jamais
let foxTimer = 0;
let fullLineNotice = 0;

class Duckling {
    constructor([x, y], index) {
        this.type = 'duckling';
        this.width = 20;
        this.height = 20;
        this.x = x - 10;
        this.y = y + 4;
        this.homeX = this.x;
        this.homeY = this.y;
        this.index = index;
        this.state = 'cache'; // cache -> file -> nid
        this.guarded = false; // le chien veille sur lui
        this.dx = 1;
        this.moving = false;
        this.wait = 60 + index * 40;
    }
    get captured() { return this.state !== 'cache'; }

    stepTowards(x, y, speed) {
        const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy);
        this.moving = d > 1;
        if (!this.moving) return;
        const k = Math.min(1, speed / d);
        this.x += dx * k;
        this.y += dy * k;
        if (Math.abs(dx) > 0.5) this.dx = dx;
    }
    update() {
        if (this.state === 'file') {
            // Il marche exactement dans les pas de Manon : jamais dans l'eau, jamais coincé
            const rank = line.indexOf(this), p = trailPoint((lineScared ? 15 : FOLLOW_GAP) * (rank + 1) + 4);
            this.stepTowards(p.x - 10, p.y - 18, 9);
            return;
        }
        // Petites promenades autour de la cachette ou dans la cour
        if (--this.wait <= 0) {
            this.wait = 90 + Math.random() * 120;
            const r = this.state === 'nid' ? 30 : 12;
            this.goalX = this.homeX + (Math.random() - 0.5) * r;
            this.goalY = this.homeY + (Math.random() - 0.5) * r * 0.6;
        }
        if (this.goalX !== undefined && !this.guarded) this.stepTowards(this.goalX, this.goalY, this.state === 'nid' ? 1.6 : 0.4);
        else this.moving = false;
    }
    draw() {
        const t = ambientTime() + this.index * 0.37;
        const frame = this.moving ? Math.floor(t * 9) % 2 : 0;
        const y = this.y - (this.moving ? frame * 2 : Math.sin(t * 2.4) > 0.8 ? 1 : 0);
        drawShadow(this.x + 10, this.y + 19, 22);
        blitSprite(duckSprites()[frame], 0, 10, Math.round(this.x), Math.round(y), 20, 20, this.dx < 0);
        // Un « coin » en bulle aide à repérer ceux qui sont encore cachés
        if (this.state === 'cache' && (t % 3.4) < 0.9) {
            ctx.fillStyle = '#fffdf2';
            ctx.strokeStyle = '#5a3a18';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(Math.round(this.x) - 11, Math.round(this.y) - 25, 42, 19, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#5a3a18';
            ctx.font = "bold 13px Outfit, sans-serif";
            ctx.textAlign = 'center';
            ctx.fillText('Coin !', this.x + 10, Math.round(this.y) - 11);
        }
    }
}
let duckImages = null;
const duckSprites = () => duckImages || (duckImages = DUCK_FRAMES.map(rows => textSprite(rows, DUCK_COLORS)));

// Trace de Manon : un point tous les 4 pixels environ
function recordTrail() {
    const x = player.x + player.width / 2, y = player.y + player.height, last = trail[0];
    if (last && Math.hypot(x - last.x, y - last.y) < 4) return;
    trail.unshift({ x, y });
    if (trail.length > 60) trail.pop();
}
function trailPoint(distance) {
    let prev = { x: player.x + player.width / 2, y: player.y + player.height };
    for (const p of trail) {
        const d = Math.hypot(p.x - prev.x, p.y - prev.y);
        if (d >= distance) return { x: prev.x + (p.x - prev.x) * distance / d, y: prev.y + (p.y - prev.y) * distance / d };
        distance -= d;
        prev = p;
    }
    return prev;
}

RULES.canetons = {
    init() {
        // Six cachettes parmi dix ; la première, près du nid, sert toujours d'exemple
        const others = level.cachettes.slice(1);
        for (let i = others.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [others[i], others[j]] = [others[j], others[i]];
        }
        ducklings = [level.cachettes[0], ...others].slice(0, level.but).map((spot, i) => new Duckling(spot, i));
        line = [];
        trail = [];
        lineScared = false;
        foxTimer = FIRST_FOX_TICKS;
        fullLineNotice = 0;
    },
    update() {
        updateFoxes();
        if (foxTimer > 0) foxTimer--;
        else if (line.length && !foxes.length) {
            spawnFox();
            showHudMessage('🦊 Un renard approche ! Reste près du chien, il protège la file.', '#ffcf9b');
            foxTimer = 22 * STEPS_PER_SECOND;
        }
        if (fullLineNotice > 0) fullLineNotice--;
    },
    // Appelé après le déplacement de Manon
    afterMove() {
        recordTrail();
        const cx = player.x + player.width / 2, cy = player.y + player.height - 10;
        for (const d of ducklings) {
            if (d.state === 'cache' && Math.hypot(d.x + 10 - cx, d.y + 10 - cy) < 44) this.join(d);
            d.update();
        }
        if (line.length && rectsOverlap(player.x, player.y, player.width, player.height, coop.x, coop.y, coop.width, coop.height)) this.deposit();
    },
    join(d) {
        if (line.length >= MAX_LINE) {
            if (!fullLineNotice) showHudMessage('🐥 Trois à la fois ! Conduis d’abord ta file au nid.', '#ffe08a');
            fullLineNotice = 180;
            return;
        }
        d.state = 'file';
        d.guarded = false;
        line.push(d);
        if (dog && dog.herdTarget === d) dog.herdTarget = null;
        vibrate('prise');
        playDuckSound();
        spawnCaptureParticles(d.x + 10, d.y + 10, '#ffe27a');
        floatingTexts.push(new FloatingText(d.x + 10, d.y - 8, `${line.length} / ${MAX_LINE}`, '#ffe27a'));
        if (line.length === MAX_LINE) showHudMessage('🐥 La file est complète : direction le nid !', '#a8e6cf');
    },
    // Un retour partiel compte : chaque caneton arrivé est acquis pour toujours
    deposit() {
        const n = line.length;
        for (const d of line) {
            d.state = 'nid';
            d.homeX = coop.x + 14 + ((d.index * 41) % (coop.width - 48));
            d.homeY = coop.y + 34 + ((d.index * 17) % 26);
            d.goalX = d.homeX;
            d.goalY = d.homeY;
            d.wait = 150;
        }
        line = [];
        lineScared = false;
        vibrate('depot');
        playCaptureSound();
        playDuckSound();
        spawnCaptureParticles(coop.x + coop.width / 2, coop.y + coop.height / 2, '#ffe27a');
        addScore(n, coop.x + coop.width / 2, coop.y - 10, '+' + n + ' 🐥');
        if (!gameWon) showHudMessage(`🐥 ${plural(n, 'caneton')} au nid ! Encore ${targetScore - score}.`, '#a8e6cf');
    },
    // Le renard ne vole rien : il inquiète la file, qui se serre contre Manon et la ralentit
    foxGoal: () => (line.length ? { x: navX(player), y: navY(player) } : null),
    foxNear(fox) {
        if (fox.distToTarget > 125) return false;
        lineScared = true;
        return fox.distToTarget < 80; // il tourne autour sans s'approcher davantage
    },
    playerSpeedFactor() {
        lineScared = lineScared && line.length > 0 && foxes.some(f => f.state === 'hunting' && f.distToTarget <= 130);
        return lineScared ? 0.7 : 1;
    },
    whistleTargets: () => (line.length >= MAX_LINE ? [] : ducklings.filter(d => d.state === 'cache' && !d.guarded)),
    get noTarget() { return line.length ? '🐥 Conduis ta file au nid : le chien vous protège !' : 'Tous les canetons sont au nid !'; },
    stolenGone() {},
    chip: () => ({ label: 'File', value: `${line.length} / ${MAX_LINE}` })
};
