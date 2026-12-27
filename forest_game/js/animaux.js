// Animaux de la forêt et renards

class Animal {
    constructor(type = 'rabbit') {
        this.type = type;
        if (type === 'golden') {
            this.points = 10;
        } else {
            this.points = (type === 'chicken') ? 2 : 1;
        }
        this.lifeTime = (type === 'golden') ? 600 : -1; // 10s for golden on larger map
        this.removed = false;
        this.animPhase = Math.random() * Math.PI * 2;
        this.reset();
    }

    reset() {
        this.width = 40;
        this.height = 40;

        // Find a valid spawn position not colliding with obstacles or river
        let attempts = 0;
        do {
            this.x = 60 + Math.random() * (WORLD_WIDTH - 160);
            this.y = 60 + Math.random() * (WORLD_HEIGHT - 160);
            attempts++;
        } while (
            attempts < 120 &&
            (collidesWithEnvironment(this.x, this.y, this.width, this.height) ||
             rectsOverlap(this.x, this.y, this.width, this.height, coop.x, coop.y, coop.width, coop.height, 40) ||
             Math.hypot(this.x - player.x, this.y - player.y) < 200)
        );

        // Safety net if random attempts failed
        if (collidesWithEnvironment(this.x, this.y, this.width, this.height)) {
            if (!nudgeOutOfObstacles(this)) {
                this.x = clearing.x + clearing.width / 2 - this.width / 2;
                this.y = clearing.y + clearing.height - 120;
                nudgeOutOfObstacles(this);
            }
        }

        if (this.type === 'golden') {
            this.speed = 2.4;
            this.fleeMultiplier = 1.5; // 3.6 px/frame : rapide mais rattrapable par la joueuse (4.0)
        } else {
            this.speed = (this.type === 'chicken') ? 1.0 : 0.85;
            this.fleeMultiplier = 2.4;
        }

        // Vitesse de déplacement lorsqu'il est ramené par le chien
        this.herdSpeed = (this.type === 'golden') ? 1.75 : (this.type === 'chicken' ? 1.1 : 1.2);

        const angle = Math.random() * Math.PI * 2;
        this.dx = Math.cos(angle) * this.speed;
        this.dy = Math.sin(angle) * this.speed;
        this.changeDirTimer = 0;
        this.captured = false;
        this.carried = false;
        this.herded = false;
        this.guarded = false; // le chien l'a rejoint et le garde immobile
        this.herdPath = [];
        this.herdStuckFrames = 0;
        this.stuckFrames = 0;
        this.escapeTimer = 0;
        this.escapeAngle = 0;
        this.fleeing = false;
        this.alertTimer = 0;
        this.alertCooldown = 0;
    }

    spawnGoldenSparkle() {
        if (this.type !== 'golden') return;
        if (Math.random() < 0.35) {
            const spark = new Particle(this.x + 20, this.y + 20, '#ffd700');
            spark.dx *= 0.3;
            spark.dy *= 0.3;
            spark.life = 20;
            spark.maxLife = 20;
            particles.push(spark);
        }
    }

    update() {
        if (this.captured) {
            const speed = 0.5;
            this.changeDirTimer++;
            if (this.changeDirTimer > 100 + Math.random() * 100) {
                const angle = Math.random() * Math.PI * 2;
                this.dx = Math.cos(angle) * speed;
                this.dy = Math.sin(angle) * speed;
                this.changeDirTimer = 0;
            }

            this.x += this.dx;
            this.y += this.dy;

            const margin = 8;
            if (this.x < coop.x + margin) { this.x = coop.x + margin; this.dx = Math.abs(this.dx); }
            if (this.x + this.width > coop.x + coop.width - margin) { this.x = coop.x + coop.width - this.width - margin; this.dx = -Math.abs(this.dx); }
            if (this.y < coop.y + margin) { this.y = coop.y + margin; this.dy = Math.abs(this.dy); }
            if (this.y + this.height > coop.y + coop.height - margin) { this.y = coop.y + coop.height - this.height - margin; this.dy = -Math.abs(this.dy); }
            return;
        }

        // Carried by the player: held above her head until dropped at the coop.
        // The golden timer is paused while carried, to reward a successful catch.
        if (this.carried) {
            const targetX = player.x + player.width / 2 - this.width / 2;
            const targetY = player.y - this.height - 2;
            this.x += (targetX - this.x) * 0.35;
            this.y += (targetY - this.y) * 0.35;
            this.dx = player.facingLeft ? -1 : 1;
            this.dy = 0;
            this.fleeing = false;
            this.alertTimer = 0;
            this.stuckFrames = 0;
            this.escapeTimer = 0;
            return;
        }

        // Gardé par le chien : l'animal, rassuré, attend sur place que Manon vienne le toucher
        if (this.guarded) {
            this.fleeing = false;
            this.alertTimer = 0;
            this.spawnGoldenSparkle();
            return;
        }

        // Herded by the dog: walks toward the coop via A* pathfinding (bridges & obstacles).
        // Placed BEFORE the golden timer so a golden hen escorted by the dog never expires!
        if (this.herded) {
            this.fleeing = false;
            this.alertTimer = 0;
            this.spawnGoldenSparkle();

            if (rectsOverlap(this.x, this.y, this.width, this.height, coop.x, coop.y, coop.width, coop.height)) {
                deliverAnimalToCoop(this, 'dog');
                return;
            }

            if (collidesWithEnvironment(this.x, this.y, this.width, this.height)) {
                nudgeOutOfObstacles(this);
            }

            const prevX = this.x;
            const prevY = this.y;
            const cx = this.x + this.width / 2;
            const cy = this.y + this.height / 2;
            const coopCx = coop.x + coop.width / 2;
            const coopCy = coop.y + coop.height / 2;

            if (!this.herdPath || this.herdPath.length === 0) {
                this.herdPath = findNavPath(cx, cy, coopCx, coopCy);
            }

            while (this.herdPath.length > 1 && Math.hypot(this.herdPath[0].x - cx, this.herdPath[0].y - cy) < 18) {
                this.herdPath.shift();
            }

            const target = this.herdPath.length > 0 ? this.herdPath[0] : getHerdedTarget(this);
            const tdx = target.x - cx;
            const tdy = target.y - cy;
            const tdist = Math.hypot(tdx, tdy);
            if (tdist > 1) {
                const stepX = (tdx / tdist) * this.herdSpeed;
                const stepY = (tdy / tdist) * this.herdSpeed;
                const blockedX = collidesWithEnvironment(this.x + stepX, this.y, this.width, this.height);
                const blockedY = collidesWithEnvironment(this.x, this.y + stepY, this.width, this.height);
                if (!blockedX) this.x += stepX;
                if (!blockedY) this.y += stepY;
                if (blockedX && blockedY) {
                    const escapeAngle = chooseClearEscapeAngle(this, Math.atan2(stepY, stepX));
                    const ex = Math.cos(escapeAngle) * this.herdSpeed;
                    const ey = Math.sin(escapeAngle) * this.herdSpeed;
                    if (!collidesWithEnvironment(this.x + ex, this.y + ey, this.width, this.height)) {
                        this.x += ex;
                        this.y += ey;
                    } else {
                        nudgeOutOfObstacles(this);
                    }
                }
                this.dx = stepX;
                this.dy = stepY;
            }

            const moved = Math.hypot(this.x - prevX, this.y - prevY);
            if (moved < 0.25) {
                this.herdStuckFrames++;
                if (this.herdStuckFrames >= 14) {
                    this.herdStuckFrames = 0;
                    nudgeOutOfObstacles(this);
                    this.herdPath = findNavPath(this.x + this.width / 2, this.y + this.height / 2, coopCx, coopCy);
                    if (this.herdPath.length > 0) {
                        const nudgeTarget = this.herdPath[0];
                        const na = chooseClearEscapeAngle(this, Math.atan2(nudgeTarget.y - (this.y + this.height / 2), nudgeTarget.x - (this.x + this.width / 2)));
                        const nx = this.x + Math.cos(na) * this.herdSpeed * 2;
                        const ny = this.y + Math.sin(na) * this.herdSpeed * 2;
                        if (!collidesWithEnvironment(nx, ny, this.width, this.height)) {
                            this.x = nx;
                            this.y = ny;
                        }
                    }
                }
            } else {
                this.herdStuckFrames = 0;
            }
            return;
        }

        // Golden Chicken timer + sparkle trail (only ticks while wild & game is active)
        if (this.type === 'golden') {
            this.spawnGoldenSparkle();
            if (!gameWon && this.lifeTime > 0) {
                this.lifeTime--;
                if (this.lifeTime <= 0) {
                    spawnCaptureParticles(this.x + this.width / 2, this.y + this.height / 2);
                    this.removed = true;
                    return;
                }
            }
        }

        // Ensure wild animals are never trapped inside an obstacle/river
        if (collidesWithEnvironment(this.x, this.y, this.width, this.height)) {
            nudgeOutOfObstacles(this);
        }

        // Calculate distance to player
        if (this.alertTimer > 0) this.alertTimer--;
        if (this.alertCooldown > 0) this.alertCooldown--;

        const prevX = this.x;
        const prevY = this.y;
        const dx = (this.x + this.width / 2) - (player.x + player.width / 2);
        const dy = (this.y + this.height / 2) - (player.y + player.height / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (this.escapeTimer > 0) {
            this.escapeTimer--;
            const speed = this.speed * (dist < 160 ? this.fleeMultiplier : 1);
            this.dx = Math.cos(this.escapeAngle) * speed;
            this.dy = Math.sin(this.escapeAngle) * speed;
            this.fleeing = (dist < 160);
        } else if (dist < 160) {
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

        // Move with obstacle & river avoidance (slide/steer instead of pinning)
        const nextX = this.x + this.dx;
        const blockedX = collidesWithEnvironment(nextX, this.y, this.width, this.height);
        if (!blockedX) {
            this.x = nextX;
        } else if (!this.fleeing) {
            this.dx = -this.dx;
        }

        const nextY = this.y + this.dy;
        const blockedY = collidesWithEnvironment(this.x, nextY, this.width, this.height);
        if (!blockedY) {
            this.y = nextY;
        } else if (!this.fleeing) {
            this.dy = -this.dy;
        }

        const moved = Math.hypot(this.x - prevX, this.y - prevY);
        if ((blockedX && blockedY) || moved < 0.25) {
            this.stuckFrames++;
            if ((blockedX && blockedY) || this.stuckFrames >= 10) {
                this.stuckFrames = 0;
                const desiredAngle = Math.atan2(this.dy, this.dx);
                this.escapeAngle = chooseClearEscapeAngle(this, desiredAngle + (Math.random() < 0.5 ? 0.9 : -0.9));
                this.escapeTimer = 26;
                this.dx = Math.cos(this.escapeAngle) * this.speed;
                this.dy = Math.sin(this.escapeAngle) * this.speed;
            }
        } else {
            this.stuckFrames = 0;
        }
    }

    draw() {
        const spriteName = this.type === 'rabbit' ? 'rabbit' : (this.type === 'golden' ? 'golden' : 'chicken');
        const isBird = this.type !== 'rabbit';
        const size = this.captured ? 24 : 48;
        const t = performance.now() / 1000 + this.animPhase;
        const flipX = this.carried ? player.facingLeft : this.dx < 0;

        let animName = 'idle';
        let frameIndex = null;
        let offsetY = 0;

        if (this.carried) {
            // Se débat doucement au-dessus de la tête de la joueuse
            animName = isBird ? 'peck' : 'idle';
            offsetY = Math.sin(t * 9) > 0 ? -2 : 0;
        } else if (this.captured) {
            animName = isBird ? 'peck' : 'idle';
        } else if (!isBird) {
            // Lapin : cycle de saut (crouch -> impulsion -> sommet -> retombée)
            const cycleSpeed = this.fleeing ? 2.9 : 1.5;
            const phase = ((t * cycleSpeed) % 1 + 1) % 1;
            const hop = Math.sin(phase * Math.PI);
            offsetY = -hop * (this.fleeing ? 10 : 6);
            frameIndex = Math.min(3, Math.floor(phase * 4));
            animName = 'hop';
        } else if (this.fleeing || this.herded) {
            animName = 'run';
        } else {
            animName = 'peck';
        }

        ctx.save();
        const drawX = Math.round(this.x + (this.width - size) / 2);
        const drawY = Math.round(this.y + (this.height - size) / 2 + offsetY);
        const cx = drawX + size / 2;
        const groundY = this.y + this.height - 2;

        // Grounded shadow that shrinks when jumping/hopping (none while carried)
        if (!this.carried) {
            const jumpHeight = Math.max(0, -offsetY);
            const shadowScale = Math.max(0.55, 1 - jumpHeight * 0.035);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            ctx.beginPath();
            ctx.ellipse(cx, groundY, (size * 0.32) * shadowScale, (size * 0.11) * shadowScale, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // Golden Chicken rotating halo rays + orbiting sparkles
        if (this.type === 'golden' && !this.captured && !this.carried) {
            const haloY = drawY + size / 2;
            ctx.save();
            ctx.translate(cx, haloY);
            ctx.rotate(t * 1.4);
            for (let i = 0; i < 6; i++) {
                ctx.rotate(Math.PI / 3);
                const grad = ctx.createLinearGradient(0, 0, 0, -size * 0.85);
                grad.addColorStop(0, 'rgba(255, 223, 70, 0.55)');
                grad.addColorStop(1, 'rgba(255, 215, 0, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(-4, 0);
                ctx.lineTo(0, -size * 0.85);
                ctx.lineTo(4, 0);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();

            ctx.shadowBlur = 14 + Math.sin(t * 6) * 6;
            ctx.shadowColor = '#ffd700';
        }

        // Speed/dust puff trail when fleeing
        if (!this.captured && !this.carried && this.fleeing) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            const dir = flipX ? 1 : -1;
            const trailX = cx + dir * (size * 0.38);
            const trailY = drawY + size * 0.62;
            for (let i = 0; i < 2; i++) {
                const len = 6 + ((Math.sin(t * 20 + i * 2) + 1) * 4);
                ctx.beginPath();
                ctx.moveTo(trailX, trailY + i * 7 - 4);
                ctx.lineTo(trailX + dir * len, trailY + i * 7 - 4);
                ctx.stroke();
            }
            ctx.restore();
        }

        drawSprite(spriteName, animName, drawX, drawY, size, size, flipX, t, frameIndex);

        // Orbiting golden star for Golden Chicken
        if (this.type === 'golden' && !this.captured && !this.carried) {
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#fff8c4';
            for (let i = 0; i < 2; i++) {
                const a = t * 3.5 + i * Math.PI;
                const sx = cx + Math.cos(a) * (size * 0.45);
                const sy = drawY + size * 0.25 + Math.sin(a * 1.5) * 6;
                const sr = 2.5 + Math.sin(t * 10 + i) * 1;
                ctx.beginPath();
                ctx.arc(sx, sy, sr, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Micro-reaction bubble ('!') when startled by the player
        if (!this.captured && !this.carried && this.alertTimer > 0) {
            const floatY = (36 - this.alertTimer) * 0.25;
            const bx = cx;
            const by = drawY - 8 - floatY;
            ctx.globalAlpha = Math.min(1, this.alertTimer / 10);
            ctx.fillStyle = '#ff4757';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bx, by, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.font = "bold 13px Outfit, sans-serif";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', bx, by + 0.5);
        }
        ctx.restore();
    }
}

class Fox {
    constructor() {
        // Start at random edge of the world
        if (Math.random() < 0.5) {
            this.x = (Math.random() < 0.5) ? -50 : WORLD_WIDTH + 50;
            this.y = Math.random() * WORLD_HEIGHT;
        } else {
            this.x = Math.random() * WORLD_WIDTH;
            this.y = (Math.random() < 0.5) ? -50 : WORLD_HEIGHT + 50;
        }

        this.width = 50;
        this.height = 50;
        this.speed = 0.95;
        this.state = 'hunting';
        this.movingLeft = false;
        this.distToCoop = 999;
        this.stolenType = null; // Animal emporté au poulailler (dessiné dans ses pattes en fuyant)
        this.stolenData = null; // { type, stolenPoints, penalty, recoveredPoints }
        this.stuckFrames = 0;
        this.escapeTimer = 0;
        this.escapeAngle = 0;
    }

    update() {
        const coopCx = coop.x + coop.width / 2;
        const coopCy = coop.y + coop.height / 2;
        const foxCx = this.x + this.width / 2;
        const foxCy = this.y + this.height / 2;

        if (this.state === 'hunting') {
            const dx = coopCx - foxCx;
            const dy = coopCy - foxCy;
            this.distToCoop = Math.sqrt(dx * dx + dy * dy);
            const angle = Math.atan2(dy, dx);
            const insideBounds = this.x > 14 && this.y > 14 &&
                this.x + this.width < WORLD_WIDTH - 14 && this.y + this.height < WORLD_HEIGHT - 14;

            if (insideBounds && collidesWithEnvironment(this.x, this.y, this.width, this.height, true, true)) {
                nudgeOutOfObstacles(this, true, true);
            }

            const prevX = this.x;
            const prevY = this.y;
            const moveAngle = this.escapeTimer > 0 ? this.escapeAngle : angle;
            if (this.escapeTimer > 0) this.escapeTimer--;

            const stepX = Math.cos(moveAngle) * this.speed;
            const stepY = Math.sin(moveAngle) * this.speed;
            this.movingLeft = stepX < 0;

            // Foxes can enter from off-map and cross the river, while steering safely around rocks/trees/house
            const nextX = this.x + stepX;
            const blockedX = collidesWithEnvironment(nextX, this.y, this.width, this.height, true, true);
            if (!blockedX) {
                this.x = nextX;
            }

            const nextY = this.y + stepY;
            const blockedY = collidesWithEnvironment(this.x, nextY, this.width, this.height, true, true);
            if (!blockedY) {
                this.y = nextY;
            }

            const moved = Math.hypot(this.x - prevX, this.y - prevY);
            if ((blockedX && blockedY) || moved < 0.2) {
                this.stuckFrames++;
                if ((blockedX && blockedY) || this.stuckFrames >= 10) {
                    this.stuckFrames = 0;
                    this.escapeAngle = chooseClearEscapeAngle(this, angle + (Math.random() < 0.5 ? 0.9 : -0.9), true, true);
                    this.escapeTimer = 28;
                }
            } else {
                this.stuckFrames = 0;
            }

            // Manon fait fuir le renard (+1 point si elle court vers lui)
            if (rectsOverlap(player.x, player.y, player.width, player.height, this.x, this.y, this.width, this.height)) {
                scareFoxAway(this, true);
                return;
            }

            // Steal an animal actually held in the coop (and its points)
            if (this.distToCoop < 55) {
                const pennedAnimals = animals.filter(a => a.captured);
                if (pennedAnimals.length > 0) {
                    const victim = pennedAnimals[Math.floor(Math.random() * pennedAnimals.length)];
                    const victimIndex = animals.indexOf(victim);
                    if (victimIndex >= 0) animals.splice(victimIndex, 1);
                    const stolenPoints = Math.min(victim.points, score);
                    score = Math.max(0, score - stolenPoints);
                    const penalty = getRecoveryPenalty(victim.type);
                    const recoveredPoints = Math.max(0, stolenPoints - penalty);
                    this.stolenType = victim.type;
                    this.stolenData = {
                        type: victim.type,
                        stolenPoints,
                        penalty,
                        recoveredPoints
                    };
                    floatingTexts.push(new FloatingText(coopCx, coop.y - 16, "-" + stolenPoints + " 🦊", "#ff4757"));
                    showHudMessage("🦊 Le renard emporte " + animalWithArticle(victim.type) + " ! -" + stolenPoints + " point" + (stolenPoints > 1 ? "s" : "") + " — Rattrapez-le !", "#ff6b6b");
                    triggerShake();
                    playFoxSound();
                    // A new wild animal appears to keep the forest populated
                    animals.push(new Animal(Math.random() > 0.45 ? 'chicken' : 'rabbit'));
                }
                this.state = 'fleeing';
            }
        } else if (this.state === 'fleeing') {
            const dx = foxCx - coopCx;
            const dy = foxCy - coopCy;
            const angle = Math.atan2(dy, dx);
            // Carrying a stolen animal slows the fox down enough to be chased and intercepted
            const fleeSpeed = this.stolenData ? (this.speed * 1.45) : (this.speed * 2.1);
            this.x += Math.cos(angle) * fleeSpeed;
            this.y += Math.sin(angle) * fleeSpeed;
            this.movingLeft = Math.cos(angle) < 0;

            // Player catches a fleeing thief fox to recover the stolen animal (with penalty)
            if (this.stolenData &&
                rectsOverlap(player.x, player.y, player.width, player.height, this.x, this.y, this.width, this.height, 8)) {
                recoverStolenAnimal(this);
            }
        }
    }

    draw() {
        const t = performance.now() / 1000;
        const isFleeing = this.state === 'fleeing';
        const drawX = this.x + 1;
        const drawY = this.y + 2;
        const cx = drawX + 24;
        const groundY = this.y + this.height - 3;

        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.ellipse(cx, groundY, this.width * 0.4, this.height * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle menacing crimson aura when stalking near the coop
        if (this.state === 'hunting' && this.distToCoop < 300) {
            const pulse = 0.2 + Math.sin(t * 3) * 0.1;
            const aura = ctx.createRadialGradient(cx, drawY + 26, 4, cx, drawY + 26, this.width * 0.72);
            aura.addColorStop(0, `rgba(255, 45, 45, ${pulse})`);
            aura.addColorStop(1, 'rgba(255, 0, 0, 0)');
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, drawY + 26, this.width * 0.72, 0, Math.PI * 2);
            ctx.fill();
        }

        // Speed lines when fleeing
        if (isFleeing) {
            const dir = this.movingLeft ? 1 : -1;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            for (let i = 0; i < 3; i++) {
                const lx = cx + dir * (this.width * 0.48);
                const ly = drawY + 14 + i * 9;
                const len = 8 + ((Math.sin(t * 12 + i) + 1) * 5);
                ctx.beginPath();
                ctx.moveTo(lx, ly);
                ctx.lineTo(lx + dir * len, ly);
                ctx.stroke();
            }
        }

        drawSprite('fox', isFleeing ? 'flee' : 'hunt', drawX, drawY, 48, 48, this.movingLeft, t);

        // Animal volé au poulailler : visible dans les pattes du renard qui s'enfuit (+ halo pour montrer qu'on peut le rattraper)
        if (this.stolenData) {
            const pulse = 0.28 + Math.sin(t * 8) * 0.14;
            ctx.save();
            ctx.strokeStyle = `rgba(255, 215, 0, ${pulse + 0.4})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(cx, drawY + 24, this.width * 0.62, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        if (this.stolenType) {
            const stolenSprite = this.stolenType === 'chicken' ? 'chicken' : (this.stolenType === 'golden' ? 'golden' : 'rabbit');
            const stolenAnim = this.stolenType === 'rabbit' ? 'idle' : 'peck';
            const ss = 24;
            const stolenX = drawX + (this.movingLeft ? -8 : 32);
            const stolenY = drawY + 28 + (Math.sin(t * 16) > 0 ? -1 : 0);
            drawSprite(stolenSprite, stolenAnim, stolenX, stolenY, ss, ss, this.movingLeft, t);
        }
        if (this.stolenData) {
            const bx = cx;
            const by = drawY - 10 + Math.sin(t * 10) * 2;
            ctx.save();
            ctx.fillStyle = '#ffa502';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bx, by, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = "bold 13px Outfit, sans-serif";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', bx, by + 0.5);
            ctx.restore();
        }

        // Œil rouge luisant quand le renard rôde près du poulailler
        if (this.state === 'hunting' && this.distToCoop < 300) {
            const eyeX = drawX + (this.movingLeft ? 11 : 37);
            const eyeY = drawY + 22;
            ctx.fillStyle = '#ff2e2e';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ff0000';
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#ffe6e6';
            ctx.beginPath();
            ctx.arc(eyeX - 0.6, eyeY - 0.8, 0.9, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}
