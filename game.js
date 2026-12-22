// ============================================
// IRUMIS: L'ASCENSION - Game Engine
// ============================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

// ============================================
// CLASS DEFINITIONS
// ============================================

const CLASSES = {
    archer: {
        name: 'Archer',
        icon: '🏹',
        color: '#4ecdc4',
        maxHealth: 80,
        maxMana: 100,
        speed: 4.5,
        jumpPower: 12,
        attackType: 'projectile',
        attackDamage: 15,
        attackCost: 10,
        attackCooldown: 25,
        projectileSpeed: 10,
        description: 'Tire des flèches à distance'
    },
    knight: {
        name: 'Chevalier',
        icon: '⚔️',
        color: '#95a5a6',
        maxHealth: 150,
        maxMana: 50,
        speed: 3,
        jumpPower: 11,
        attackType: 'melee',
        attackDamage: 30,
        attackCost: 15,
        attackCooldown: 35,
        attackRange: 70,
        description: 'Frappe à l\'épée massive'
    },
    assassin: {
        name: 'Assassin',
        icon: '🗡️',
        color: '#2d3436',
        maxHealth: 60,
        maxMana: 80,
        speed: 6,
        jumpPower: 13,
        attackType: 'dash',
        attackDamage: 25,
        attackCost: 20,
        attackCooldown: 20,
        description: 'Frappe rapide avec dash'
    },
    necromancer: {
        name: 'Nécromancien',
        icon: '💀',
        color: '#6c5ce7',
        maxHealth: 90,
        maxMana: 150,
        speed: 3.5,
        jumpPower: 11,
        attackType: 'drain',
        attackDamage: 20,
        attackCost: 25,
        attackCooldown: 40,
        projectileSpeed: 7,
        description: 'Draine la vie des ennemis'
    },
    mage: {
        name: 'Mage',
        icon: '🔥',
        color: '#e17055',
        maxHealth: 70,
        maxMana: 120,
        speed: 3.5,
        jumpPower: 11,
        attackType: 'fireball',
        attackDamage: 35,
        attackCost: 30,
        attackCooldown: 45,
        projectileSpeed: 8,
        description: 'Lance des boules de feu'
    }
};

// ============================================
// GAME STATE
// ============================================

const game = {
    state: 'title', // title, classSelect, playing, gameOver, victory
    selectedClass: null,
    player: null,
    enemies: [],
    projectiles: [],
    particles: [],
    effects: [],
    keys: {},
    cameraY: 0,
    altitude: 0,
    maxAltitude: 1000,
    enemiesDefeated: 0,
    gameTime: 0,
    bossSpawned: false,
    boss: null
};

// ============================================
// PLAYER CLASS
// ============================================

class Player {
    constructor(classKey) {
        const cls = CLASSES[classKey];
        this.classKey = classKey;
        this.cls = cls;
        this.x = W / 2;
        this.y = H - 100;
        this.width = 40;
        this.height = 60;
        this.health = cls.maxHealth;
        this.maxHealth = cls.maxHealth;
        this.mana = cls.maxMana;
        this.maxMana = cls.maxMana;
        this.vx = 0;
        this.vy = 0;
        this.onGround = false;
        this.facing = 1;
        this.attackCooldown = 0;
        this.invincible = 0;
        this.animTime = 0;
        this.isAttacking = false;
        this.attackAnimTime = 0;
    }

    update() {
        this.animTime += 0.1;
        if (this.attackCooldown > 0) this.attackCooldown--;
        if (this.invincible > 0) this.invincible--;
        if (this.attackAnimTime > 0) {
            this.attackAnimTime--;
            if (this.attackAnimTime === 0) this.isAttacking = false;
        }

        // Movement
        const speed = this.cls.speed;
        this.vx = 0;
        if (game.keys['arrowleft'] || game.keys['a']) {
            this.vx = -speed;
            this.facing = -1;
        }
        if (game.keys['arrowright'] || game.keys['d']) {
            this.vx = speed;
            this.facing = 1;
        }

        // Jump
        if ((game.keys['arrowup'] || game.keys['w'] || game.keys[' ']) && this.onGround) {
            this.vy = -this.cls.jumpPower;
            this.onGround = false;
        }

        // Gravity
        this.vy += 0.5;
        this.x += this.vx;
        this.y += this.vy;

        // Boundaries
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > W) this.x = W - this.width;

        // Ground collision (mountain platforms)
        this.onGround = false;
        const groundY = this.getGroundY();
        if (this.y + this.height >= groundY) {
            this.y = groundY - this.height;
            this.vy = 0;
            this.onGround = true;
        }

        // Mana regen
        if (this.mana < this.maxMana) {
            this.mana = Math.min(this.maxMana, this.mana + 0.3);
        }

        // Attack
        if ((game.keys['j'] || game.keys['x']) && this.attackCooldown === 0 && this.mana >= this.cls.attackCost) {
            this.attack();
        }

        // Update altitude based on height climbed
        game.altitude = Math.max(game.altitude, Math.floor((H - 100 - this.y) / 5));
    }

    getGroundY() {
        // Mountain terrain - varies with altitude
        const baseY = H - 50;
        const terrainOffset = Math.sin(this.x * 0.01) * 30 + Math.sin(this.x * 0.03) * 15;
        return baseY + terrainOffset - (game.altitude * 0.1);
    }

    attack() {
        this.mana -= this.cls.attackCost;
        this.attackCooldown = this.cls.attackCooldown;
        this.isAttacking = true;
        this.attackAnimTime = 15;

        const attackX = this.x + this.width / 2 + this.facing * 30;
        const attackY = this.y + this.height / 2;

        switch (this.cls.attackType) {
            case 'projectile':
                game.projectiles.push(new Projectile(
                    attackX, attackY, this.facing * this.cls.projectileSpeed, 0,
                    this.cls.attackDamage, this.cls.color, 'arrow', this
                ));
                break;
            case 'melee':
                this.meleeAttack(attackX, attackY);
                break;
            case 'dash':
                this.dashAttack();
                break;
            case 'drain':
                game.projectiles.push(new Projectile(
                    attackX, attackY, this.facing * this.cls.projectileSpeed, 0,
                    this.cls.attackDamage, '#a29bfe', 'drain', this
                ));
                break;
            case 'fireball':
                game.projectiles.push(new Projectile(
                    attackX, attackY, this.facing * this.cls.projectileSpeed, 0,
                    this.cls.attackDamage, '#ff7675', 'fireball', this
                ));
                break;
        }
    }

    meleeAttack(x, y) {
        const range = this.cls.attackRange;
        game.effects.push(new MeleeEffect(x, y, this.facing, range, this.cls.color));
        for (const enemy of game.enemies) {
            const dist = Math.abs(enemy.x + enemy.width/2 - x);
            const yDist = Math.abs(enemy.y + enemy.height/2 - y);
            if (dist < range && yDist < 50 && Math.sign(enemy.x - this.x) === this.facing) {
                enemy.takeDamage(this.cls.attackDamage, this);
            }
        }
        if (game.boss) {
            const dist = Math.abs(game.boss.x + game.boss.width/2 - x);
            if (dist < range + 30) {
                game.boss.takeDamage(this.cls.attackDamage, this);
            }
        }
    }

    dashAttack() {
        const dashDist = 100;
        const oldX = this.x;
        this.x += this.facing * dashDist;
        this.x = Math.max(0, Math.min(W - this.width, this.x));
        game.effects.push(new DashEffect(oldX, this.y, this.x, this.cls.color));
        for (const enemy of game.enemies) {
            if (this.x < enemy.x + enemy.width && this.x + this.width > enemy.x) {
                enemy.takeDamage(this.cls.attackDamage * 1.5, this);
            }
        }
        if (game.boss && this.x < game.boss.x + game.boss.width && this.x + this.width > game.boss.x) {
            game.boss.takeDamage(this.cls.attackDamage * 1.5, this);
        }
    }

    takeDamage(amount) {
        if (this.invincible > 0) return;
        this.health -= amount;
        this.invincible = 30;
        spawnParticles(this.x + this.width/2, this.y + this.height/2, '#ff4444', 10);
        if (this.health <= 0) {
            this.health = 0;
            game.state = 'gameOver';
        }
    }

    heal(amount) {
        this.health = Math.min(this.maxHealth, this.health + amount);
    }

    draw() {
        if (this.invincible > 0 && Math.floor(this.invincible / 3) % 2 === 0) return;

        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        ctx.scale(this.facing, 1);

        const bob = Math.sin(this.animTime) * 2;
        const c = this.cls.color;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(0, this.height/2 + 5, 20, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body
        ctx.fillStyle = c;
        ctx.strokeStyle = '#1a1a2e';
        ctx.lineWidth = 2;

        if (this.classKey === 'knight') {
            // Knight - bulky armor
            ctx.fillRect(-18, -25 + bob, 36, 45);
            ctx.strokeRect(-18, -25 + bob, 36, 45);
            // Helmet
            ctx.fillStyle = '#7f8c8d';
            ctx.fillRect(-12, -40 + bob, 24, 18);
            ctx.strokeRect(-12, -40 + bob, 24, 18);
            // Sword
            if (this.isAttacking) {
                ctx.save();
                ctx.rotate(-0.5 + (15 - this.attackAnimTime) * 0.1);
                ctx.fillStyle = '#ecf0f1';
                ctx.fillRect(18, -20, 6, 40);
                ctx.restore();
            } else {
                ctx.fillStyle = '#bdc3c7';
                ctx.fillRect(20, -15, 5, 35);
            }
        } else if (this.classKey === 'archer') {
            // Archer - hooded figure
            ctx.beginPath();
            ctx.moveTo(-15, -30 + bob);
            ctx.lineTo(15, -30 + bob);
            ctx.lineTo(20, 20 + bob);
            ctx.lineTo(-20, 20 + bob);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Hood
            ctx.fillStyle = '#2d3436';
            ctx.beginPath();
            ctx.arc(0, -35 + bob, 14, Math.PI, 0);
            ctx.fill();
            // Bow
            ctx.strokeStyle = '#8b4513';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(22, -5 + bob, 18, -Math.PI/3, Math.PI/3);
            ctx.stroke();
        } else if (this.classKey === 'assassin') {
            // Assassin - sleek dark figure
            ctx.fillStyle = '#2d3436';
            ctx.fillRect(-12, -25 + bob, 24, 45);
            ctx.strokeRect(-12, -25 + bob, 24, 45);
            // Mask
            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(-10, -38 + bob, 20, 14);
            // Eyes
            ctx.fillStyle = '#e74c3c';
            ctx.fillRect(-6, -33 + bob, 4, 3);
            ctx.fillRect(2, -33 + bob, 4, 3);
            // Daggers
            ctx.fillStyle = '#bdc3c7';
            ctx.fillRect(14, -10, 4, 20);
            ctx.fillRect(-18, -10, 4, 20);
        } else if (this.classKey === 'necromancer') {
            // Necromancer - robed figure
            ctx.fillStyle = '#6c5ce7';
            ctx.beginPath();
            ctx.moveTo(-18, -30 + bob);
            ctx.lineTo(18, -30 + bob);
            ctx.lineTo(25, 25 + bob);
            ctx.lineTo(-25, 25 + bob);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Skull face
            ctx.fillStyle = '#dfe6e9';
            ctx.beginPath();
            ctx.arc(0, -35 + bob, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2d3436';
            ctx.fillRect(-6, -38 + bob, 4, 5);
            ctx.fillRect(2, -38 + bob, 4, 5);
            // Staff
            ctx.strokeStyle = '#5d4037';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(25, -40 + bob);
            ctx.lineTo(25, 25 + bob);
            ctx.stroke();
            ctx.fillStyle = '#a29bfe';
            ctx.beginPath();
            ctx.arc(25, -45 + bob, 6, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.classKey === 'mage') {
            // Mage - robed with fire theme
            ctx.fillStyle = '#e17055';
            ctx.beginPath();
            ctx.moveTo(-16, -30 + bob);
            ctx.lineTo(16, -30 + bob);
            ctx.lineTo(22, 25 + bob);
            ctx.lineTo(-22, 25 + bob);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Hat
            ctx.fillStyle = '#d63031';
            ctx.beginPath();
            ctx.moveTo(-15, -35 + bob);
            ctx.lineTo(0, -60 + bob);
            ctx.lineTo(15, -35 + bob);
            ctx.closePath();
            ctx.fill();
            // Staff with fire
            ctx.strokeStyle = '#5d4037';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(24, -35 + bob);
            ctx.lineTo(24, 25 + bob);
            ctx.stroke();
            const flicker = Math.sin(this.animTime * 3) * 3;
            ctx.fillStyle = '#fdcb6e';
            ctx.beginPath();
            ctx.arc(24, -42 + bob + flicker, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e17055';
            ctx.beginPath();
            ctx.arc(24, -42 + bob + flicker, 4, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }
}

// ============================================
// PROJECTILE CLASS
// ============================================

class Projectile {
    constructor(x, y, vx, vy, damage, color, type, owner) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.damage = damage;
        this.color = color;
        this.type = type;
        this.owner = owner;
        this.width = type === 'fireball' ? 20 : 15;
        this.height = type === 'fireball' ? 20 : 8;
        this.life = 60;
        this.dead = false;
        this.animTime = 0;
    }

    update() {
        this.animTime += 0.2;
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
        if (this.life <= 0 || this.x < -50 || this.x > W + 50) {
            this.dead = true;
        }

        // Trail particles
        if (this.type === 'fireball' && Math.random() < 0.5) {
            game.particles.push(new Particle(
                this.x, this.y, (Math.random()-0.5)*2, (Math.random()-0.5)*2,
                '#fdcb6e', 15, 0.15
            ));
        }

        // Collision with enemies (only player projectiles)
        if (this.type !== 'enemy') {
            for (const enemy of game.enemies) {
                if (this.x < enemy.x + enemy.width && this.x + this.width > enemy.x &&
                    this.y < enemy.y + enemy.height && this.y + this.height > enemy.y) {
                    enemy.takeDamage(this.damage, this.owner);
                    if (this.type === 'drain' && this.owner) {
                        this.owner.heal(this.damage * 0.5);
                    }
                    if (this.type === 'fireball') {
                        this.explode();
                    }
                    this.dead = true;
                    break;
                }
            }
        }

        // Collision with player (enemy projectiles)
        if (this.type === 'enemy' && game.player) {
            const p = game.player;
            if (this.x < p.x + p.width && this.x + this.width > p.x &&
                this.y < p.y + p.height && this.y + this.height > p.y) {
                p.takeDamage(this.damage);
                this.dead = true;
            }
        }

        // Collision with boss (only player projectiles)
        if (game.boss && this.type !== 'enemy' && !this.dead) {
            const b = game.boss;
            if (this.x < b.x + b.width && this.x + this.width > b.x &&
                this.y < b.y + b.height && this.y + this.height > b.y) {
                b.takeDamage(this.damage, this.owner);
                if (this.type === 'drain' && this.owner) {
                    this.owner.heal(this.damage * 0.5);
                }
                if (this.type === 'fireball') {
                    this.explode();
                }
                this.dead = true;
            }
        }
    }

    explode() {
        for (let i = 0; i < 20; i++) {
            const angle = (Math.PI * 2 * i) / 20;
            game.particles.push(new Particle(
                this.x + this.width/2, this.y + this.height/2,
                Math.cos(angle) * 4, Math.sin(angle) * 4,
                i % 2 === 0 ? '#fdcb6e' : '#e17055', 25, 0.2
            ));
        }
        // AoE damage
        for (const enemy of game.enemies) {
            const dist = Math.hypot(enemy.x + enemy.width/2 - this.x, enemy.y + enemy.height/2 - this.y);
            if (dist < 80) {
                enemy.takeDamage(this.damage * 0.5, this.owner);
            }
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);

        if (this.type === 'arrow') {
            ctx.rotate(this.vx > 0 ? 0 : Math.PI);
            ctx.fillStyle = '#8b4513';
            ctx.fillRect(-10, -2, 20, 4);
            ctx.fillStyle = '#bdc3c7';
            ctx.beginPath();
            ctx.moveTo(10, -5);
            ctx.lineTo(18, 0);
            ctx.lineTo(10, 5);
            ctx.closePath();
            ctx.fill();
            // Fletching
            ctx.fillStyle = '#e74c3c';
            ctx.fillRect(-12, -4, 4, 8);
        } else if (this.type === 'drain') {
            const pulse = Math.sin(this.animTime) * 3;
            ctx.fillStyle = this.color;
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(0, 0, 8 + pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2d3436';
            ctx.beginPath();
            ctx.arc(0, 0, 4, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'fireball') {
            const flicker = Math.sin(this.animTime * 5) * 2;
            ctx.fillStyle = '#e17055';
            ctx.shadowColor = '#e17055';
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(0, 0, 12 + flicker, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fdcb6e';
            ctx.beginPath();
            ctx.arc(0, 0, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(0, 0, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }
}

// ============================================
// ENEMY CLASS
// ============================================

class Enemy {
    constructor(x, y, type = 'grunt') {
        this.x = x;
        this.y = y;
        this.type = type;
        this.width = 35;
        this.height = 50;
        this.vx = 0;
        this.vy = 0;
        this.onGround = false;
        this.animTime = Math.random() * 10;
        this.attackCooldown = 0;
        this.dead = false;

        if (type === 'grunt') {
            this.health = 40;
            this.maxHealth = 40;
            this.speed = 1.5;
            this.damage = 10;
            this.color = '#e74c3c';
        } else if (type === 'brute') {
            this.health = 80;
            this.maxHealth = 80;
            this.speed = 1;
            this.damage = 20;
            this.color = '#8e44ad';
            this.width = 50;
            this.height = 65;
        } else if (type === 'wisp') {
            this.health = 25;
            this.maxHealth = 25;
            this.speed = 2.5;
            this.damage = 8;
            this.color = '#00cec9';
            this.flying = true;
        }
    }

    update() {
        this.animTime += 0.1;
        if (this.attackCooldown > 0) this.attackCooldown--;

        const player = game.player;
        const dx = (player.x + player.width/2) - (this.x + this.width/2);
        const dy = (player.y + player.height/2) - (this.y + this.height/2);
        const dist = Math.hypot(dx, dy);

        if (this.type === 'wisp') {
            // Flying enemy - floats toward player
            if (dist > 50) {
                this.x += (dx / dist) * this.speed;
                this.y += (dy / dist) * this.speed;
            }
            // Shoot projectile
            if (dist < 300 && this.attackCooldown === 0) {
                this.attackCooldown = 60;
                const angle = Math.atan2(dy, dx);
                game.projectiles.push(new Projectile(
                    this.x + this.width/2, this.y + this.height/2,
                    Math.cos(angle) * 5, Math.sin(angle) * 5,
                    this.damage, this.color, 'enemy', this
                ));
            }
        } else {
            // Ground enemy - walks toward player
            if (dist > 40) {
                this.vx = Math.sign(dx) * this.speed;
            } else {
                this.vx = 0;
                // Attack
                if (this.attackCooldown === 0) {
                    this.attackCooldown = 40;
                    player.takeDamage(this.damage);
                }
            }

            // Gravity
            this.vy += 0.5;
            this.x += this.vx;
            this.y += this.vy;

            // Ground collision
            const groundY = player.getGroundY();
            if (this.y + this.height >= groundY) {
                this.y = groundY - this.height;
                this.vy = 0;
            }
        }

        // Keep in bounds
        this.x = Math.max(0, Math.min(W - this.width, this.x));
    }

    takeDamage(amount, source) {
        this.health -= amount;
        spawnParticles(this.x + this.width/2, this.y + this.height/2, this.color, 8);
        if (this.health <= 0) {
            this.dead = true;
            game.enemiesDefeated++;
            spawnParticles(this.x + this.width/2, this.y + this.height/2, this.color, 20);
            // Drop health orb sometimes
            if (Math.random() < 0.3 && game.player) {
                game.effects.push(new HealthOrb(this.x + this.width/2, this.y + this.height/2));
            }
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        const bob = Math.sin(this.animTime) * 2;

        // Shadow
        if (!this.flying) {
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.ellipse(0, this.height/2 + 5, this.width/2, 6, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#1a1a2e';
        ctx.lineWidth = 2;

        if (this.type === 'grunt') {
            // demonic grunt
            ctx.fillRect(-this.width/2, -this.height/2 + bob, this.width, this.height);
            ctx.strokeRect(-this.width/2, -this.height/2 + bob, this.width, this.height);
            // Eyes
            ctx.fillStyle = '#fff';
            ctx.fillRect(-10, -15 + bob, 6, 6);
            ctx.fillRect(4, -15 + bob, 6, 6);
            ctx.fillStyle = '#000';
            ctx.fillRect(-8, -13 + bob, 3, 3);
            ctx.fillRect(6, -13 + bob, 3, 3);
            // Horns
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.moveTo(-15, -this.height/2 + bob);
            ctx.lineTo(-20, -this.height/2 - 10 + bob);
            ctx.lineTo(-10, -this.height/2 + bob);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(15, -this.height/2 + bob);
            ctx.lineTo(20, -this.height/2 - 10 + bob);
            ctx.lineTo(10, -this.height/2 + bob);
            ctx.fill();
        } else if (this.type === 'brute') {
            // Big brute
            ctx.fillRect(-this.width/2, -this.height/2 + bob, this.width, this.height);
            ctx.strokeRect(-this.width/2, -this.height/2 + bob, this.width, this.height);
            // Eyes
            ctx.fillStyle = '#fdcb6e';
            ctx.fillRect(-12, -20 + bob, 8, 8);
            ctx.fillRect(4, -20 + bob, 8, 8);
            // Fists
            ctx.fillStyle = '#2d3436';
            ctx.beginPath();
            ctx.arc(-this.width/2 - 5, 0 + bob, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(this.width/2 + 5, 0 + bob, 10, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'wisp') {
            // Floating wisp
            const glow = Math.sin(this.animTime * 3) * 5;
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(0, bob, 15 + glow, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(0, bob, 8, 0, Math.PI * 2);
            ctx.fill();
            // trailing particles
            ctx.shadowBlur = 0;
        }

        // Health bar
        if (this.health < this.maxHealth) {
            const barWidth = this.width;
            const barY = -this.height/2 - 15;
            ctx.fillStyle = '#2d3436';
            ctx.fillRect(-barWidth/2, barY, barWidth, 5);
            ctx.fillStyle = '#e74c3c';
            ctx.fillRect(-barWidth/2, barY, barWidth * (this.health / this.maxHealth), 5);
        }

        ctx.restore();
    }
}

// ============================================
// BOSS CLASS (The God)
// ============================================

class Boss {
    constructor() {
        this.x = W / 2 - 60;
        this.y = 100;
        this.width = 120;
        this.height = 150;
        this.health = 500;
        this.maxHealth = 500;
        this.phase = 1;
        this.attackTimer = 0;
        this.animTime = 0;
        this.vx = 0;
    }

    update() {
        this.animTime += 0.05;
        this.attackTimer++;

        const player = game.player;
        const hpPercent = this.health / this.maxHealth;
        this.phase = hpPercent > 0.66 ? 1 : hpPercent > 0.33 ? 2 : 3;

        // Float toward player slowly
        const targetX = player.x + player.width/2 - this.width/2;
        this.x += (targetX - this.x) * 0.005;
        this.x = Math.max(50, Math.min(W - this.width - 50, this.x));

        // Attack patterns based on phase
        if (this.attackTimer % (120 - this.phase * 20) === 0) {
            this.attack();
        }
    }

    attack() {
        const player = game.player;
        const cx = this.x + this.width/2;
        const cy = this.y + this.height/2;

        if (this.phase === 1) {
            // Throw lightning bolts at player
            const dx = player.x + player.width/2 - cx;
            const dy = player.y + player.height/2 - cy;
            const dist = Math.hypot(dx, dy);
            for (let i = -1; i <= 1; i++) {
                const angle = Math.atan2(dy, dx) + i * 0.2;
                game.projectiles.push(new Projectile(
                    cx, cy, Math.cos(angle) * 6, Math.sin(angle) * 6,
                    15, '#74b9ff', 'enemy', this
                ));
            }
        } else if (this.phase === 2) {
            // Summon minions
            for (let i = 0; i < 2; i++) {
                const ex = this.x + (i === 0 ? -50 : this.width + 20);
                game.enemies.push(new Enemy(ex, this.y + 50, 'wisp'));
            }
            spawnParticles(cx, cy, '#a29bfe', 30);
        } else {
            // Radial burst of projectiles
            for (let i = 0; i < 12; i++) {
                const angle = (Math.PI * 2 * i) / 12 + this.animTime;
                game.projectiles.push(new Projectile(
                    cx, cy, Math.cos(angle) * 5, Math.sin(angle) * 5,
                    12, '#ff7675', 'enemy', this
                ));
            }
        }
    }

    takeDamage(amount, source) {
        this.health -= amount;
        spawnParticles(
            this.x + this.width/2 + (Math.random()-0.5)*this.width,
            this.y + this.height/2 + (Math.random()-0.5)*this.height,
            '#ffd700', 5
        );
        if (this.health <= 0) {
            this.health = 0;
            game.state = 'victory';
            for (let i = 0; i < 100; i++) {
                spawnParticles(
                    this.x + Math.random() * this.width,
                    this.y + Math.random() * this.height,
                    ['#ffd700', '#ff6b6b', '#a29bfe'][i % 3], 3
                );
            }
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        const float = Math.sin(this.animTime * 2) * 10;

        // Divine aura
        const auraRadius = 100 + Math.sin(this.animTime * 3) * 20;
        const gradient = ctx.createRadialGradient(0, float, 20, 0, float, auraRadius);
        gradient.addColorStop(0, 'rgba(255, 215, 0, 0.3)');
        gradient.addColorStop(1, 'rgba(255, 215, 0, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, float, auraRadius, 0, Math.PI * 2);
        ctx.fill();

        // Body - celestial being
        ctx.fillStyle = '#2d3436';
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 3;

        // Robes
        ctx.beginPath();
        ctx.moveTo(-50, -60 + float);
        ctx.lineTo(50, -60 + float);
        ctx.lineTo(70, 70 + float);
        ctx.lineTo(-70, 70 + float);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Head
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(0, -80 + float, 25, 0, Math.PI * 2);
        ctx.fill();

        // Glowing eyes
        ctx.fillStyle = '#fff';
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(-8, -85 + float, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(8, -85 + float, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Crown/halo
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, -110 + float, 35, 10, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Arms
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(-70, -40 + float, 20, 60);
        ctx.fillRect(50, -40 + float, 20, 60);

        ctx.restore();

        // Boss health bar
        const barWidth = 400;
        const barX = (W - barWidth) / 2;
        const barY = 30;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(barX - 2, barY - 2, barWidth + 4, 24);
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(barX, barY, barWidth, 20);
        const hpGradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
        hpGradient.addColorStop(0, '#ffd700');
        hpGradient.addColorStop(1, '#ff6b6b');
        ctx.fillStyle = hpGradient;
        ctx.fillRect(barX, barY, barWidth * (this.health / this.maxHealth), 20);
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 2;
        ctx.strokeRect(barX, barY, barWidth, 20);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('LE DIEU DE LA MONTAGNE', W/2, barY - 8);
    }
}

// ============================================
// PARTICLES & EFFECTS
// ============================================

class Particle {
    constructor(x, y, vx, vy, color, life, size) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.life = life;
        this.maxLife = life;
        this.size = size || 3;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.1;
        this.life--;
    }

    draw() {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - this.size/2, this.y - this.size/2, this.size, this.size);
        ctx.globalAlpha = 1;
    }
}

class MeleeEffect {
    constructor(x, y, facing, range, color) {
        this.x = x;
        this.y = y;
        this.facing = facing;
        this.range = range;
        this.color = color;
        this.life = 10;
        this.maxLife = 10;
    }

    update() {
        this.life--;
    }

    draw() {
        const alpha = this.life / this.maxLife;
        const progress = 1 - alpha;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(this.x, this.y);
        ctx.scale(this.facing, 1);
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 4;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        const startAngle = -0.8 + progress * 1.6;
        ctx.arc(0, 0, this.range * 0.7, startAngle - 0.4, startAngle + 0.4);
        ctx.stroke();
        ctx.restore();
    }
}

class DashEffect {
    constructor(x1, y, x2, color) {
        this.x1 = x1;
        this.y = y;
        this.x2 = x2;
        this.color = color;
        this.life = 15;
        this.maxLife = 15;
    }

    update() {
        this.life--;
    }

    draw() {
        const alpha = this.life / this.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha * 0.5;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 20;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.x1 + 20, this.y + 30);
        ctx.lineTo(this.x2 + 20, this.y + 30);
        ctx.stroke();
        ctx.restore();
    }
}

class HealthOrb {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.life = 300;
        this.animTime = 0;
    }

    update() {
        this.animTime += 0.1;
        this.life--;
        const player = game.player;
        if (player) {
            const dx = player.x + player.width/2 - this.x;
            const dy = player.y + player.height/2 - this.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 30) {
                player.heal(20);
                this.life = 0;
                spawnParticles(this.x, this.y, '#2ecc71', 10);
            } else if (dist < 150) {
                this.x += (dx / dist) * 2;
                this.y += (dy / dist) * 2;
            }
        }
    }

    draw() {
        const bob = Math.sin(this.animTime * 3) * 5;
        ctx.save();
        ctx.translate(this.x, this.y + bob);
        ctx.shadowColor = '#2ecc71';
        ctx.shadowBlur = 15;
        ctx.fillStyle = '#2ecc71';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-2, -6, 4, 12);
        ctx.fillRect(-6, -2, 12, 4);
        ctx.restore();
    }
}

function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 4 + 1;
        game.particles.push(new Particle(
            x, y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed - 2,
            color,
            30 + Math.random() * 20,
            2 + Math.random() * 3
        ));
    }
}

// ============================================
// BACKGROUND
// ============================================

function drawBackground() {
    // Sky gradient based on altitude
    const altRatio = game.altitude / game.maxAltitude;
    const skyGradient = ctx.createLinearGradient(0, 0, 0, H);
    skyGradient.addColorStop(0, `rgb(${26 + altRatio * 50}, ${26 + altRatio * 30}, ${46 + altRatio * 80})`);
    skyGradient.addColorStop(0.5, `rgb(${22 + altRatio * 40}, ${33 + altRatio * 20}, ${62 + altRatio * 60})`);
    skyGradient.addColorStop(1, `rgb(${15 + altRatio * 30}, ${52 + altRatio * 30}, ${96 + altRatio * 40})`);
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, W, H);

    // Stars (more visible at higher altitude)
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 50; i++) {
        const starX = (i * 137.5) % W;
        const starY = (i * 89.3) % (H * 0.6);
        const twinkle = Math.sin(game.gameTime * 0.02 + i) * 0.5 + 0.5;
        ctx.globalAlpha = twinkle * (0.3 + altRatio * 0.7);
        ctx.fillRect(starX, starY, 2, 2);
    }
    ctx.globalAlpha = 1;

    // Mountain silhouette layers
    drawMountainLayer(0.3, '#1a1a2e', 100);
    drawMountainLayer(0.5, '#16213e', 150);
    drawMountainLayer(0.7, '#0f3460', 200);

    // Ground
    const groundY = game.player ? game.player.getGroundY() : H - 50;
    ctx.fillStyle = '#2d3436';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) {
        const y = groundY + Math.sin(x * 0.01) * 30 + Math.sin(x * 0.03) * 15 - game.altitude * 0.1;
        ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Ground highlight
    ctx.strokeStyle = '#4a4a5a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
        const y = groundY + Math.sin(x * 0.01) * 30 + Math.sin(x * 0.03) * 15 - game.altitude * 0.1;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
}

function drawMountainLayer(alpha, color, height) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    const offset = game.altitude * 0.05;
    for (let x = 0; x <= W; x += 20) {
        const y = H - height + Math.sin(x * 0.005 + offset * 0.01) * 60 + Math.sin(x * 0.02) * 30;
        ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

// ============================================
// GAME FLOW
// ============================================

function startGame(classKey) {
    game.selectedClass = classKey;
    game.player = new Player(classKey);
    game.state = 'playing';
    game.enemies = [];
    game.projectiles = [];
    game.particles = [];
    game.effects = [];
    game.altitude = 0;
    game.enemiesDefeated = 0;
    game.bossSpawned = false;
    game.boss = null;

    // Hide menus, show HUD
    document.getElementById('title-screen').classList.remove('active');
    document.getElementById('class-select').classList.remove('active');
    document.getElementById('game-hud').classList.remove('hidden');
    document.getElementById('class-display').textContent = CLASSES[classKey].icon + ' ' + CLASSES[classKey].name;

    // Spawn initial enemies
    for (let i = 0; i < 3; i++) {
        spawnEnemy();
    }
}

function spawnEnemy() {
    const types = ['grunt', 'grunt', 'brute', 'wisp'];
    const type = types[Math.floor(Math.random() * types.length)];
    const x = Math.random() * (W - 100) + 50;
    const y = game.player ? game.player.getGroundY() - 100 : H - 150;
    game.enemies.push(new Enemy(x, y, type));
}

function updateHUD() {
    const player = game.player;
    if (!player) return;
    const healthPercent = (player.health / player.maxHealth) * 100;
    const manaPercent = (player.mana / player.maxMana) * 100;
    document.getElementById('health-fill').style.width = healthPercent + '%';
    document.getElementById('health-text').textContent = `${Math.ceil(player.health)}/${player.maxHealth}`;
    document.getElementById('mana-fill').style.width = manaPercent + '%';
    document.getElementById('mana-text').textContent = `${Math.ceil(player.mana)}/${player.maxMana}`;
    document.getElementById('altitude').textContent = `Altitude: ${game.altitude}m / ${game.maxAltitude}m`;
    document.getElementById('enemies-defeated').textContent = `Ennemis: ${game.enemiesDefeated}`;
}

// ============================================
// MAIN GAME LOOP
// ============================================

function gameLoop() {
    game.gameTime++;

    if (game.state === 'playing') {
        // Update player
        if (game.player) {
            game.player.update();
        }

        // Spawn enemies over time
        if (game.enemies.length < 5 && game.gameTime % 300 === 0 && !game.bossSpawned) {
            spawnEnemy();
        }

        // Spawn boss at max altitude
        if (game.altitude >= game.maxAltitude && !game.bossSpawned) {
            game.bossSpawned = true;
            game.boss = new Boss();
            game.enemies = [];
        }

        // Update enemies
        for (const enemy of game.enemies) {
            enemy.update();
        }
        game.enemies = game.enemies.filter(e => !e.dead);

        // Update boss
        if (game.boss) {
            game.boss.update();
        }

        // Update projectiles
        for (const p of game.projectiles) {
            p.update();
        }
        game.projectiles = game.projectiles.filter(p => !p.dead);

        // Update particles
        for (const p of game.particles) {
            p.update();
        }
        game.particles = game.particles.filter(p => p.life > 0);

        // Update effects
        for (const e of game.effects) {
            e.update();
        }
        game.effects = game.effects.filter(e => e.life > 0 || e instanceof HealthOrb && e.life > 0);

        updateHUD();
    }

    // Render
    ctx.clearRect(0, 0, W, H);

    if (game.state === 'playing' || game.state === 'gameOver' || game.state === 'victory') {
        drawBackground();

        // Draw effects behind
        for (const e of game.effects) {
            if (e instanceof HealthOrb) e.draw();
        }

        // Draw enemies
        for (const enemy of game.enemies) {
            enemy.draw();
        }

        // Draw boss
        if (game.boss) {
            game.boss.draw();
        }

        // Draw player
        if (game.player) {
            game.player.draw();
        }

        // Draw projectiles
        for (const p of game.projectiles) {
            p.draw();
        }

        // Draw particles
        for (const p of game.particles) {
            p.draw();
        }

        // Draw effects in front
        for (const e of game.effects) {
            if (!(e instanceof HealthOrb)) e.draw();
        }

        // Game over / victory overlay
        if (game.state === 'gameOver') {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#e74c3c';
            ctx.font = 'bold 48px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('TU ES TOMBÉ...', W/2, H/2 - 30);
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '20px Arial';
            ctx.fillText('Les dieux restent victorieux... pour l\'instant.', W/2, H/2 + 20);
            ctx.fillText('Appuie sur R pour réessayer', W/2, H/2 + 60);
        } else if (game.state === 'victory') {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#ffd700';
            ctx.font = 'bold 48px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('VICTORY!', W/2, H/2 - 30);
            ctx.fillStyle = '#a0a0c0';
            ctx.font = '20px Arial';
            ctx.fillText('Le Dieu de la Montagne est vaincu.', W/2, H/2 + 20);
            ctx.fillText('Les Irumis seront libérés !', W/2, H/2 + 50);
            ctx.fillText('Appuie sur R pour rejouer', W/2, H/2 + 90);
        }
    }

    requestAnimationFrame(gameLoop);
}

// ============================================
// EVENT LISTENERS
// ============================================

window.addEventListener('keydown', (e) => {
    game.keys[e.key.toLowerCase()] = true;
    if (e.key.toLowerCase() === 'r' && (game.state === 'gameOver' || game.state === 'victory')) {
        game.state = 'classSelect';
        document.getElementById('game-hud').classList.add('hidden');
        document.getElementById('class-select').classList.add('active');
    }
});

window.addEventListener('keyup', (e) => {
    game.keys[e.key.toLowerCase()] = false;
});

document.getElementById('start-btn').addEventListener('click', () => {
    document.getElementById('title-screen').classList.remove('active');
    document.getElementById('class-select').classList.add('active');
    game.state = 'classSelect';
});

document.querySelectorAll('.class-card').forEach(card => {
    card.addEventListener('click', () => {
        const classKey = card.dataset.class;
        startGame(classKey);
    });
});

// ============================================
// START
// ============================================

gameLoop();
