class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        
        this.gameState = 'start'; // start, playing, gameOver
        this.score = 0;
        this.wave = 1;
        this.health = 100;
        this.maxHealth = 100;
        
        this.player = new Player(this.width / 2, this.height / 2);
        this.enemies = [];
        this.projectiles = [];
        this.particles = [];
        
        this.keys = {};
        this.mouse = { x: 0, y: 0, clicked: false };
        
        this.weapons = [
            new Sword(),
            new FrostBow(),
            new FireStaff()
        ];
        this.currentWeapon = 0;
        
        this.enemySpawnTimer = 0;
        this.enemySpawnRate = 120; // frames
        this.enemiesThisWave = 0;
        this.maxEnemiesPerWave = 5;
        
        this.setupEventListeners();
        this.gameLoop();
    }
    
    setupEventListeners() {
        // Keyboard
        document.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;
            
            // Weapon switching
            if (e.key >= '1' && e.key <= '3') {
                this.selectWeapon(parseInt(e.key) - 1);
            }
        });
        
        document.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });
        
        // Mouse
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.x = e.clientX - rect.left;
            this.mouse.y = e.clientY - rect.top;
        });
        
        this.canvas.addEventListener('mousedown', () => {
            this.mouse.clicked = true;
        });
        
        this.canvas.addEventListener('mouseup', () => {
            this.mouse.clicked = false;
        });
    }
    
    start() {
        document.getElementById('startScreen').style.display = 'none';
        this.gameState = 'playing';
        this.reset();
    }
    
    restart() {
        document.getElementById('gameOver').style.display = 'none';
        this.gameState = 'playing';
        this.reset();
    }
    
    reset() {
        this.score = 0;
        this.wave = 1;
        this.health = this.maxHealth;
        this.player = new Player(this.width / 2, this.height / 2);
        this.enemies = [];
        this.projectiles = [];
        this.particles = [];
        this.enemySpawnTimer = 0;
        this.enemiesThisWave = 0;
        this.maxEnemiesPerWave = 5;
        this.updateUI();
    }
    
    selectWeapon(index) {
        if (index >= 0 && index < this.weapons.length) {
            this.currentWeapon = index;
            
            // Update weapon button visuals
            document.querySelectorAll('.weapon-btn').forEach((btn, i) => {
                btn.classList.toggle('active', i === index);
            });
        }
    }
    
    update() {
        if (this.gameState !== 'playing') return;
        
        // Update player
        this.player.update(this.keys, this.mouse, this.canvas);
        
        // Handle attacking
        if (this.mouse.clicked && this.player.canAttack()) {
            this.weapons[this.currentWeapon].attack(this.player, this.mouse, this.projectiles, this.particles);
            this.player.resetAttackTimer();
        }
        
        // Spawn enemies
        this.enemySpawnTimer++;
        if (this.enemySpawnTimer >= this.enemySpawnRate && this.enemiesThisWave < this.maxEnemiesPerWave) {
            this.spawnEnemy();
            this.enemySpawnTimer = 0;
        }
        
        // Check for wave completion
        if (this.enemiesThisWave >= this.maxEnemiesPerWave && this.enemies.length === 0) {
            this.nextWave();
        }
        
        // Update enemies
        this.enemies.forEach((enemy, index) => {
            enemy.update(this.player);
            
            // Check enemy-player collision
            if (this.checkCollision(enemy, this.player)) {
                this.takeDamage(enemy.damage);
                this.enemies.splice(index, 1);
                this.createExplosion(enemy.x, enemy.y, enemy.color);
            }
        });
        
        // Update projectiles
        this.projectiles.forEach((projectile, pIndex) => {
            projectile.update();
            
            // Remove if off screen
            if (projectile.x < 0 || projectile.x > this.width || 
                projectile.y < 0 || projectile.y > this.height) {
                this.projectiles.splice(pIndex, 1);
                return;
            }
            
            // Check projectile-enemy collisions
            this.enemies.forEach((enemy, eIndex) => {
                if (this.checkCollision(projectile, enemy)) {
                    // Wraiths in phasing mode take no damage
                    if (enemy instanceof Wraith && enemy.isPhasing) {
                        return;
                    }
                    
                    enemy.takeDamage(projectile.damage);
                    
                    // Apply weapon effects
                    if (projectile.type === 'frost') {
                        enemy.freeze();
                    } else if (projectile.type === 'fire') {
                        enemy.burn();
                    }
                    
                    this.createImpact(projectile.x, projectile.y, projectile.color);
                    this.projectiles.splice(pIndex, 1);
                    
                    if (enemy.health <= 0) {
                        this.score += enemy.scoreValue;
                        this.createExplosion(enemy.x, enemy.y, enemy.color);
                        this.enemies.splice(eIndex, 1);
                    }
                }
            });
        });
        
        // Update particles
        this.particles.forEach((particle, index) => {
            particle.update();
            if (particle.life <= 0) {
                this.particles.splice(index, 1);
            }
        });
        
        this.updateUI();
        
        // Check game over
        if (this.health <= 0) {
            this.gameOver();
        }
    }
    
    render() {
        // Clear canvas with animated background
        this.ctx.fillStyle = `hsl(${Date.now() * 0.01 % 360}, 20%, 8%)`;
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        // Render grid pattern
        this.ctx.strokeStyle = 'rgba(102, 252, 241, 0.1)';
        this.ctx.lineWidth = 1;
        for (let x = 0; x < this.width; x += 50) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.height);
            this.ctx.stroke();
        }
        for (let y = 0; y < this.height; y += 50) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.width, y);
            this.ctx.stroke();
        }
        
        // Render particles (background layer)
        this.particles.forEach(particle => {
            if (particle.background) particle.render(this.ctx);
        });
        
        // Render enemies
        this.enemies.forEach(enemy => enemy.render(this.ctx));
        
        // Render player
        this.player.render(this.ctx);
        
        // Render projectiles
        this.projectiles.forEach(projectile => projectile.render(this.ctx));
        
        // Render particles (foreground layer)
        this.particles.forEach(particle => {
            if (!particle.background) particle.render(this.ctx);
        });
        
        // Render weapon indicator
        this.renderWeaponIndicator();
    }
    
    renderWeaponIndicator() {
        const weapon = this.weapons[this.currentWeapon];
        this.ctx.save();
        this.ctx.translate(this.player.x, this.player.y);
        
        const angle = Math.atan2(this.mouse.y - this.player.y, this.mouse.x - this.player.x);
        this.ctx.rotate(angle);
        
        // Draw weapon
        this.ctx.strokeStyle = weapon.color;
        this.ctx.lineWidth = 3;
        this.ctx.lineCap = 'round';
        
        if (weapon instanceof Sword) {
            this.ctx.beginPath();
            this.ctx.moveTo(20, 0);
            this.ctx.lineTo(50, 0);
            this.ctx.stroke();
        }
        
        this.ctx.restore();
    }
    
    spawnEnemy() {
        const enemyTypes = [Goblin, Demon, Wraith];
        const EnemyClass = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
        
        // Spawn from edges
        let x, y;
        const side = Math.floor(Math.random() * 4);
        switch (side) {
            case 0: // top
                x = Math.random() * this.width;
                y = -50;
                break;
            case 1: // right
                x = this.width + 50;
                y = Math.random() * this.height;
                break;
            case 2: // bottom
                x = Math.random() * this.width;
                y = this.height + 50;
                break;
            case 3: // left
                x = -50;
                y = Math.random() * this.height;
                break;
        }
        
        this.enemies.push(new EnemyClass(x, y));
        this.enemiesThisWave++;
    }
    
    nextWave() {
        this.wave++;
        this.enemiesThisWave = 0;
        this.maxEnemiesPerWave += 2;
        this.enemySpawnRate = Math.max(60, this.enemySpawnRate - 5);
        
        // Heal player slightly
        this.health = Math.min(this.maxHealth, this.health + 20);
        
        this.createWaveText();
    }
    
    createWaveText() {
        for (let i = 0; i < 10; i++) {
            this.particles.push(new TextParticle(
                this.width / 2 + (Math.random() - 0.5) * 200,
                this.height / 2 + (Math.random() - 0.5) * 100,
                `WAVE ${this.wave}`,
                '#66fcf1',
                60
            ));
        }
    }
    
    takeDamage(amount) {
        this.health -= amount;
        this.createDamageEffect();
    }
    
    createDamageEffect() {
        // Screen flash effect
        this.ctx.save();
        this.ctx.globalAlpha = 0.3;
        this.ctx.fillStyle = '#ff6b6b';
        this.ctx.fillRect(0, 0, this.width, this.height);
        this.ctx.restore();
        
        // Damage particles
        for (let i = 0; i < 5; i++) {
            this.particles.push(new Particle(
                this.player.x + (Math.random() - 0.5) * 40,
                this.player.y + (Math.random() - 0.5) * 40,
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 4,
                '#ff6b6b',
                20,
                3
            ));
        }
    }
    
    createExplosion(x, y, color) {
        for (let i = 0; i < 15; i++) {
            const angle = (Math.PI * 2 * i) / 15;
            const speed = 2 + Math.random() * 3;
            this.particles.push(new Particle(
                x, y,
                Math.cos(angle) * speed,
                Math.sin(angle) * speed,
                color,
                30,
                2 + Math.random() * 3
            ));
        }
    }
    
    createImpact(x, y, color) {
        for (let i = 0; i < 8; i++) {
            this.particles.push(new Particle(
                x + (Math.random() - 0.5) * 10,
                y + (Math.random() - 0.5) * 10,
                (Math.random() - 0.5) * 3,
                (Math.random() - 0.5) * 3,
                color,
                15,
                1 + Math.random() * 2
            ));
        }
    }
    
    checkCollision(obj1, obj2) {
        const dx = obj1.x - obj2.x;
        const dy = obj1.y - obj2.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance < obj1.radius + obj2.radius;
    }
    
    updateUI() {
        document.getElementById('health').textContent = Math.max(0, this.health);
        document.getElementById('score').textContent = this.score;
        document.getElementById('wave').textContent = this.wave;
        document.getElementById('enemyCount').textContent = this.enemies.length;
    }
    
    gameOver() {
        this.gameState = 'gameOver';
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('finalWave').textContent = this.wave;
        document.getElementById('gameOver').style.display = 'block';
    }
    
    gameLoop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.gameLoop());
    }
}

class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 15;
        this.speed = 5;
        this.color = '#66fcf1';
        this.attackTimer = 0;
        this.attackCooldown = 20;
    }
    
    update(keys, mouse, canvas) {
        // Movement
        let dx = 0, dy = 0;
        
        if (keys['w'] || keys['arrowup']) dy -= this.speed;
        if (keys['s'] || keys['arrowdown']) dy += this.speed;
        if (keys['a'] || keys['arrowleft']) dx -= this.speed;
        if (keys['d'] || keys['arrowright']) dx += this.speed;
        
        // Normalize diagonal movement
        if (dx !== 0 && dy !== 0) {
            dx *= 0.707;
            dy *= 0.707;
        }
        
        // Update position with bounds checking
        this.x = Math.max(this.radius, Math.min(canvas.width - this.radius, this.x + dx));
        this.y = Math.max(this.radius, Math.min(canvas.height - this.radius, this.y + dy));
        
        // Update attack timer
        if (this.attackTimer > 0) {
            this.attackTimer--;
        }
    }
    
    canAttack() {
        return this.attackTimer <= 0;
    }
    
    resetAttackTimer() {
        this.attackTimer = this.attackCooldown;
    }
    
    render(ctx) {
        // Player body
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Player core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Weapon Classes
class Sword {
    constructor() {
        this.name = 'Sword';
        this.color = '#c5c6c7';
        this.damage = 40;
        this.range = 60;
    }
    
    attack(player, mouse, projectiles, particles) {
        // Melee attack - create particles in arc
        const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
        
        for (let i = 0; i < 8; i++) {
            const spreadAngle = angle + (Math.random() - 0.5) * 0.5;
            const distance = 20 + Math.random() * 40;
            particles.push(new Particle(
                player.x + Math.cos(spreadAngle) * distance,
                player.y + Math.sin(spreadAngle) * distance,
                Math.cos(spreadAngle) * 2,
                Math.sin(spreadAngle) * 2,
                this.color,
                15,
                2
            ));
        }
        
        // Damage nearby enemies directly
        game.enemies.forEach((enemy, index) => {
            const dx = enemy.x - player.x;
            const dy = enemy.y - player.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance <= this.range) {
                enemy.takeDamage(this.damage);
                game.createImpact(enemy.x, enemy.y, this.color);
                
                if (enemy.health <= 0) {
                    game.score += enemy.scoreValue;
                    game.createExplosion(enemy.x, enemy.y, enemy.color);
                    game.enemies.splice(index, 1);
                }
            }
        });
    }
}

class FrostBow {
    constructor() {
        this.name = 'Frost Bow';
        this.color = '#74c0fc';
        this.damage = 25;
    }
    
    attack(player, mouse, projectiles, particles) {
        const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
        
        projectiles.push(new Projectile(
            player.x,
            player.y,
            Math.cos(angle) * 8,
            Math.sin(angle) * 8,
            this.color,
            this.damage,
            'frost'
        ));
        
        // Frost trail particles
        for (let i = 0; i < 5; i++) {
            particles.push(new Particle(
                player.x + (Math.random() - 0.5) * 20,
                player.y + (Math.random() - 0.5) * 20,
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2,
                this.color,
                20,
                1
            ));
        }
    }
}

class FireStaff {
    constructor() {
        this.name = 'Fire Staff';
        this.color = '#ff6b6b';
        this.damage = 20;
    }
    
    attack(player, mouse, projectiles, particles) {
        const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
        
        // Triple shot
        for (let i = -1; i <= 1; i++) {
            const spreadAngle = angle + i * 0.2;
            projectiles.push(new Projectile(
                player.x,
                player.y,
                Math.cos(spreadAngle) * 6,
                Math.sin(spreadAngle) * 6,
                this.color,
                this.damage,
                'fire'
            ));
        }
        
        // Fire particles
        for (let i = 0; i < 10; i++) {
            particles.push(new Particle(
                player.x + (Math.random() - 0.5) * 30,
                player.y + (Math.random() - 0.5) * 30,
                (Math.random() - 0.5) * 3,
                (Math.random() - 0.5) * 3,
                Math.random() < 0.5 ? '#ff6b6b' : '#ffa500',
                25,
                1.5
            ));
        }
    }
}

// Projectile Class
class Projectile {
    constructor(x, y, vx, vy, color, damage, type = 'normal') {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.damage = damage;
        this.type = type;
        this.radius = 4;
        this.trail = [];
    }
    
    update() {
        // Add to trail
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 8) {
            this.trail.shift();
        }
        
        this.x += this.vx;
        this.y += this.vy;
    }
    
    render(ctx) {
        // Draw trail
        ctx.save();
        this.trail.forEach((point, index) => {
            ctx.globalAlpha = index / this.trail.length * 0.5;
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(point.x, point.y, this.radius * (index / this.trail.length), 0, Math.PI * 2);
            ctx.fill();
        });
        
        // Draw projectile
        ctx.globalAlpha = 1;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Enemy Classes
class Enemy {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 15;
        this.speed = 1;
        this.health = 50;
        this.maxHealth = 50;
        this.damage = 10;
        this.color = '#ff6b6b';
        this.scoreValue = 10;
        this.frozen = 0;
        this.burning = 0;
        this.animationTime = 0;
        this.hurtFlash = 0;
        this.facing = 0; // Angle the enemy is facing
        this.lastX = x;
        this.lastY = y;
        this.bodyScale = 1;
        this.shadowOffset = 3;
    }
    
    update(player) {
        this.animationTime++;
        
        if (this.hurtFlash > 0) {
            this.hurtFlash--;
        }
        
        // Store previous position for facing calculation
        this.lastX = this.x;
        this.lastY = this.y;
        
        if (this.frozen > 0) {
            this.frozen--;
            return;
        }
        
        if (this.burning > 0) {
            this.burning--;
            this.takeDamage(1);
        }
        
        // Move towards player
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance > 0) {
            this.x += (dx / distance) * this.speed;
            this.y += (dy / distance) * this.speed;
            
            // Update facing direction
            this.facing = Math.atan2(dy, dx);
        }
        
        // Calculate movement-based scaling
        const movementSpeed = Math.sqrt((this.x - this.lastX) ** 2 + (this.y - this.lastY) ** 2);
        this.bodyScale = 1 + movementSpeed * 0.1;
    }
    
    takeDamage(amount) {
        this.health -= amount;
        this.hurtFlash = 10;
    }
    
    freeze() {
        this.frozen = 60;
    }
    
    burn() {
        this.burning = 120;
    }
    
    render(ctx) {
        ctx.save();
        
        // Render shadow first
        this.renderShadow(ctx);
        
        // Hurt flash effect
        if (this.hurtFlash > 0) {
            ctx.globalAlpha = 0.5 + Math.sin(this.hurtFlash * 0.5) * 0.5;
        }
        
        // Status effect colors
        let currentColor = this.color;
        if (this.frozen > 0) {
            currentColor = '#74c0fc';
        } else if (this.burning > 0) {
            currentColor = '#ff6b6b';
        }
        
        ctx.fillStyle = currentColor;
        ctx.shadowColor = currentColor;
        ctx.shadowBlur = 15;
        
        this.renderBody(ctx);
        this.renderHealthBar(ctx);
        
        ctx.restore();
    }
    
    renderShadow(ctx) {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(
            this.x + this.shadowOffset, 
            this.y + this.shadowOffset, 
            this.radius * 0.8, 
            this.radius * 0.4, 
            0, 0, Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
    }
    
    renderBody(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }
    
    renderHealthBar(ctx) {
        const barWidth = this.radius * 2;
        const barHeight = 4;
        const healthPercent = this.health / this.maxHealth;
        
        ctx.fillStyle = '#333';
        ctx.fillRect(this.x - barWidth / 2, this.y - this.radius - 10, barWidth, barHeight);
        
        ctx.fillStyle = healthPercent > 0.5 ? '#4ade80' : healthPercent > 0.25 ? '#fbbf24' : '#ef4444';
        ctx.fillRect(this.x - barWidth / 2, this.y - this.radius - 10, barWidth * healthPercent, barHeight);
    }
}

class Goblin extends Enemy {
    constructor(x, y) {
        super(x, y);
        this.radius = 12;
        this.speed = 2;
        this.health = 30;
        this.maxHealth = 30;
        this.damage = 8;
        this.color = '#4ade80';
        this.scoreValue = 15;
        this.bounceOffset = 0;
        this.zigzagOffset = 0;
        this.baseSpeed = this.speed;
    }
    
    update(player) {
        // Goblins move in a zigzag pattern while bouncing
        this.bounceOffset = Math.sin(this.animationTime * 0.1) * 2;
        this.zigzagOffset = Math.sin(this.animationTime * 0.03) * 0.5;
        
        // Occasionally dart forward quickly
        if (this.animationTime % 180 === 0) {
            this.speed = this.baseSpeed * 1.8;
        } else if (this.animationTime % 180 === 30) {
            this.speed = this.baseSpeed;
        }
        
        super.update(player);
        
        // Add zigzag to movement
        const angle = Math.atan2(player.y - this.y, player.x - this.x);
        const perpAngle = angle + Math.PI / 2;
        this.x += Math.cos(perpAngle) * this.zigzagOffset;
        this.y += Math.sin(perpAngle) * this.zigzagOffset;
    }
    
    renderBody(ctx) {
        const currentY = this.y + this.bounceOffset;
        const scaledRadius = this.radius * this.bodyScale;
        
        ctx.save();
        ctx.translate(this.x, currentY);
        ctx.rotate(this.facing * 0.3); // Slight body rotation based on facing
        
        // Goblin body layers - torso
        const bodyGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, scaledRadius);
        bodyGradient.addColorStop(0, this.frozen > 0 ? '#74c0fc' : this.burning > 0 ? '#ff6b6b' : '#4ade80');
        bodyGradient.addColorStop(0.7, this.frozen > 0 ? '#0ea5e9' : this.burning > 0 ? '#dc2626' : '#2d8f47');
        bodyGradient.addColorStop(1, this.frozen > 0 ? '#075985' : this.burning > 0 ? '#991b1b' : '#1a5a2e');
        
        ctx.fillStyle = bodyGradient;
        ctx.beginPath();
        ctx.ellipse(0, 0, scaledRadius, scaledRadius * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Body stripes/markings
        ctx.strokeStyle = this.frozen > 0 ? '#0284c7' : this.burning > 0 ? '#b91c1c' : '#15803d';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
            const y = -scaledRadius * 0.4 + i * scaledRadius * 0.3;
            ctx.beginPath();
            ctx.moveTo(-scaledRadius * 0.6, y);
            ctx.lineTo(scaledRadius * 0.6, y);
            ctx.stroke();
        }
        
        ctx.restore();
        
        // Goblin head (slightly offset)
        const headY = currentY - scaledRadius * 0.3;
        const headRadius = scaledRadius * 0.7;
        
        // Head gradient
        const headGradient = ctx.createRadialGradient(this.x, headY, 0, this.x, headY, headRadius);
        headGradient.addColorStop(0, this.frozen > 0 ? '#93c5fd' : this.burning > 0 ? '#fca5a5' : '#86efac');
        headGradient.addColorStop(1, this.frozen > 0 ? '#3b82f6' : this.burning > 0 ? '#ef4444' : '#22c55e');
        
        ctx.fillStyle = headGradient;
        ctx.beginPath();
        ctx.arc(this.x, headY, headRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Large pointed ears with inner detail
        ctx.fillStyle = this.frozen > 0 ? '#60a5fa' : this.burning > 0 ? '#f87171' : '#16a34a';
        
        // Left ear
        ctx.beginPath();
        ctx.moveTo(this.x - headRadius * 0.8, headY - headRadius * 0.3);
        ctx.lineTo(this.x - headRadius * 1.4, headY - headRadius * 1.1);
        ctx.lineTo(this.x - headRadius * 0.3, headY - headRadius * 0.6);
        ctx.closePath();
        ctx.fill();
        
        // Left ear inner
        ctx.fillStyle = this.frozen > 0 ? '#3b82f6' : this.burning > 0 ? '#dc2626' : '#15803d';
        ctx.beginPath();
        ctx.moveTo(this.x - headRadius * 0.7, headY - headRadius * 0.4);
        ctx.lineTo(this.x - headRadius * 1.1, headY - headRadius * 0.9);
        ctx.lineTo(this.x - headRadius * 0.5, headY - headRadius * 0.6);
        ctx.closePath();
        ctx.fill();
        
        // Right ear
        ctx.fillStyle = this.frozen > 0 ? '#60a5fa' : this.burning > 0 ? '#f87171' : '#16a34a';
        ctx.beginPath();
        ctx.moveTo(this.x + headRadius * 0.8, headY - headRadius * 0.3);
        ctx.lineTo(this.x + headRadius * 1.4, headY - headRadius * 1.1);
        ctx.lineTo(this.x + headRadius * 0.3, headY - headRadius * 0.6);
        ctx.closePath();
        ctx.fill();
        
        // Right ear inner
        ctx.fillStyle = this.frozen > 0 ? '#3b82f6' : this.burning > 0 ? '#dc2626' : '#15803d';
        ctx.beginPath();
        ctx.moveTo(this.x + headRadius * 0.7, headY - headRadius * 0.4);
        ctx.lineTo(this.x + headRadius * 1.1, headY - headRadius * 0.9);
        ctx.lineTo(this.x + headRadius * 0.5, headY - headRadius * 0.6);
        ctx.closePath();
        ctx.fill();
        
        // Glowing eyes with pupils
        const eyeGlow = ctx.createRadialGradient(this.x - headRadius * 0.3, headY - headRadius * 0.2, 0, this.x - headRadius * 0.3, headY - headRadius * 0.2, 4);
        eyeGlow.addColorStop(0, '#ffffff');
        eyeGlow.addColorStop(0.3, '#ff4444');
        eyeGlow.addColorStop(1, '#cc0000');
        
        ctx.fillStyle = eyeGlow;
        ctx.shadowColor = '#ff4444';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(this.x - headRadius * 0.3, headY - headRadius * 0.2, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(this.x + headRadius * 0.3, headY - headRadius * 0.2, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Eye pupils that track movement
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#000';
        const pupilOffset = Math.sin(this.animationTime * 0.1) * 0.5;
        ctx.beginPath();
        ctx.arc(this.x - headRadius * 0.3 + pupilOffset, headY - headRadius * 0.2, 1, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(this.x + headRadius * 0.3 + pupilOffset, headY - headRadius * 0.2, 1, 0, Math.PI * 2);
        ctx.fill();
        
        // Snarling mouth with visible teeth
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(this.x, headY + headRadius * 0.3, headRadius * 0.25, 0.2, Math.PI - 0.2);
        ctx.stroke();
        
        // Sharp teeth
        ctx.fillStyle = '#fef3c7';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 2;
        for (let i = 0; i < 4; i++) {
            const toothX = this.x - headRadius * 0.15 + (i * headRadius * 0.1);
            const toothY = headY + headRadius * 0.35;
            ctx.beginPath();
            ctx.moveTo(toothX, toothY);
            ctx.lineTo(toothX - 2, toothY + 4);
            ctx.lineTo(toothX + 2, toothY + 4);
            ctx.closePath();
            ctx.fill();
        }
        
        // Animated claws based on facing direction
        ctx.shadowBlur = 0;
        const armLength = scaledRadius * 1.2;
        const armAngle = Math.sin(this.animationTime * 0.15) * 0.3;
        
        // Left claw
        ctx.save();
        ctx.translate(this.x - scaledRadius * 0.7, currentY);
        ctx.rotate(this.facing * 0.5 + armAngle);
        
        ctx.strokeStyle = this.frozen > 0 ? '#0ea5e9' : this.burning > 0 ? '#dc2626' : '#15803d';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(armLength, 0);
        ctx.stroke();
        
        // Claw fingers
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
            const fingerAngle = -0.3 + i * 0.3;
            ctx.beginPath();
            ctx.moveTo(armLength, 0);
            ctx.lineTo(armLength + 6 * Math.cos(fingerAngle), 6 * Math.sin(fingerAngle));
            ctx.stroke();
        }
        ctx.restore();
        
        // Right claw
        ctx.save();
        ctx.translate(this.x + scaledRadius * 0.7, currentY);
        ctx.rotate(this.facing * 0.5 - armAngle);
        
        ctx.strokeStyle = this.frozen > 0 ? '#0ea5e9' : this.burning > 0 ? '#dc2626' : '#15803d';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(armLength, 0);
        ctx.stroke();
        
        // Claw fingers
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
            const fingerAngle = -0.3 + i * 0.3;
            ctx.beginPath();
            ctx.moveTo(armLength, 0);
            ctx.lineTo(armLength + 6 * Math.cos(fingerAngle), 6 * Math.sin(fingerAngle));
            ctx.stroke();
        }
        ctx.restore();
        
        // Weapon - crude dagger
        if (Math.sin(this.animationTime * 0.2) > 0.3) {
            ctx.save();
            ctx.translate(this.x + scaledRadius * 0.7, currentY);
            ctx.rotate(this.facing + Math.PI / 4);
            
            // Dagger blade
            ctx.fillStyle = '#94a3b8';
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 3;
            ctx.beginPath();
            ctx.moveTo(armLength + 8, -2);
            ctx.lineTo(armLength + 18, 0);
            ctx.lineTo(armLength + 8, 2);
            ctx.closePath();
            ctx.fill();
            
            // Dagger handle
            ctx.fillStyle = '#78716c';
            ctx.shadowBlur = 0;
            ctx.fillRect(armLength + 2, -1.5, 6, 3);
            
            ctx.restore();
        }
    }
}

class Demon extends Enemy {
    constructor(x, y) {
        super(x, y);
        this.radius = 18;
        this.speed = 1.5;
        this.health = 80;
        this.maxHealth = 80;
        this.damage = 15;
        this.color = '#a855f7';
        this.scoreValue = 25;
        this.breatheScale = 1;
        this.smokeParticles = [];
        this.chargeTimer = 0;
        this.isCharging = false;
        this.baseSpeed = this.speed;
    }
    
    update(player) {
        this.breatheScale = 1 + Math.sin(this.animationTime * 0.05) * 0.1;
        
        // Demons periodically charge at the player
        this.chargeTimer++;
        if (this.chargeTimer >= 240 && !this.isCharging) { // Every 4 seconds
            this.isCharging = true;
            this.speed = this.baseSpeed * 3;
            this.chargeTimer = 0;
        } else if (this.isCharging && this.chargeTimer >= 45) { // Charge for 0.75 seconds
            this.isCharging = false;
            this.speed = this.baseSpeed * 0.5; // Slow down after charge
        } else if (!this.isCharging && this.chargeTimer >= 60) { // Rest for 1 second
            this.speed = this.baseSpeed;
            this.chargeTimer = 0;
        }
        
        super.update(player);
        
        // Generate smoke particles occasionally
        if (Math.random() < 0.1) {
            this.smokeParticles.push({
                x: this.x + (Math.random() - 0.5) * this.radius,
                y: this.y + this.radius * 0.3,
                vx: (Math.random() - 0.5) * 2,
                vy: -1 - Math.random(),
                life: 30,
                maxLife: 30
            });
        }
        
        // Update smoke particles
        this.smokeParticles.forEach((particle, index) => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.life--;
            particle.vy -= 0.02; // Float upward
            
            if (particle.life <= 0) {
                this.smokeParticles.splice(index, 1);
            }
        });
    }
    
    renderBody(ctx) {
        const scaledRadius = this.radius * this.breatheScale * this.bodyScale;
        
        // Charging visual effect aura
        if (this.isCharging) {
            ctx.save();
            ctx.globalAlpha = 0.6;
            ctx.fillStyle = '#dc2626';
            ctx.shadowColor = '#dc2626';
            ctx.shadowBlur = 25;
            ctx.beginPath();
            ctx.arc(this.x, this.y, scaledRadius + 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        
        // Demon torso with muscular definition
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.facing * 0.2);
        
        // Main body gradient
        const bodyGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, scaledRadius);
        bodyGradient.addColorStop(0, this.frozen > 0 ? '#a5b4fc' : this.burning > 0 ? '#fca5a5' : '#c084fc');
        bodyGradient.addColorStop(0.6, this.frozen > 0 ? '#6366f1' : this.burning > 0 ? '#ef4444' : '#a855f7');
        bodyGradient.addColorStop(1, this.frozen > 0 ? '#312e81' : this.burning > 0 ? '#7f1d1d' : '#581c87');
        
        ctx.fillStyle = bodyGradient;
        ctx.beginPath();
        ctx.ellipse(0, 0, scaledRadius, scaledRadius * 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Muscle definition lines
        ctx.strokeStyle = this.frozen > 0 ? '#4338ca' : this.burning > 0 ? '#dc2626' : '#7c3aed';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        
        // Chest muscles
        ctx.beginPath();
        ctx.arc(-scaledRadius * 0.3, -scaledRadius * 0.4, scaledRadius * 0.3, 0, Math.PI);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.arc(scaledRadius * 0.3, -scaledRadius * 0.4, scaledRadius * 0.3, 0, Math.PI);
        ctx.stroke();
        
        // Abs
        for (let i = 0; i < 3; i++) {
            const y = -scaledRadius * 0.2 + i * scaledRadius * 0.3;
            ctx.beginPath();
            ctx.moveTo(-scaledRadius * 0.3, y);
            ctx.lineTo(scaledRadius * 0.3, y);
            ctx.stroke();
        }
        
        ctx.restore();
        
        // Demon head with detailed features
        const headY = this.y - scaledRadius * 0.6;
        const headRadius = scaledRadius * 0.6;
        
        // Head gradient
        const headGradient = ctx.createRadialGradient(this.x, headY, 0, this.x, headY, headRadius);
        headGradient.addColorStop(0, this.frozen > 0 ? '#c7d2fe' : this.burning > 0 ? '#fecaca' : '#ddd6fe');
        headGradient.addColorStop(1, this.frozen > 0 ? '#4f46e5' : this.burning > 0 ? '#dc2626' : '#7c3aed');
        
        ctx.fillStyle = headGradient;
        ctx.beginPath();
        ctx.ellipse(this.x, headY, headRadius, headRadius * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Large curved horns with segments
        ctx.strokeStyle = this.frozen > 0 ? '#1e40af' : this.burning > 0 ? '#991b1b' : '#4c1d95';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        
        // Left horn with spiral texture
        ctx.save();
        ctx.translate(this.x - headRadius * 0.4, headY - headRadius * 0.7);
        ctx.rotate(-0.3);
        
        const hornLength = scaledRadius * 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-hornLength * 0.3, -hornLength * 0.7, -hornLength * 0.2, -hornLength);
        ctx.stroke();
        
        // Horn ridges
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
            const t = i / 3;
            const x = -t * hornLength * 0.3;
            const y = -t * hornLength * 0.7;
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
        
        // Right horn
        ctx.save();
        ctx.translate(this.x + headRadius * 0.4, headY - headRadius * 0.7);
        ctx.rotate(0.3);
        
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(hornLength * 0.3, -hornLength * 0.7, hornLength * 0.2, -hornLength);
        ctx.stroke();
        
        // Horn ridges
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
            const t = i / 3;
            const x = t * hornLength * 0.3;
            const y = -t * hornLength * 0.7;
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
        
        // Demon eyes with fire effect
        const eyeGlow = ctx.createRadialGradient(this.x - headRadius * 0.3, headY, 0, this.x - headRadius * 0.3, headY, 6);
        eyeGlow.addColorStop(0, '#ffffff');
        eyeGlow.addColorStop(0.2, '#ffff00');
        eyeGlow.addColorStop(0.5, '#ff4444');
        eyeGlow.addColorStop(1, '#cc0000');
        
        ctx.fillStyle = eyeGlow;
        ctx.shadowColor = '#ff1a1a';
        ctx.shadowBlur = 12;
        
        // Left eye
        ctx.beginPath();
        ctx.ellipse(this.x - headRadius * 0.3, headY, 5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Right eye
        ctx.beginPath();
        ctx.ellipse(this.x + headRadius * 0.3, headY, 5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Menacing eyebrows
        ctx.strokeStyle = this.frozen > 0 ? '#1e40af' : this.burning > 0 ? '#991b1b' : '#4c1d95';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        
        // Left eyebrow
        ctx.beginPath();
        ctx.moveTo(this.x - headRadius * 0.5, headY - headRadius * 0.3);
        ctx.lineTo(this.x - headRadius * 0.1, headY - headRadius * 0.4);
        ctx.stroke();
        
        // Right eyebrow
        ctx.beginPath();
        ctx.moveTo(this.x + headRadius * 0.5, headY - headRadius * 0.3);
        ctx.lineTo(this.x + headRadius * 0.1, headY - headRadius * 0.4);
        ctx.stroke();
        
        // Vertical eye pupils with flame effect
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(this.x - headRadius * 0.3, headY, 1, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.ellipse(this.x + headRadius * 0.3, headY, 1, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Demon mouth with more detail
        const mouthY = headY + headRadius * 0.4;
        
        // Mouth opening
        ctx.fillStyle = '#000';
        ctx.shadowColor = '#ff0000';
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.ellipse(this.x, mouthY, headRadius * 0.4, headRadius * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Large prominent fangs
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 4;
        
        // Left main fang
        ctx.beginPath();
        ctx.moveTo(this.x - headRadius * 0.2, mouthY - headRadius * 0.1);
        ctx.lineTo(this.x - headRadius * 0.15, mouthY + headRadius * 0.3);
        ctx.lineTo(this.x - headRadius * 0.05, mouthY + headRadius * 0.1);
        ctx.closePath();
        ctx.fill();
        
        // Right main fang
        ctx.beginPath();
        ctx.moveTo(this.x + headRadius * 0.2, mouthY - headRadius * 0.1);
        ctx.lineTo(this.x + headRadius * 0.15, mouthY + headRadius * 0.3);
        ctx.lineTo(this.x + headRadius * 0.05, mouthY + headRadius * 0.1);
        ctx.closePath();
        ctx.fill();
        
        // Smaller side teeth
        ctx.shadowBlur = 2;
        for (let i = 0; i < 2; i++) {
            const side = i === 0 ? -1 : 1;
            const toothX = this.x + side * headRadius * 0.35;
            const toothY = mouthY;
            
            ctx.beginPath();
            ctx.moveTo(toothX, toothY);
            ctx.lineTo(toothX - side * 3, toothY + 6);
            ctx.lineTo(toothX + side * 3, toothY + 4);
            ctx.closePath();
            ctx.fill();
        }
        
        // Powerful clawed arms
        ctx.shadowBlur = 0;
        const armLength = scaledRadius * 1.5;
        const armThickness = 8;
        
        // Left arm
        ctx.save();
        ctx.translate(this.x - scaledRadius * 0.8, this.y + scaledRadius * 0.2);
        ctx.rotate(this.facing * 0.7 + Math.sin(this.animationTime * 0.1) * 0.2);
        
        // Arm muscles
        const armGradient = ctx.createLinearGradient(0, 0, armLength, 0);
        armGradient.addColorStop(0, this.frozen > 0 ? '#6366f1' : this.burning > 0 ? '#ef4444' : '#a855f7');
        armGradient.addColorStop(1, this.frozen > 0 ? '#312e81' : this.burning > 0 ? '#7f1d1d' : '#581c87');
        
        ctx.fillStyle = armGradient;
        ctx.beginPath();
        ctx.ellipse(armLength * 0.5, 0, armLength * 0.5, armThickness, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Massive claws
        ctx.strokeStyle = this.frozen > 0 ? '#1e3a8a' : this.burning > 0 ? '#7f1d1d' : '#4c1d95';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        
        for (let i = 0; i < 4; i++) {
            const clawAngle = -0.4 + i * 0.27;
            const clawLength = 15 + i * 2;
            ctx.beginPath();
            ctx.moveTo(armLength, 0);
            ctx.lineTo(
                armLength + clawLength * Math.cos(clawAngle),
                clawLength * Math.sin(clawAngle)
            );
            ctx.stroke();
        }
        ctx.restore();
        
        // Right arm (holding weapon)
        ctx.save();
        ctx.translate(this.x + scaledRadius * 0.8, this.y + scaledRadius * 0.2);
        ctx.rotate(this.facing * 0.7 - Math.sin(this.animationTime * 0.1) * 0.2);
        
        // Arm
        ctx.fillStyle = armGradient;
        ctx.beginPath();
        ctx.ellipse(armLength * 0.5, 0, armLength * 0.5, armThickness, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Demon weapon - flaming mace
        const weaponLength = armLength * 0.8;
        
        // Weapon handle
        ctx.fillStyle = '#44403c';
        ctx.fillRect(armLength - 5, -3, weaponLength, 6);
        
        // Weapon head with spikes
        ctx.fillStyle = '#78716c';
        ctx.shadowColor = '#ff4444';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(armLength + weaponLength - 10, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        
        // Spikes on mace head
        ctx.strokeStyle = '#525252';
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
            const spikeAngle = (Math.PI * 2 * i) / 6;
            ctx.beginPath();
            ctx.moveTo(armLength + weaponLength - 10, 0);
            ctx.lineTo(
                armLength + weaponLength - 10 + 8 * Math.cos(spikeAngle),
                8 * Math.sin(spikeAngle)
            );
            ctx.stroke();
        }
        
        // Fire effect on weapon
        if (Math.sin(this.animationTime * 0.3) > 0) {
            ctx.fillStyle = '#ff6b00';
            ctx.shadowColor = '#ff0000';
            ctx.shadowBlur = 12;
            for (let i = 0; i < 3; i++) {
                const flameX = armLength + weaponLength - 15 + Math.random() * 10;
                const flameY = (Math.random() - 0.5) * 16;
                ctx.beginPath();
                ctx.arc(flameX, flameY, 2 + Math.random() * 3, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        
        ctx.restore();
        
        // Render enhanced smoke particles
        this.smokeParticles.forEach(particle => {
            const alpha = particle.life / particle.maxLife;
            ctx.save();
            ctx.globalAlpha = alpha * 0.7;
            
            // Gradient smoke particles
            const smokeGradient = ctx.createRadialGradient(particle.x, particle.y, 0, particle.x, particle.y, 4);
            smokeGradient.addColorStop(0, '#666');
            smokeGradient.addColorStop(0.5, '#333');
            smokeGradient.addColorStop(1, 'rgba(0,0,0,0)');
            
            ctx.fillStyle = smokeGradient;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, 3 * alpha, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
        
        // Enhanced demon aura with pulsing energy
        const pulseIntensity = Math.sin(this.animationTime * 0.05) * 0.5 + 0.5;
        if (this.animationTime % 40 < 20) {
            ctx.save();
            ctx.globalAlpha = 0.2 + pulseIntensity * 0.3;
            ctx.strokeStyle = this.isCharging ? '#dc2626' : this.color;
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 4]);
            ctx.shadowColor = this.isCharging ? '#dc2626' : this.color;
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(this.x, this.y, scaledRadius + 12 + pulseIntensity * 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }
}

class Wraith extends Enemy {
    constructor(x, y) {
        super(x, y);
        this.radius = 14;
        this.speed = 2.5;
        this.health = 25;
        this.maxHealth = 25;
        this.damage = 12;
        this.color = '#64748b';
        this.scoreValue = 20;
        this.floatOffset = 0;
        this.phaseShift = Math.random() * Math.PI * 2;
        this.ghostTrail = [];
        this.etherealParticles = [];
        this.phaseTimer = 0;
        this.isPhasing = false;
        this.baseSpeed = this.speed;
    }
    
    update(player) {
        this.floatOffset = Math.sin((this.animationTime + this.phaseShift) * 0.08) * 5;
        
        // Wraiths can phase through attacks occasionally
        this.phaseTimer++;
        if (this.phaseTimer >= 300 && !this.isPhasing) { // Every 5 seconds
            this.isPhasing = true;
            this.speed = this.baseSpeed * 1.5;
            this.phaseTimer = 0;
        } else if (this.isPhasing && this.phaseTimer >= 90) { // Phase for 1.5 seconds
            this.isPhasing = false;
            this.speed = this.baseSpeed;
            this.phaseTimer = 0;
        }
        
        super.update(player);
        
        // Add to ghost trail
        this.ghostTrail.push({
            x: this.x,
            y: this.y + this.floatOffset,
            life: 20
        });
        
        if (this.ghostTrail.length > 8) {
            this.ghostTrail.shift();
        }
        
        // Update trail
        this.ghostTrail.forEach(point => point.life--);
        
        // Generate ethereal particles
        if (Math.random() < 0.15) {
            this.etherealParticles.push({
                x: this.x + (Math.random() - 0.5) * this.radius * 2,
                y: this.y + (Math.random() - 0.5) * this.radius * 2,
                vx: (Math.random() - 0.5) * 1,
                vy: (Math.random() - 0.5) * 1,
                life: 40,
                maxLife: 40,
                size: 1 + Math.random() * 2
            });
        }
        
        // Update ethereal particles
        this.etherealParticles.forEach((particle, index) => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.life--;
            particle.vx *= 0.99;
            particle.vy *= 0.99;
            
            if (particle.life <= 0) {
                this.etherealParticles.splice(index, 1);
            }
        });
    }
    
    render(ctx) {
        ctx.save();
        
        // Base transparency with flickering (extra transparent when phasing)
        let baseAlpha = 0.6 + Math.sin((this.animationTime + this.phaseShift) * 0.1) * 0.3;
        if (this.isPhasing) {
            baseAlpha *= 0.4; // Much more transparent when phasing
        }
        ctx.globalAlpha = baseAlpha;
        
        // Render ghost trail
        this.ghostTrail.forEach((point, index) => {
            const trailAlpha = (point.life / 20) * baseAlpha * 0.3;
            ctx.save();
            ctx.globalAlpha = trailAlpha;
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(point.x, point.y, this.radius * (trailAlpha + 0.2), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
        
        // Render ethereal particles
        this.etherealParticles.forEach(particle => {
            const particleAlpha = (particle.life / particle.maxLife) * baseAlpha * 0.7;
            ctx.save();
            ctx.globalAlpha = particleAlpha;
            ctx.fillStyle = '#b8c5d6';
            ctx.shadowColor = '#b8c5d6';
            ctx.shadowBlur = 3;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
        
        // Hurt flash effect
        if (this.hurtFlash > 0) {
            ctx.globalAlpha = baseAlpha * (0.3 + Math.sin(this.hurtFlash * 0.5) * 0.7);
        }
        
        // Status effect colors
        let currentColor = this.color;
        if (this.frozen > 0) {
            currentColor = '#74c0fc';
        } else if (this.burning > 0) {
            currentColor = '#ff6b6b';
        }
        
        ctx.fillStyle = currentColor;
        ctx.shadowColor = currentColor;
        ctx.shadowBlur = 15;
        
        this.renderBody(ctx);
        this.renderHealthBar(ctx);
        
        ctx.restore();
    }
    
    renderBody(ctx) {
        const currentY = this.y + this.floatOffset;
        const scaledRadius = this.radius * this.bodyScale;
        
        ctx.save();
        ctx.globalAlpha *= 0.9;
        
        // Wraith core with multiple layers
        const layers = 3;
        for (let layer = 0; layer < layers; layer++) {
            const layerRadius = scaledRadius * (1 - layer * 0.2);
            const layerAlpha = (layers - layer) / layers;
            
            const gradient = ctx.createRadialGradient(this.x, currentY, 0, this.x, currentY, layerRadius);
            gradient.addColorStop(0, this.frozen > 0 ? `rgba(116, 192, 252, ${layerAlpha * 0.8})` : 
                                    this.burning > 0 ? `rgba(239, 68, 68, ${layerAlpha * 0.8})` : 
                                    `rgba(148, 163, 184, ${layerAlpha * 0.8})`);
            gradient.addColorStop(0.7, this.frozen > 0 ? `rgba(14, 165, 233, ${layerAlpha * 0.5})` : 
                                    this.burning > 0 ? `rgba(220, 38, 38, ${layerAlpha * 0.5})` : 
                                    `rgba(100, 116, 139, ${layerAlpha * 0.5})`);
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.ellipse(this.x, currentY, layerRadius, layerRadius * 0.8, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Multiple wispy tendrils with varying lengths
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 * i) / 8 + this.animationTime * 0.015;
            const tendrilLength = scaledRadius + Math.sin(this.animationTime * 0.04 + i) * 8;
            const thickness = 3 - (i % 3);
            const endX = this.x + Math.cos(angle) * tendrilLength;
            const endY = currentY + Math.sin(angle) * tendrilLength;
            
            // Gradient tendril
            const tendrilGradient = ctx.createLinearGradient(this.x, currentY, endX, endY);
            tendrilGradient.addColorStop(0, this.frozen > 0 ? '#64748b' : this.burning > 0 ? '#7f1d1d' : this.color);
            tendrilGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
            
            ctx.strokeStyle = tendrilGradient;
            ctx.lineWidth = thickness;
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.moveTo(this.x, currentY);
            ctx.quadraticCurveTo(
                this.x + Math.cos(angle) * scaledRadius * 0.6,
                currentY + Math.sin(angle) * scaledRadius * 0.6,
                endX,
                endY
            );
            ctx.stroke();
        }
        
        // Wraith face area
        const faceY = currentY - scaledRadius * 0.2;
        
        // Hollow eye sockets with depth
        ctx.globalAlpha = 1;
        
        // Eye socket shadows
        ctx.fillStyle = '#000';
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(this.x - scaledRadius * 0.3, faceY, 4, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.ellipse(this.x + scaledRadius * 0.3, faceY, 4, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Glowing eye centers
        const eyeGlow = ctx.createRadialGradient(this.x - scaledRadius * 0.3, faceY, 0, this.x - scaledRadius * 0.3, faceY, 5);
        eyeGlow.addColorStop(0, '#ffffff');
        eyeGlow.addColorStop(0.3, '#60a5fa');
        eyeGlow.addColorStop(0.7, '#3b82f6');
        eyeGlow.addColorStop(1, 'rgba(59, 130, 246, 0)');
        
        ctx.fillStyle = eyeGlow;
        ctx.shadowColor = '#60a5fa';
        ctx.shadowBlur = 12;
        
        // Left eye
        ctx.beginPath();
        ctx.arc(this.x - scaledRadius * 0.3, faceY, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Right eye
        ctx.beginPath();
        ctx.arc(this.x + scaledRadius * 0.3, faceY, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Floating pupils that track slightly
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#1e293b';
        const pupilDrift = Math.sin(this.animationTime * 0.08) * 0.8;
        
        ctx.beginPath();
        ctx.arc(this.x - scaledRadius * 0.3 + pupilDrift, faceY, 0.8, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(this.x + scaledRadius * 0.3 - pupilDrift, faceY, 0.8, 0, Math.PI * 2);
        ctx.fill();
        
        // Void mouth with swirling darkness
        const mouthY = currentY + scaledRadius * 0.3;
        const mouthSize = scaledRadius * 0.2;
        
        // Outer void
        ctx.fillStyle = '#000';
        ctx.shadowColor = '#1e293b';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.ellipse(this.x, mouthY, mouthSize, mouthSize * 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner swirl effect
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.7;
        for (let i = 0; i < 3; i++) {
            const spiralAngle = this.animationTime * 0.1 + i * Math.PI * 0.67;
            const spiralRadius = mouthSize * 0.6;
            ctx.beginPath();
            ctx.arc(this.x + Math.cos(spiralAngle) * spiralRadius * 0.3, 
                   mouthY + Math.sin(spiralAngle) * spiralRadius * 0.3, 
                   2, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.restore();
        
        // Ethereal arm-like extensions
        ctx.save();
        const armLength = scaledRadius * 1.8;
        const armWave = Math.sin(this.animationTime * 0.06) * 0.3;
        
        // Left ghostly arm
        ctx.translate(this.x - scaledRadius * 0.7, currentY);
        ctx.rotate(this.facing * 0.4 + armWave);
        
        // Arm gradient
        const armGradient = ctx.createLinearGradient(0, 0, armLength, 0);
        armGradient.addColorStop(0, this.frozen > 0 ? 'rgba(100, 116, 139, 0.6)' : 
                                    this.burning > 0 ? 'rgba(127, 29, 29, 0.6)' : 
                                    'rgba(100, 116, 139, 0.6)');
        armGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        
        ctx.fillStyle = armGradient;
        ctx.beginPath();
        ctx.ellipse(armLength * 0.5, 0, armLength * 0.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Ghostly claws
        ctx.strokeStyle = this.frozen > 0 ? 'rgba(59, 130, 246, 0.7)' : 
                           this.burning > 0 ? 'rgba(220, 38, 38, 0.7)' : 
                           'rgba(148, 163, 184, 0.7)';
        ctx.lineWidth = 2;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 4;
        
        for (let i = 0; i < 5; i++) {
            const clawAngle = -0.6 + i * 0.3;
            const clawLength = 8 + i;
            ctx.beginPath();
            ctx.moveTo(armLength, 0);
            ctx.lineTo(
                armLength + clawLength * Math.cos(clawAngle),
                clawLength * Math.sin(clawAngle)
            );
            ctx.stroke();
        }
        
        ctx.restore();
        
        // Right ghostly arm
        ctx.save();
        ctx.translate(this.x + scaledRadius * 0.7, currentY);
        ctx.rotate(this.facing * 0.4 - armWave);
        
        ctx.fillStyle = armGradient;
        ctx.beginPath();
        ctx.ellipse(armLength * 0.5, 0, armLength * 0.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Ghostly claws
        for (let i = 0; i < 5; i++) {
            const clawAngle = -0.6 + i * 0.3;
            const clawLength = 8 + i;
            ctx.beginPath();
            ctx.moveTo(armLength, 0);
            ctx.lineTo(
                armLength + clawLength * Math.cos(clawAngle),
                clawLength * Math.sin(clawAngle)
            );
            ctx.stroke();
        }
        
        ctx.restore();
        
        // Enhanced ghostly aura with multiple rings
        const pulsePhase = Math.sin(this.animationTime * 0.04);
        for (let ring = 0; ring < 3; ring++) {
            const ringPhase = pulsePhase + ring * Math.PI * 0.67;
            if (Math.sin(ringPhase) > 0.3) {
                ctx.save();
                ctx.globalAlpha = (Math.sin(ringPhase) * 0.3) * (this.isPhasing ? 0.3 : 1);
                ctx.strokeStyle = this.frozen > 0 ? '#3b82f6' : 
                                 this.burning > 0 ? '#dc2626' : '#94a3b8';
                ctx.lineWidth = 1 + ring;
                ctx.setLineDash([4 + ring * 2, 2 + ring]);
                ctx.shadowColor = ctx.strokeStyle;
                ctx.shadowBlur = 8 + ring * 3;
                ctx.beginPath();
                ctx.arc(this.x, currentY, scaledRadius + 12 + ring * 6, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }
}

// Particle Classes
class Particle {
    constructor(x, y, vx, vy, color, life, size, background = false) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.life = life;
        this.maxLife = life;
        this.size = size;
        this.background = background;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
        
        // Fade out
        this.vx *= 0.98;
        this.vy *= 0.98;
    }
    
    render(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class TextParticle extends Particle {
    constructor(x, y, text, color, life) {
        super(x, y, 0, -1, color, life, 20);
        this.text = text;
    }
    
    render(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.font = `${this.size}px Courier New`;
        ctx.textAlign = 'center';
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

// Initialize game
const game = new Game();