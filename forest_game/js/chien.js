// Déplacement sur la terre ferme, chien de berger, sifflet et bonus de vitesse

function isLineClear(x0, y0, x1, y1, w, h) {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8);
    for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        if (collidesWithEnvironment(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, w, h)) return false;
    }
    return true;
}

// Tout droit si la voie est libre, sinon par la grille des chemins : personne ne traverse l'eau hors des ponts.
// La cible est un point de la grille (voir navX et navY).
function moveOnGround(entity, targetX, targetY, speed) {
    if (collidesWithEnvironment(entity.x, entity.y, entity.width, entity.height)) nudgeOutOfObstacles(entity);
    const cx = navX(entity);
    const cy = navY(entity);
    let goalX = targetX;
    let goalY = targetY;
    entity.navTicks = (entity.navTicks || 0) + 1;
    if (entity.navTicks % 10 === 1 || entity.navDirect === undefined) {
        entity.navDirect = isLineClear(entity.x, entity.y, targetX - entity.width / 2, targetY + NAV_BODY / 2 - entity.height, entity.width, entity.height);
        if (!entity.navDirect && (entity.navTicks % 30 === 1 || !entity.navPath || entity.navPath.length === 0)) {
            entity.navPath = findNavPath(cx, cy, targetX, targetY);
        }
        if (entity.navDirect) entity.navPath = [];
    }
    if (!entity.navDirect && entity.navPath && entity.navPath.length > 0) {
        while (entity.navPath.length > 1 && Math.hypot(entity.navPath[0].x - cx, entity.navPath[0].y - cy) < 8) entity.navPath.shift();
        goalX = entity.navPath[0].x;
        goalY = entity.navPath[0].y;
    }
    const dx = goalX - cx;
    const dy = goalY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) return false;
    const step = Math.min(speed, dist);
    const stepX = dx / dist * step;
    const stepY = dy / dist * step;
    const freeX = !collidesWithEnvironment(entity.x + stepX, entity.y, entity.width, entity.height);
    if (freeX) entity.x += stepX;
    const freeY = !collidesWithEnvironment(entity.x, entity.y + stepY, entity.width, entity.height);
    if (freeY) entity.y += stepY;
    if (!freeX && !freeY) entity.navDirect = undefined;
    if (stepX < -0.3) entity.facingLeft = true;
    else if (stepX > 0.3) entity.facingLeft = false;
    return freeX || freeY;
}

const DOG_GUARD_DISTANCE = 46;
class Dog {
    constructor() {
        this.width = 32;
        this.height = 32;
        this.x = player.x - 30;
        this.y = player.y + 10;
        nudgeOutOfObstacles(this);
        this.barkCooldown = 0;
        this.facingLeft = false;
        this.isMoving = false;
        this.herdTarget = null; // Animal que le chien rejoint, garde, puis raccompagne au poulailler
    }
    update() {
        // Si la cible a été ramassée, livrée, expirée ou libérée, le chien revient
        const target = this.herdTarget;
        if (target && (target.captured || target.carried || target.removed)) this.herdTarget = null;

        let goalX = navX(player) - 28;
        let goalY = navY(player) + 6;
        let keepDistance = 8;
        let speed = Math.min(player.speed * 1.25, Math.max(1.2, Math.hypot(goalX - navX(this), goalY - navY(this)) * 0.1));

        if (this.herdTarget) {
            const a = this.herdTarget;
            const dist = Math.hypot(a.x + a.width / 2 - this.x - 16, a.y + a.height / 2 - this.y - 16);
            goalX = navX(a);
            goalY = navY(a);
            keepDistance = DOG_GUARD_DISTANCE - 8;
            speed = a.herded ? Math.max(2.2, (a.herdSpeed || 0) + 0.6) : 4.4;
            if (!a.herded && !a.guarded && dist < DOG_GUARD_DISTANCE) {
                a.guarded = true;
                showHudMessage(a.type === 'duckling' ? '🐕 Le chien a trouvé un caneton : va le chercher !'
                    : `🐕 Le chien garde ${animalWithArticle(a.type)} : va ${isMasculine(a.type) ? 'le' : 'la'} toucher !`, '#a8e6cf');
            }
        }

        this.isMoving = Math.hypot(goalX - navX(this), goalY - navY(this)) > keepDistance && moveOnGround(this, goalX, goalY, speed);

        if (this.barkCooldown > 0) this.barkCooldown--;
        for (const fox of foxes) {
            if (fox.state !== 'hunting' || this.barkCooldown > 0 || Math.hypot(fox.x - this.x, fox.y - this.y) >= 110) continue;
            scareFoxAway(fox, false);
            playBarkSound();
            floatingTexts.push(new FloatingText(this.x + 16, this.y - 20, 'WOUF !', '#ffffff'));
            this.barkCooldown = 120;
        }
    }
    draw() {
        const t = ambientTime();
        const cx = this.x + this.width / 2;
        drawShadow(cx, this.y + 30, 32);

        // Lien visuel entre le chien et l'animal dont il s'occupe
        if (this.herdTarget) {
            const a = this.herdTarget;
            ctx.strokeStyle = 'rgba(190, 245, 220, 0.75)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(cx, this.y + this.height / 2);
            ctx.lineTo(a.x + a.width / 2, a.y + a.height / 2);
            ctx.stroke();
            ctx.setLineDash([]);
        }
        // Onde de l'aboiement
        if (this.barkCooldown > 90) {
            const p = (120 - this.barkCooldown) / 30;
            ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.8})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, this.y + this.height / 2, 16 + p * 68, 0, Math.PI * 2);
            ctx.stroke();
        }
        const dogAnim = this.barkCooldown > 105 ? 'bark' : (this.isMoving ? 'run' : 'idle');
        drawSprite('dog', dogAnim, this.x, this.y, this.width, this.height, this.facingLeft, t);
    }
}

// Sifflet : envoie le chien garder l'animal (ou le caneton) le plus proche, ou le rappelle
function whistleDog() {
    if (!dog || !isPlaying || isPaused || isCountingDown || gameWon) return;

    if (dog.herdTarget) {
        // Rappeler le chien : l'animal est libéré
        dog.herdTarget.herded = false;
        dog.herdTarget.guarded = false;
        dog.herdTarget = null;
        playWhistleSound();
        showHudMessage('🐕 Le chien revient !');
        return;
    }

    let best = null;
    let bestDist = Infinity;
    for (const a of rules().whistleTargets()) {
        const d = Math.hypot(navX(a) - navX(dog), navY(a) - navY(dog));
        if (d < bestDist) {
            bestDist = d;
            best = a;
        }
    }
    playWhistleSound();
    if (best) {
        dog.herdTarget = best;
        showHudMessage(best.type === 'duckling' ? '🐕 Le chien cherche un caneton !' : `🐕 Le chien rejoint ${animalWithArticle(best.type)} !`, '#a8e6cf');
    } else {
        showHudMessage(rules().noTarget, '#ffe08a');
    }
}

// Manon touche l'animal gardé : le chien le raccompagne, elle garde les mains libres
function entrustToDog(animal) {
    animal.guarded = false;
    animal.herded = true;
    animal.stuckFrames = 0;
    animal.navDirect = undefined;
    animal.navPath = [];
    vibrate('prise');
    floatingTexts.push(new FloatingText(animal.x + 20, animal.y - 14, 'Bon chien !', '#a8e6cf'));
    showHudMessage(`🐕 Le chien raccompagne ${animalWithArticle(animal.type)} au poulailler.`, '#a8e6cf');
    playCaptureSound();
}

class PowerUp {
    constructor() {
        const p = randomReachable();
        this.width = 30;
        this.height = 30;
        this.x = p.x - 15;
        this.y = p.y - 10;
        this.life = 700;
    }
    draw() {
        const x = Math.round(this.x), y = Math.round(this.y + Math.sin(ambientTime() * 5) * 3);
        drawShadow(this.x + 15, this.y + 32, 26);
        ctx.fillStyle = '#fffa65';
        ctx.strokeStyle = '#6b4a0a';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x + 17, y);
        ctx.lineTo(x + 5, y + 16);
        ctx.lineTo(x + 13, y + 16);
        ctx.lineTo(x + 9, y + 30);
        ctx.lineTo(x + 25, y + 11);
        ctx.lineTo(x + 16, y + 11);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
    }
}
