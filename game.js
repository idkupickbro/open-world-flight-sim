const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const startMenu = document.getElementById('startMenu');
const crashScreen = document.getElementById('crashScreen');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

const altitudeDisplay = document.getElementById('altitude');
const speedDisplay = document.getElementById('speed');
const fuelDisplay = document.getElementById('fuel');
const damageDisplay = document.getElementById('damage');
const flightTimeDisplay = document.getElementById('flightTime');
const maxHeightDisplay = document.getElementById('maxHeight');
const totalScoreDisplay = document.getElementById('totalScore');

// Game States
const GAME_STATE = {
    MENU: 'menu',
    FLYING: 'flying',
    CRASHED: 'crashed'
};

let gameState = GAME_STATE.MENU;

// World parameters
const GROUND_LEVEL = 700;
const MAX_ALTITUDE = 20000;
const WORLD_SIZE = 5000;

// Player/Aircraft
const aircraft = {
    x: WORLD_SIZE / 2,
    y: 150,
    altitude: 5000,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0, // vertical velocity
    pitch: 0, // rotation on X axis
    roll: 0, // rotation on Z axis
    yaw: 0, // rotation on Y axis
    throttle: 0.3,
    fuel: 100,
    damage: 0,
    width: 40,
    height: 20
};

// Game tracking
let flightStartTime = 0;
let flightDuration = 0;
let maxAltitude = 5000;
let maxSpeed = 0;
let fallStartAltitude = 0;
let fallStartTime = 0;
let crashImpactSpeed = 0;
let totalScore = 0;

// Input
const keys = {};

window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') e.preventDefault();
    if (e.key === 'r' || e.key === 'R') {
        if (gameState === GAME_STATE.CRASHED) restartFlight();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
});

// Draw aircraft
function drawAircraft() {
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    
    // Apply rotations
    ctx.rotate(aircraft.roll);
    ctx.rotate(aircraft.pitch * 0.1);
    
    // Fuselage
    ctx.fillStyle = '#FF6600';
    ctx.fillRect(-aircraft.width / 2, -aircraft.height / 2, aircraft.width, aircraft.height);
    
    // Wings
    ctx.fillStyle = '#FF8800';
    ctx.fillRect(-35, -5, 70, 10);
    
    // Tail
    ctx.fillStyle = '#FF5500';
    ctx.fillRect(-aircraft.width / 2 - 10, -3, 10, 6);
    
    // Cockpit
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.arc(0, -aircraft.height / 2 - 3, 4, 0, Math.PI * 2);
    ctx.fill();
    
    // Damage cracks (if damaged)
    if (aircraft.damage > 30) {
        ctx.strokeStyle = '#FF0000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-15, 5);
        ctx.lineTo(-20, 2);
        ctx.stroke();
    }
    
    ctx.restore();
}

// Draw world/terrain
function drawWorld() {
    const scale = 50; // pixels per world unit
    const offsetX = (aircraft.x % WORLD_SIZE) * scale;
    const offsetY = canvas.height - GROUND_LEVEL;
    
    // Ground
    ctx.fillStyle = '#228B22';
    ctx.fillRect(0, offsetY, canvas.width, canvas.height - offsetY);
    
    // Grid pattern for world reference
    ctx.strokeStyle = 'rgba(100, 200, 100, 0.3)';
    ctx.lineWidth = 1;
    for (let i = -WORLD_SIZE; i < WORLD_SIZE; i += 500) {
        const px = (i - aircraft.x + WORLD_SIZE / 2) * (scale / 500) + canvas.width / 2;
        if (px > 0 && px < canvas.width) {
            ctx.beginPath();
            ctx.moveTo(px, 0);
            ctx.lineTo(px, canvas.height);
            ctx.stroke();
        }
    }
    
    // Clouds based on altitude
    if (aircraft.altitude < 15000) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        const cloudY = (15000 - aircraft.altitude) * (canvas.height / MAX_ALTITUDE);
        for (let i = 0; i < 10; i++) {
            ctx.beginPath();
            ctx.arc(canvas.width / 2 + (i - 4.5) * 100, cloudY, 30, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

// Flight physics
function updateFlightPhysics() {
    // Throttle control
    if (keys[' ']) aircraft.throttle = Math.min(aircraft.throttle + 0.05, 1.0);
    if (keys['shift']) aircraft.throttle = Math.max(aircraft.throttle - 0.05, 0);
    
    // Pitch control
    if (keys['w'] || keys['arrowup']) aircraft.pitch = Math.min(aircraft.pitch + 0.1, 1.5);
    if (keys['s'] || keys['arrowdown']) aircraft.pitch = Math.max(aircraft.pitch - 0.1, -1.5);
    
    // Roll control
    if (keys['a'] || keys['arrowleft']) aircraft.roll = Math.min(aircraft.roll + 0.1, 1.0);
    if (keys['d'] || keys['arrowright']) aircraft.roll = Math.max(aircraft.roll - 0.1, -1.0);
    
    // Natural damping
    aircraft.pitch *= 0.95;
    aircraft.roll *= 0.92;
    
    // Thrust
    const thrust = aircraft.throttle * 8;
    
    // Gravity
    const gravity = 0.4;
    
    // Lift from pitch (when flying fast)
    const speed = Math.sqrt(aircraft.velocityX ** 2 + aircraft.velocityY ** 2);
    const lift = (aircraft.pitch * speed * 0.02) - gravity;
    
    // Drag
    const drag = speed * 0.02;
    
    // Vertical velocity (altitude change)
    aircraft.velocityZ += lift - drag;
    aircraft.velocityZ = Math.max(aircraft.velocityZ, -15); // Terminal velocity
    
    // Horizontal velocity
    aircraft.velocityX = thrust * Math.cos(aircraft.roll);
    aircraft.velocityY = thrust * Math.sin(aircraft.roll) * 0.5;
    
    // Update altitude
    aircraft.altitude += aircraft.velocityZ;
    
    // Update position
    aircraft.x += aircraft.velocityX;
    aircraft.y += aircraft.velocityY;
    
    // World wrap
    if (aircraft.x > WORLD_SIZE) aircraft.x = 0;
    if (aircraft.x < 0) aircraft.x = WORLD_SIZE;
    
    // Fuel consumption
    aircraft.fuel = Math.max(aircraft.fuel - aircraft.throttle * 0.05, 0);
    if (aircraft.fuel <= 0) aircraft.throttle = 0;
    
    // Track max altitude
    if (aircraft.altitude > maxAltitude) maxAltitude = aircraft.altitude;
    if (speed > maxSpeed) maxSpeed = speed;
}

// Calculate crash score
function calculateCrashScore() {
    const flightDuration = (Date.now() - flightStartTime) / 1000;
    const currentSpeed = Math.sqrt(aircraft.velocityX ** 2 + aircraft.velocityY ** 2 + aircraft.velocityZ ** 2);
    const fallDuration = (fallStartTime !== 0 ? (Date.now() - fallStartTime) / 1000 : 0);
    
    // Base score from flight time
    let baseScore = flightDuration * 50;
    
    // Impact speed multiplier (higher speed = bigger crash bonus)
    const speedBonus = currentSpeed * 100;
    
    // Fall damage bonus (longer fall = more damage = bigger bonus)
    const fallBonus = fallDuration * 75;
    
    // Damage multiplier (the more damaged, the harder the crash was)
    const damageMultiplier = 1 + (aircraft.damage / 100);
    
    // Altitude bonus (crashing from higher up = more points)
    const altitudeBonus = (fallStartAltitude / MAX_ALTITUDE) * 1000;
    
    const totalCrashBonus = Math.floor((speedBonus + fallBonus + altitudeBonus) * damageMultiplier);
    
    crashImpactSpeed = Math.floor(currentSpeed);
    return totalCrashBonus;
}

// Check crash condition
function checkCrash() {
    if (aircraft.altitude <= 0) {
        // Calculate damage based on fall speed and altitude
        const currentSpeed = Math.sqrt(aircraft.velocityX ** 2 + aircraft.velocityY ** 2 + aircraft.velocityZ ** 2);
        aircraft.damage = Math.min(100, Math.floor(currentSpeed * 5));
        
        const crashScore = calculateCrashScore();
        totalScore += crashScore;
        
        gameState = GAME_STATE.CRASHED;
        showCrashScreen(flightDuration, fallStartTime !== 0 ? (Date.now() - fallStartTime) / 1000 : 0, crashScore);
        return true;
    }
    return false;
}

// Track falling
function updateFallTracking() {
    if (aircraft.altitude < 2000 && aircraft.velocityZ < -5) {
        if (fallStartTime === 0) {
            fallStartTime = Date.now();
            fallStartAltitude = aircraft.altitude;
        }
    } else {
        fallStartTime = 0;
    }
}

// Show crash screen
function showCrashScreen(flightTime, fallTime, crashBonus) {
    document.getElementById('impactSpeed').textContent = crashImpactSpeed + ' mph';
    document.getElementById('fallDuration').textContent = fallTime.toFixed(1) + 's';
    document.getElementById('crashFlightTime').textContent = flightTime.toFixed(1) + 's';
    document.getElementById('crashDamage').textContent = Math.floor(aircraft.damage) + '%';
    document.getElementById('crashBonus').textContent = crashBonus;
    document.getElementById('totalScore').textContent = totalScore;
    
    crashScreen.classList.remove('hidden');
}

// Draw HUD
function drawHUD() {
    // Altitude indicator
    ctx.fillStyle = '#00FF00';
    ctx.font = '14px Courier New';
    ctx.fillText(`ALT: ${Math.floor(aircraft.altitude)} ft`, 10, 30);
    
    // Speed indicator
    const speed = Math.sqrt(aircraft.velocityX ** 2 + aircraft.velocityY ** 2 + aircraft.velocityZ ** 2);
    ctx.fillText(`SPD: ${Math.floor(speed)} mph`, 10, 50);
    
    // Fuel indicator
    ctx.fillText(`FUEL: ${Math.floor(aircraft.fuel)}%`, 10, 70);
    
    // Damage indicator
    ctx.fillText(`DMG: ${Math.floor(aircraft.damage)}%`, 10, 90);
    
    // Flight time
    const flightTime = (Date.now() - flightStartTime) / 1000;
    ctx.fillText(`TIME: ${flightTime.toFixed(1)}s`, 10, 110);
    
    // Throttle bar
    ctx.strokeStyle = '#00FF00';
    ctx.fillStyle = 'rgba(0, 255, 0, 0.5)';
    ctx.fillRect(canvas.width - 120, 20, 100, 15);
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(canvas.width - 120, 20, aircraft.throttle * 100, 15);
    ctx.strokeRect(canvas.width - 120, 20, 100, 15);
    ctx.fillText('THR', canvas.width - 130, 35);
}

// Draw function
function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw world
    drawWorld();
    
    // Draw aircraft
    drawAircraft();
    
    // Draw HUD
    drawHUD();
}

// Update function
function update() {
    if (gameState !== GAME_STATE.FLYING) return;
    
    updateFlightPhysics();
    updateFallTracking();
    checkCrash();
    
    // Update UI panel
    altitudeDisplay.textContent = Math.floor(aircraft.altitude) + ' ft';
    speedDisplay.textContent = Math.floor(Math.sqrt(aircraft.velocityX ** 2 + aircraft.velocityY ** 2 + aircraft.velocityZ ** 2)) + ' mph';
    fuelDisplay.textContent = Math.floor(aircraft.fuel) + '%';
    damageDisplay.textContent = Math.floor(aircraft.damage) + '%';
    flightTimeDisplay.textContent = Math.floor((Date.now() - flightStartTime) / 1000) + 's';
    maxHeightDisplay.textContent = Math.floor(maxAltitude) + ' ft';
    totalScoreDisplay.textContent = totalScore;
}

// Game loop
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Start flight
function startFlight() {
    gameState = GAME_STATE.FLYING;
    startMenu.classList.add('hidden');
    crashScreen.classList.add('hidden');
    
    // Reset values
    flightStartTime = Date.now();
    flightDuration = 0;
    maxAltitude = aircraft.altitude;
    maxSpeed = 0;
    fallStartTime = 0;
    fallStartAltitude = 0;
    crashImpactSpeed = 0;
    
    // Reset aircraft state
    aircraft.velocityX = 0;
    aircraft.velocityY = 0;
    aircraft.velocityZ = 0;
    aircraft.pitch = 0;
    aircraft.roll = 0;
    aircraft.throttle = 0.3;
    aircraft.fuel = 100;
    aircraft.damage = 0;
}

// Restart flight
function restartFlight() {
    startFlight();
}

// Event listeners
startBtn.addEventListener('click', startFlight);
restartBtn.addEventListener('click', restartFlight);

// Start game loop
gameLoop();
