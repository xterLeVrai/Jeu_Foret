// Animaux de la forêt et renards

// Point de référence d'un personnage sur la grille des chemins : tous y posent les pieds au même endroit
const navX = e => e.x + e.width / 2;
const navY = e => e.y + e.height - NAV_BODY / 2;

const roundPoint = () => ({ x: navX(coop), y: coop.y + coop.height / 2 });

// Une ombre par personnage, dessinée avec lui
function drawShadow(cx, footY, width) {
    ctx.fillStyle = level.neige ? 'rgba(20, 28, 80, 0.32)' : 'rgba(6, 20, 16, 0.32)';
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), Math.round(footY), width * 0.4, width * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
}
function drawAlertBubble(x, y, color) {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 6, 3, 7);
    ctx.fillRect(Math.round(x) - 1, Math.round(y) + 3, 3, 3);
}

class Animal {
    constructor(type = 'rabbit', place = null) {
        this.type = type;
        this.points = level.regle === 'lanternes' ? 1 : { golden: 10, chicken: 2 }[type] || 1;
        this.lifeTime = (type === 'golden') ? 600 : -1; // la poule d'or reste 10 s
        this.removed = false;
        this.animPhase = Math.random() * Math.PI * 2;
        this.width = 40;
        this.height = 40;

        // Toujours un endroit que Manon peut rejoindre
        const p = place || randomReachable((x, y) =>
            Math.hypot(x - navX(player), y - navY(player)) > 200 && Math.hypot(x - navX(coop), y - coop.y - 42) > 150);
        this.x = p.x - this.width / 2;
        this.y = p.y + NAV_BODY / 2 - this.height;
        nudgeOutOfObstacles(this);

        if (type === 'golden') {
            this.speed = 2.4;
            this.fleeMultiplier = 1.5; // 3,6 px par pas : rapide mais rattrapable (Manon : 4)
        } else {
            this.speed = (type === 'chicken') ? 1.0 : 0.85;
            this.fleeMultiplier = 2.4;
        }
        this.herdSpeed = { golden: 1.75, chicken: 1.1 }[type] || 1.2; // vitesse derrière le chien

        const angle = Math.random() * Math.PI * 2;
        this.dx = Math.cos(angle) * this.speed;
        this.dy = Math.sin(angle) * this.speed;
        this.changeDirTimer = 0;
        this.captured = false;
        this.carried = false;
        this.herded = false;
        this.guarded = false; // le chien l'a rejoint et le garde immobile
        this.stuckFrames = 0;
        this.escapeTimer = 0;
        this.escapeAngle = 0;
        this.fleeing = false;
        this.alertTimer = 0;
        this.alertCooldown = 0;
    }

    spawnGoldenSparkle() {
        if (this.type !== 'golden' || Math.random() >= 0.35) return;
        const spark = new Particle(this.x + 20, this.y + 20, '#ffd700');
        spark.dx *= 0.3;
        spark.dy *= 0.3;
        spark.life = spark.maxLife = 20;
        particles.push(spark);
    }

    update() {
        if (this.captured) return this.updateInYard();
        this.spawnGoldenSparkle();

        // Porté par Manon, au-dessus de sa tête. Le temps de la poule d'or est suspendu.
        if (this.carried) {
            this.x += (player.x + player.width / 2 - this.width / 2 - this.x) * 0.35;
            this.y += (player.y - this.height - 2 - this.y) * 0.35;
            this.dx = player.facingLeft ? -1 : 1;
            this.dy = 0;
            this.fleeing = false;
            this.alertTimer = 0;
            return;
        }
        // Gardé par le chien : l'animal, rassuré, attend sur place que Manon vienne le toucher
        if (this.guarded) {
            this.fleeing = false;
            this.alertTimer = 0;
            return;
        }
        // Raccompagné par le chien jusqu'au refuge, par les chemins et les ponts
        if (this.herded) {
            this.fleeing = false;
            this.alertTimer = 0;
            if (rectsOverlap(this.x, this.y, this.width, this.height, coop.x, coop.y, coop.width, coop.height)) {
                deliverAnimalToCoop(this, 'dog');
                return;
            }
            const x = this.x, y = this.y, goal = roundPoint();
            moveOnGround(this, goal.x, goal.y, this.herdSpeed);
            this.dx = this.x - x;
            this.dy = this.y - y;
            this.stuckFrames = Math.hypot(this.dx, this.dy) < 0.25 ? this.stuckFrames + 1 : 0;
            if (this.stuckFrames > 30) {
                // Coincé : on le recale au milieu d'une case praticable
                const cell = findNearestWalkableCell(Math.floor(navX(this) / NAV_CELL), Math.floor(navY(this) / NAV_CELL));
                this.x = (cell.col + 0.5) * NAV_CELL - this.width / 2;
                this.y = (cell.row + 0.5) * NAV_CELL + NAV_BODY / 2 - this.height;
                this.navDirect = undefined;
                this.stuckFrames = 0;
            }
            return;
        }
        if (this.type === 'golden' && this.lifeTime > 0 && --this.lifeTime <= 0) {
            spawnCaptureParticles(this.x + this.width / 2, this.y + this.height / 2);
            this.removed = true;
            return;
        }
        this.updateWild();
    }

    updateInYard() {
        const speed = 0.5, margin = 8;
        this.changeDirTimer++;
        if (this.changeDirTimer > 100 + Math.random() * 100) {
            const angle = Math.random() * Math.PI * 2;
            this.dx = Math.cos(angle) * speed;
            this.dy = Math.sin(angle) * speed;
            this.changeDirTimer = 0;
        }
        this.x += this.dx;
        this.y += this.dy;
        const right = coop.x + coop.width - this.width - margin, bottom = coop.y + coop.height - this.height - margin;
        if (this.x < coop.x + margin) { this.x = coop.x + margin; this.dx = Math.abs(this.dx); }
        if (this.x > right) { this.x = right; this.dx = -Math.abs(this.dx); }
        if (this.y < coop.y + margin) { this.y = coop.y + margin; this.dy = Math.abs(this.dy); }
        if (this.y > bottom) { this.y = bottom; this.dy = -Math.abs(this.dy); }
    }

    updateWild() {
        if (collidesWithEnvironment(this.x, this.y, this.width, this.height)) nudgeOutOfObstacles(this);
        if (this.alertTimer > 0) this.alertTimer--;
        if (this.alertCooldown > 0) this.alertCooldown--;

        const prevX = this.x;
        const prevY = this.y;
        const dx = (this.x + this.width / 2) - (player.x + player.width / 2);
        const dy = (this.y + this.height / 2) - (player.y + player.height / 2);
        const near = Math.hypot(dx, dy) < 160;

        if (this.escapeTimer > 0) {
            this.escapeTimer--;
            const speed = this.speed * (near ? this.fleeMultiplier : 1);
            this.dx = Math.cos(this.escapeAngle) * speed;
            this.dy = Math.sin(this.escapeAngle) * speed;
            this.fleeing = near;
        } else if (near) {
            if (!this.fleeing && this.alertCooldown === 0) {
                this.alertTimer = 36;
                this.alertCooldown = 90;
            }
            this.fleeing = true;
            const angle = Math.atan2(dy, dx);
            this.dx = Math.cos(angle) * this.speed * this.fleeMultiplier;
            this.dy = Math.sin(angle) * this.speed * this.fleeMultiplier;
            this.changeDirTimer = 0;
        } else {
            this.fleeing = false;
            this.changeDirTimer++;
            if (this.changeDirTimer > 60 + Math.random() * 60) {
                const angle = Math.random() * Math.PI * 2;
                this.dx = Math.cos(angle) * this.speed;
                this.dy = Math.sin(angle) * this.speed;
                this.changeDirTimer = 0;
            }
        }

        // Glisse le long des obstacles au lieu de s'y bloquer
        const blockedX = collidesWithEnvironment(this.x + this.dx, this.y, this.width, this.height);
        if (!blockedX) this.x += this.dx;
        else if (!this.fleeing) this.dx = -this.dx;
        const blockedY = collidesWithEnvironment(this.x, this.y + this.dy, this.width, this.height);
        if (!blockedY) this.y += this.dy;
        else if (!this.fleeing) this.dy = -this.dy;

        const moved = Math.hypot(this.x - prevX, this.y - prevY);
        if ((blockedX && blockedY) || moved < 0.25) {
            this.stuckFrames++;
            if ((blockedX && blockedY) || this.stuckFrames >= 10) {
                this.stuckFrames = 0;
                this.escapeAngle = chooseClearEscapeAngle(this, Math.atan2(this.dy, this.dx) + (Math.random() < 0.5 ? 0.9 : -0.9));
                this.escapeTimer = 26;
            }
        } else {
            this.stuckFrames = 0;
        }
    }

    draw() {
        const isBird = this.type !== 'rabbit';
        const size = this.captured && targetScore > 6 ? 24 : 48; // au niveau 1, la cour se remplit : on les réduit
        const t = ambientTime() + this.animPhase;
        const x = Math.round(this.x + (this.width - size) / 2);
        const y = Math.round(this.y + (this.height - size) / 2);
        let animName = isBird ? 'peck' : 'idle';
        let frameIndex = null;
        let offsetY = 0;
        if (this.carried) {
            offsetY = Math.sin(t * 9) > 0 ? -2 : 0; // se débat doucement
        } else if (!this.captured && !this.guarded) {
            if (!isBird) {
                // Lapin : appui, impulsion, sommet, retombée
                const phase = (t * (this.fleeing ? 2.9 : 1.5)) % 1;
                offsetY = -Math.sin(phase * Math.PI) * (this.fleeing ? 10 : 6);
                frameIndex = Math.min(3, Math.floor(phase * 4));
                animName = 'hop';
            } else if (this.fleeing || this.herded) animName = 'run';
        }
        if (!this.carried) drawShadow(this.x + this.width / 2, y + size * 0.92, size * 0.8);
        if (this.type === 'golden') {
            ctx.fillStyle = `rgba(255, 220, 90, ${0.2 + Math.sin(t * 4) * 0.08})`;
            ctx.beginPath();
            ctx.arc(x + size / 2, y + size / 2, 27, 0, Math.PI * 2);
            ctx.fill();
        }
        drawSprite(this.type, animName, x, y + offsetY, size, size, this.carried ? player.facingLeft : this.dx < 0, t, frameIndex);
        if (this.alertTimer > 0) drawAlertBubble(x + size / 2, y - 8 - Math.sin(this.alertTimer / 36 * Math.PI) * 5, '#ff7675');
    }
}

class Fox {
    constructor() {
        this.width = 48;
        this.height = 48;
        this.speed = 0.95;
        this.state = 'hunting';
        this.movingLeft = false;
        this.distToTarget = 999;
        this.stolenType = null; // animal emporté, dessiné dans ses pattes
        this.stolenData = null; // { type, stolenPoints, penalty, recoveredPoints }
        this.age = 0;
        this.gone = false;
        // Il entre par un bord du monde relié aux chemins, loin de Manon
        const far = world.exits.filter(p => Math.hypot(p.x - navX(player), p.y - navY(player)) > 350);
        const list = far.length ? far : world.exits;
        this.exit = list[Math.floor(Math.random() * list.length)];
        this.entering = true;
        const out = this.outside();
        this.x = out.x - 24;
        this.y = out.y - 24;
    }
    // Point juste hors du monde, en face de son passage
    outside() {
        const { x, y } = this.exit, d = [x, WORLD_WIDTH - x, y, WORLD_HEIGHT - y], m = Math.min(...d);
        if (m === d[0]) return { x: -50, y };
        if (m === d[1]) return { x: WORLD_WIDTH + 50, y };
        return { x, y: m === d[2] ? -50 : WORLD_HEIGHT + 50 };
    }
    // Avance en ligne droite, pour franchir le bord du monde
    glideTo(p, speed) {
        const dx = p.x - navX(this), dy = p.y - navY(this), d = Math.hypot(dx, dy);
        if (d <= speed) return true;
        this.x += dx / d * speed;
        this.y += dy / d * speed;
        if (Math.abs(dx) > 1) this.movingLeft = dx < 0;
        return false;
    }
    // Il repart par la sortie la plus proche qui ne passe pas par Manon
    flee() {
        this.state = 'fleeing';
        this.age = 0;
        this.leaving = this.entering;
        if (this.entering) return;
        let best = Infinity;
        for (const p of world.exits) {
            const d = Math.hypot(p.x - navX(this), p.y - navY(this)) - Math.min(500, Math.hypot(p.x - navX(player), p.y - navY(player))) * 0.9;
            if (d < best) { best = d; this.exit = p; }
        }
        this.navDirect = undefined;
        this.navPath = [];
    }
    walkTo(x, y, speed) {
        const px = this.x;
        moveOnGround(this, x, y, speed);
        if (Math.abs(this.x - px) > 0.2) this.movingLeft = this.x < px;
    }

    update() {
        this.age++;
        if (this.state === 'hunting') this.hunt();
        else this.runAway();
    }

    hunt() {
        // Manon fait fuir le renard en courant vers lui
        if (rectsOverlap(player.x, player.y, player.width, player.height, this.x, this.y, this.width, this.height)) {
            scareFoxAway(this, true);
            return;
        }
        if (this.entering) {
            if (this.glideTo(this.exit, this.speed)) this.entering = false;
            return;
        }
        const goal = rules().foxGoal ? rules().foxGoal() : roundPoint();
        if (!goal || this.age > 90 * STEPS_PER_SECOND) return this.flee();
        this.distToTarget = Math.hypot(goal.x - navX(this), goal.y - navY(this));
        if (rules().foxNear && rules().foxNear(this)) return;
        this.walkTo(goal.x, goal.y, this.speed);
        if (level.regle !== 'canetons' && this.distToTarget < 55) this.steal();
    }

    // Emporte un animal réellement gardé dans la cour, avec ses points
    steal() {
        const penned = animals.filter(a => a.captured);
        if (penned.length) {
            const victim = penned[Math.floor(Math.random() * penned.length)];
            animals.splice(animals.indexOf(victim), 1);
            const stolenPoints = Math.min(victim.points, score);
            score -= stolenPoints;
            const penalty = getRecoveryPenalty(victim.type);
            this.stolenType = victim.type;
            this.stolenData = { type: victim.type, stolenPoints, penalty, recoveredPoints: Math.max(0, stolenPoints - penalty) };
            floatingTexts.push(new FloatingText(coop.x + coop.width / 2, coop.y - 16, '-' + stolenPoints + ' 🦊', '#ff8a80'));
            showHudMessage(`🦊 Le renard emporte ${animalWithArticle(victim.type)} ! Rattrape-le !`, '#ff9b8a');
            triggerShake();
            vibrate('vol');
            playFoxSound();
            // Au niveau 1, la forêt reste peuplée
            if (level.regle === 'course') animals.push(new Animal(Math.random() > 0.45 ? 'chicken' : 'rabbit'));
        }
        this.flee();
    }

    runAway() {
        // Un voleur chargé court moins vite : on peut le rattraper
        const speed = this.speed * (this.stolenData ? 1.45 : 2.1);
        if (this.leaving) {
            if (this.glideTo(this.outside(), speed)) this.gone = true;
        } else {
            this.walkTo(this.exit.x, this.exit.y, speed);
            if (Math.hypot(this.exit.x - navX(this), this.exit.y - navY(this)) < 6 || this.age > 60 * STEPS_PER_SECOND) this.leaving = true;
        }
        if (this.stolenData && rectsOverlap(player.x, player.y, player.width, player.height, this.x, this.y, this.width, this.height, 8)) {
            recoverStolenAnimal(this);
        }
    }

    draw() {
        const t = ambientTime();
        const fleeing = this.state === 'fleeing';
        const x = this.x, y = this.y, cx = x + 24;
        drawShadow(cx, y + 45, 44);

        // Halo rouge discret quand il approche de son but
        if (!fleeing && this.distToTarget < 300) {
            ctx.fillStyle = `rgba(255, 45, 45, ${0.16 + Math.sin(t * 3) * 0.05})`;
            ctx.beginPath();
            ctx.arc(cx, y + 26, 34, 0, Math.PI * 2);
            ctx.fill();
        }
        if (fleeing && !settings.calme) {
            const dir = this.movingLeft ? 1 : -1;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            for (let i = 0; i < 3; i++) {
                const length = Math.round(10 + Math.sin(t * 12 + i) * 5);
                ctx.fillRect(Math.round(cx + dir * 23) - (dir < 0 ? length : 0), Math.round(y + 14 + i * 9), length, 2);
            }
        }
        drawSprite('fox', fleeing ? 'flee' : 'hunt', x, y, 48, 48, this.movingLeft, t);
        if (this.stolenType) {
            drawSprite(this.stolenType, this.stolenType === 'rabbit' ? 'idle' : 'peck', x + (this.movingLeft ? -8 : 32), y + 26, 24, 24, this.movingLeft, t);
        }
        if (this.stolenData) drawAlertBubble(cx, y - 8 + Math.sin(t * 6) * 2, '#ffa502');
    }
}
