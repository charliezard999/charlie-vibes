// Canvas and context
const canvas = document.getElementById('pongCanvas');
const ctx = canvas.getContext('2d');

// Game objects
const paddle = {
    width: 10,
    height: 80,
    speed: 9
};

const ball = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    radius: 8,
    speedX: 5,
    speedY: 5,
    maxSpeed: 20,
    trail: [],
    baseMaxSpeed: 8,
    sparks: []
};

const player1 = {
    x: 20,
    y: canvas.height / 2 - paddle.height / 2,
    ...paddle
};

const player2 = {
    x: canvas.width - 20 - paddle.width,
    y: canvas.height / 2 - paddle.height / 2,
    ...paddle
};

// Game state
const gameState = {
    player1Score: 0,
    player2Score: 0,
    gameRunning: false,
    gamePaused: false,
    consecutiveHits: 0,
    speedMultiplier: 1
};

// Input handling
const keys = {
    w: false,
    s: false,
    o: false,
    k: false
};

// Event listeners for keyboard
document.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    
    if (key === 'w') keys.w = true;
    if (key === 's') keys.s = true;
    if (key === 'o') keys.o = true;
    if (key === 'k') keys.k = true;
    
    // Start/pause with space
    if (e.code === 'Space') {
        e.preventDefault();
        if (!gameState.gameRunning) {
            startGame();
        } else {
            gameState.gamePaused = !gameState.gamePaused;
        }
    }
});

document.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    
    if (key === 'w') keys.w = false;
    if (key === 's') keys.s = false;
    if (key === 'o') keys.o = false;
    if (key === 'k') keys.k = false;
});

// Reset button
document.getElementById('resetBtn').addEventListener('click', resetGame);

// Game functions
function startGame() {
    gameState.gameRunning = true;
    gameState.gamePaused = false;
    gameLoop();
}

function resetGame() {
    gameState.player1Score = 0;
    gameState.player2Score = 0;
    gameState.gameRunning = false;
    gameState.gamePaused = false;
    gameState.consecutiveHits = 0;
    gameState.speedMultiplier = 1;
    
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.speedX = 5;
    ball.speedY = 5;
    ball.trail = [];
    ball.sparks = [];
    
    player1.y = canvas.height / 2 - paddle.height / 2;
    player2.y = canvas.height / 2 - paddle.height / 2;
    
    updateScore();
    draw();
}

function updateScore() {
    document.getElementById('player1Score').textContent = gameState.player1Score;
    document.getElementById('player2Score').textContent = gameState.player2Score;
}

function updatePaddles() {
    // Player speed is fixed, not affected by fire modes
    const playerSpeed = paddle.speed;
    
    // Player 1 (W/S)
    if (keys.w && player1.y > 0) {
        player1.y -= playerSpeed;
    }
    if (keys.s && player1.y < canvas.height - player1.height) {
        player1.y += playerSpeed;
    }
    
    // Player 2 (O/K)
    if (keys.o && player2.y > 0) {
        player2.y -= playerSpeed;
    }
    if (keys.k && player2.y < canvas.height - player2.height) {
        player2.y += playerSpeed;
    }
}

function updateBall() {
    // Add trail point for fire effect (red at 10+, blue at 15+)
    if (gameState.consecutiveHits >= 10) {
        ball.trail.push({x: ball.x, y: ball.y, life: 15});
    }
    
    // Update trail
    ball.trail = ball.trail.filter(t => {
        t.life--;
        return t.life > 0;
    });
    
    // Update sparks
    updateSparks();
    
    ball.x += ball.speedX;
    ball.y += ball.speedY;
    
    // Top and bottom collision
    if (ball.y - ball.radius < 0 || ball.y + ball.radius > canvas.height) {
        ball.speedY = -ball.speedY;
        ball.y = Math.max(ball.radius, Math.min(canvas.height - ball.radius, ball.y));
        createWallSparks();
    }
    
    // Paddle collision with Player 1
    if (
        ball.x - ball.radius < player1.x + player1.width &&
        ball.y > player1.y &&
        ball.y < player1.y + player1.height
    ) {
        ball.speedX = -ball.speedX;
        ball.x = player1.x + player1.width + ball.radius;
        
        // Add some spin based on where the ball hit the paddle
        const hitPos = (ball.y - (player1.y + player1.height / 2)) / (player1.height / 2);
        ball.speedY += hitPos * 3;
        
        // Increment consecutive hits
        gameState.consecutiveHits++;
        updateSpeedMultiplier();
        
        // Increase ball speed slightly
        ball.speedX *= 1.05;
    }
    
    // Paddle collision with Player 2
    if (
        ball.x + ball.radius > player2.x &&
        ball.y > player2.y &&
        ball.y < player2.y + player2.height
    ) {
        ball.speedX = -ball.speedX;
        ball.x = player2.x - ball.radius;
        
        // Add some spin based on where the ball hit the paddle
        const hitPos = (ball.y - (player2.y + player2.height / 2)) / (player2.height / 2);
        ball.speedY += hitPos * 3;
        
        // Increment consecutive hits
        gameState.consecutiveHits++;
        updateSpeedMultiplier();
        
        // Increase ball speed slightly
        ball.speedX *= 1.05;
    }
    
    // Scoring
    if (ball.x < 0) {
        gameState.player2Score++;
        resetBallAfterScore();
    } else if (ball.x > canvas.width) {
        gameState.player1Score++;
        resetBallAfterScore();
    }
    
    // Cap ball speed based on multiplier
    const speed = Math.sqrt(ball.speedX ** 2 + ball.speedY ** 2);
    if (speed > ball.maxSpeed) {
        ball.speedX = (ball.speedX / speed) * ball.maxSpeed;
        ball.speedY = (ball.speedY / speed) * ball.maxSpeed;
    }
    
    updateScore();
}

function updateSpeedMultiplier() {
    // Red fire (10-14 hits): slightly slower increase
    // Blue fire (15+ hits): faster increase
    if (gameState.consecutiveHits < 10) {
        gameState.speedMultiplier = 1 + (gameState.consecutiveHits / 20);
    } else if (gameState.consecutiveHits < 15) {
        // Red fire mode: slower progression
        gameState.speedMultiplier = 1 + (gameState.consecutiveHits / 22);
    } else {
        // Blue fire mode: faster progression
        gameState.speedMultiplier = 1 + (gameState.consecutiveHits / 15);
    }
    
    // Update max ball speed
    ball.maxSpeed = ball.baseMaxSpeed + (gameState.consecutiveHits / 2);
}

function createWallSparks() {
    const sparkCount = 8; // Limit sparks per hit for performance
    const sparkSpeed = 4;
    
    // Determine direction based on which wall was hit
    let sparkAngle;
    if (ball.y - ball.radius < 0) {
        // Hit top wall - sparks go upward
        sparkAngle = -Math.PI / 2;
    } else {
        // Hit bottom wall - sparks go downward
        sparkAngle = Math.PI / 2;
    }
    
    // Create sparks in a spread pattern
    for (let i = 0; i < sparkCount; i++) {
        const angle = sparkAngle + (Math.random() - 0.5) * Math.PI / 2.5; // ±36 degrees spread
        const spark = {
            x: ball.x,
            y: ball.y,
            vx: Math.cos(angle) * sparkSpeed + (Math.random() - 0.5) * 0.3,
            vy: Math.sin(angle) * sparkSpeed + (Math.random() - 0.5) * 0.3,
            life: 8,
            maxLife: 8,
            size: Math.random() * 2 + 0.8
        };
        ball.sparks.push(spark);
    }
}

function updateSparks() {
    for (let i = ball.sparks.length - 1; i >= 0; i--) {
        const spark = ball.sparks[i];
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.life--;
        
        // Add slight gravity
        spark.vy += 0.15;
        
        if (spark.life <= 0) {
            ball.sparks.splice(i, 1);
        }
    }
}

function resetBall() {
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
    ball.speedX = (Math.random() > 0.5 ? 1 : -1) * 5;
    ball.speedY = (Math.random() - 0.5) * 5;
    ball.sparks = [];
}

function resetBallAfterScore() {
    // Reset ball and consecutive hits counter
    gameState.consecutiveHits = 0;
    gameState.speedMultiplier = 1;
    ball.maxSpeed = ball.baseMaxSpeed;
    ball.trail = [];
    ball.sparks = [];
    resetBall();
}

function draw() {
    // Clear canvas
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw center line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // Draw wall collision sparks
    for (const spark of ball.sparks) {
        const opacity = spark.life / spark.maxLife * 0.9;
        ctx.fillStyle = `rgba(220, 220, 220, ${opacity})`;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Draw fire trail if active (10+ consecutive hits)
    if (gameState.consecutiveHits >= 10) {
        for (let i = 0; i < ball.trail.length; i++) {
            const trail = ball.trail[i];
            const opacity = trail.life / 15;
            
            if (gameState.consecutiveHits >= 15) {
                // Blue fire: cooler and more intense
                const gradient = ctx.createRadialGradient(trail.x, trail.y, 0, trail.x, trail.y, 15);
                gradient.addColorStop(0, `rgba(100, 200, 255, ${opacity * 0.8})`);
                gradient.addColorStop(0.5, `rgba(0, 150, 255, ${opacity * 0.5})`);
                gradient.addColorStop(1, `rgba(0, 100, 200, ${opacity * 0.1})`);
                ctx.fillStyle = gradient;
            } else {
                // Red fire: warm
                const gradient = ctx.createRadialGradient(trail.x, trail.y, 0, trail.x, trail.y, 15);
                gradient.addColorStop(0, `rgba(255, 200, 0, ${opacity * 0.8})`);
                gradient.addColorStop(0.5, `rgba(255, 100, 0, ${opacity * 0.5})`);
                gradient.addColorStop(1, `rgba(255, 0, 0, ${opacity * 0.1})`);
                ctx.fillStyle = gradient;
            }
            
            ctx.beginPath();
            ctx.arc(trail.x, trail.y, 8 + (15 - trail.life), 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Draw paddles
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(player1.x, player1.y, player1.width, player1.height);
    ctx.fillRect(player2.x, player2.y, player2.width, player2.height);
    
    // Draw ball
    if (gameState.consecutiveHits >= 15) {
        // Blue fire ball
        ctx.fillStyle = '#00aaff';
    } else if (gameState.consecutiveHits >= 10) {
        // Red fire ball
        ctx.fillStyle = '#ff6600';
    } else {
        ctx.fillStyle = '#ffffff';
    }
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw glow effect around ball
    if (gameState.consecutiveHits >= 15) {
        ctx.strokeStyle = 'rgba(0, 150, 255, 0.6)';
    } else if (gameState.consecutiveHits >= 10) {
        ctx.strokeStyle = 'rgba(255, 100, 0, 0.5)';
    } else {
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.3)';
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    
    // Draw consecutive hits counter
    if (gameState.consecutiveHits > 0 && gameState.gameRunning && !gameState.gamePaused) {
        if (gameState.consecutiveHits >= 15) {
            ctx.fillStyle = '#00aaff';
        } else if (gameState.consecutiveHits >= 10) {
            ctx.fillStyle = '#ff6600';
        } else {
            ctx.fillStyle = '#00ff88';
        }
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`${gameState.consecutiveHits} Hits`, canvas.width / 2, 40);
        
        if (gameState.consecutiveHits >= 15) {
            ctx.fillStyle = '#00aaff';
            ctx.font = 'bold 16px Arial';
            ctx.fillText('BLUE INFERNO MODE!', canvas.width / 2, 65);
        } else if (gameState.consecutiveHits >= 10) {
            ctx.fillStyle = '#ff6600';
            ctx.font = 'bold 16px Arial';
            ctx.fillText('RED FIRE MODE ACTIVATED!', canvas.width / 2, 65);
        }
    }
    
    // Draw game status
    if (!gameState.gameRunning) {
        ctx.fillStyle = 'rgba(0, 255, 136, 0.8)';
        ctx.font = 'bold 32px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Press SPACE to Start', canvas.width / 2, canvas.height / 2);
    } else if (gameState.gamePaused) {
        ctx.fillStyle = 'rgba(0, 255, 136, 0.8)';
        ctx.font = 'bold 32px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED - Press SPACE to Resume', canvas.width / 2, canvas.height / 2);
    }
}

function gameLoop() {
    if (!gameState.gameRunning) return;
    
    if (!gameState.gamePaused) {
        updatePaddles();
        updateBall();
    }
    
    draw();
    requestAnimationFrame(gameLoop);
}

// Initialize
resetGame();
draw();
