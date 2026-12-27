// Chien de berger, sifflet et bonus

// Déplacement terrestre partagé : tout droit si la voie est libre, sinon en suivant la grille A*.
// Aucun déplacement ne traverse la rivière hors des ponts.
function isLineClear(x0, y0, x1, y1, w, h) {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8);
    for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        if (collidesWithEnvironment(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, w, h)) return false;
    }
    return true;
}

function moveOnGround(entity, targetX, targetY, speed) {
    const cx = entity.x + entity.width / 2;
    const cy = entity.y + entity.height / 2;
    if (collidesWithEnvironment(entity.x, entity.y, entity.width, entity.height)) nudgeOutOfObstacles(entity);
    let goalX = targetX;
    let goalY = targetY;
    entity.navTicks = (entity.navTicks || 0) + 1;
    if (entity.navTicks % 10 === 1 || entity.navDirect === undefined) {
        entity.navDirect = isLineClear(entity.x, entity.y, targetX - entity.width / 2, targetY - entity.height / 2, entity.width, entity.height);
        if (!entity.navDirect && (entity.navTicks % 30 === 1 || !entity.navPath || entity.navPath.length === 0)) {
            entity.navPath = findNavPath(cx, cy, targetX, targetY);
        }
        if (entity.navDirect) entity.navPath = [];
    }
    if (!entity.navDirect && entity.navPath && entity.navPath.length > 0) {
        while (entity.navPath.length > 1 && Math.hypot(entity.navPath[0].x - cx, entity.navPath[0].y - cy) < 14) entity.navPath.shift();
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

        let goalX = player.x - 8;
        let goalY = player.y + 28;
        let keepDistance = 8;
        let speed = Math.min(player.speed * 1.25, Math.max(1.2, Math.hypot(goalX - this.x - 16, goalY - this.y - 16) * 0.1));

        if (this.herdTarget) {
            const a = this.herdTarget;
            const acx = a.x + a.width / 2;
            const acy = a.y + a.height / 2;
            const dist = Math.hypot(acx - this.x - 16, acy - this.y - 16);
            goalX = acx;
            goalY = acy;
            keepDistance = DOG_GUARD_DISTANCE - 8;
            speed = a.herded ? Math.max(2.2, (a.herdSpeed || 0) + 0.6) : 4.4;
            if (!a.herded && !a.guarded && dist < DOG_GUARD_DISTANCE) {
                a.guarded = true;
                showHudMessage("🐕 Le chien garde " + animalWithArticle(a.type) + " : va " + (a.type === 'rabbit' ? 'le' : 'la') + " toucher !", "#a8e6cf");
            }
        }

        const gap = Math.hypot(goalX - this.x - 16, goalY - this.y - 16);
        this.isMoving = gap > keepDistance && moveOnGround(this, goalX, goalY, speed);

        if (this.barkCooldown > 0) this.barkCooldown--;

        foxes.forEach(fox => {
            if (fox.state === 'hunting') {
                const fdx = fox.x - this.x;
                const fdy = fox.y - this.y;
                const fdist = Math.sqrt(fdx * fdx + fdy * fdy);
                if (fdist < 110 && this.barkCooldown === 0) {
                    scareFoxAway(fox, false);
                    playBarkSound();
                    floatingTexts.push(new FloatingText(this.x, this.y - 20, "WOUF!", "#ffffff"));
                    this.barkCooldown = 120;
                }
            }
        });
    }
    draw() {
        const t = Date.now() / 1000;
        const cx = this.x + this.width / 2;
        const groundY = this.y + this.height - 2;

        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx, groundY, this.width * 0.38, this.height * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Friendly guardian aura ring (verte quand le chien est en mode berger)
        const pulse = 0.22 + Math.sin(t * 3) * 0.08;
        ctx.strokeStyle = this.herdTarget
            ? `rgba(168, 230, 207, ${pulse + 0.2})`
            : `rgba(255, 215, 100, ${pulse})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(cx, groundY, this.width * 0.56, this.height * 0.2, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Lien visuel entre le chien et l'animal qu'il raccompagne
        if (this.herdTarget) {
            const a = this.herdTarget;
            ctx.save();
            ctx.strokeStyle = 'rgba(168, 230, 207, 0.65)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(cx, this.y + this.height / 2);
            ctx.lineTo(a.x + a.width / 2, a.y + a.height / 2);
            ctx.stroke();
            ctx.restore();
        }

        // Bark shockwave ring right after barking at a fox
        if (this.barkCooldown > 90) {
            const p = Math.max(0, Math.min(1, (120 - this.barkCooldown) / 30));
            ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.8})`;
            ctx.lineWidth = 2.5 * (1 - p);
            ctx.beginPath();
            ctx.arc(cx, this.y + this.height / 2, 16 + p * 68, 0, Math.PI * 2);
            ctx.stroke();
        }

        const dogAnim = this.barkCooldown > 105 ? 'bark' : (this.isMoving ? 'run' : 'idle');
        drawSprite('dog', dogAnim, this.x, this.y, this.width, this.height, this.facingLeft, t);
        ctx.restore();
    }
}

// Whistle: send the dog to herd the nearest wild animal to the coop (or recall it)
function whistleDog() {
    if (!dog || !isPlaying || isPaused || isCountingDown || gameWon) return;

    if (dog.herdTarget) {
        // Rappeler le chien : l'animal est libéré
        const target = dog.herdTarget;
        if (!target.captured && !target.removed) {
            target.herded = false;
            target.guarded = false;
            target.herdPath = [];
            target.herdStuckFrames = 0;
        }
        dog.herdTarget = null;
        playWhistleSound();
        showHudMessage("🐕 Le chien revient !", "#ffffff");
        floatingTexts.push(new FloatingText(dog.x, dog.y - 16, "Reviens !", "#ffffff"));
        return;
    }

    // Choisir l'animal sauvage le plus proche (non capturé, non porté, non déjà conduit)
    let best = null;
    let bestDist = Infinity;
    const dogCx = dog.x + dog.width / 2;
    const dogCy = dog.y + dog.height / 2;
    for (const a of animals) {
        if (a.captured || a.carried || a.herded || a.guarded || a.removed) continue;
        const d = Math.hypot((a.x + a.width / 2) - dogCx, (a.y + a.height / 2) - dogCy);
        if (d < bestDist) {
            bestDist = d;
            best = a;
        }
    }

    if (best) {
        dog.herdTarget = best;
        playWhistleSound();
        showHudMessage("🐕 Le chien rejoint " + animalWithArticle(best.type) + " !", "#a8e6cf");
        floatingTexts.push(new FloatingText(dog.x, dog.y - 16, "🐕 J'y vais !", "#a8e6cf"));
    } else {
        showHudMessage("Aucun animal sauvage à ramener !", "#ffffff");
    }
}

class PowerUp {
    constructor() {
        let attempts = 0;
        do {
            this.x = 80 + Math.random() * (WORLD_WIDTH - 160);
            this.y = 80 + Math.random() * (WORLD_HEIGHT - 160);
            attempts++;
        } while (attempts < 30 && collidesWithEnvironment(this.x, this.y, 30, 30));
        this.width = 30;
        this.height = 30;
        this.life = 700;
    }
    draw() {
        ctx.save();
        const pulse = Math.sin(Date.now() / 100) * 4;
        ctx.shadowBlur = 12;
        ctx.shadowColor = 'yellow';
        ctx.fillStyle = '#fffa65';
        ctx.beginPath();
        ctx.moveTo(this.x + 15, this.y + pulse);
        ctx.lineTo(this.x + 5, this.y + 15 + pulse);
        ctx.lineTo(this.x + 15, this.y + 15 + pulse);
        ctx.lineTo(this.x + 10, this.y + 30 + pulse);
        ctx.lineTo(this.x + 25, this.y + 10 + pulse);
        ctx.lineTo(this.x + 15, this.y + 10 + pulse);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}

// Manon touche l'animal gardé : le chien le raccompagne, elle garde les mains libres
function entrustToDog(animal) {
    animal.guarded = false;
    animal.herded = true;
    animal.stuckFrames = 0;
    animal.herdStuckFrames = 0;
    animal.herdPath = findNavPath(
        animal.x + animal.width / 2, animal.y + animal.height / 2,
        coop.x + coop.width / 2, coop.y + coop.height / 2
    );
    floatingTexts.push(new FloatingText(animal.x, animal.y - 14, "Bon chien !", "#a8e6cf"));
    showHudMessage("🐕 Le chien raccompagne " + animalWithArticle(animal.type) + " au poulailler.", "#a8e6cf");
    playCaptureSound();
}
