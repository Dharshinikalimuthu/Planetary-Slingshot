// Main game controller for Planetary Slingshot

// Web Audio API synthesized arcade sound effects (no external audio files required)
const SoundFX = {
  ctx: null,
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  },
  playTone(freqStart, freqEnd, duration, type = "sine", volume = 0.15) {
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), this.ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },
  launch() {
    this.playTone(180, 520, 0.22, "triangle", 0.18);
  },
  slingshot() {
    this.playTone(300, 620, 0.18, "sine", 0.1);
  },
  beacon() {
    this.playTone(520, 1040, 0.2, "sine", 0.16);
  },
  fail() {
    this.playTone(220, 55, 0.35, "sawtooth", 0.18);
  },
  victory() {
    this.playTone(440, 880, 0.15, "triangle", 0.15);
    setTimeout(() => this.playTone(660, 1320, 0.25, "triangle", 0.15), 140);
  }
};

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// UI Elements
const hudEl = document.getElementById("hud");
const hudLevel = document.getElementById("hud-level");
const hudBeacons = document.getElementById("hud-beacons");
const hudScore = document.getElementById("hud-score");
const hudTimer = document.getElementById("hud-timer");
const hudAttempts = document.getElementById("hud-attempts");
const hudFuel = document.getElementById("hud-fuel");

const screenTitle = document.getElementById("screen-title");
const screenLevelComplete = document.getElementById("screen-level-complete");
const screenGameOver = document.getElementById("screen-gameover");
const screenVictory = document.getElementById("screen-victory");

const levelCompleteStats = document.getElementById("level-complete-stats");
const gameoverReason = document.getElementById("gameover-reason");
const victoryStats = document.getElementById("victory-stats");

// Buttons
document.getElementById("btn-start").addEventListener("click", () => startGame(selectedLevelIndex));
document.getElementById("btn-next-level").addEventListener("click", nextLevel);
document.getElementById("btn-retry").addEventListener("click", () => loadLevel(currentLevelIndex));
document.getElementById("btn-play-again").addEventListener("click", () => startGame(0));
document.getElementById("btn-reset").addEventListener("click", () => loadLevel(currentLevelIndex));

// Level Selection Cards
let selectedLevelIndex = 0;
const levelCards = document.querySelectorAll(".level-card");
levelCards.forEach((card) => {
  card.addEventListener("click", () => {
    levelCards.forEach((c) => c.classList.remove("active"));
    card.classList.add("active");
    selectedLevelIndex = parseInt(card.dataset.level, 10) || 0;
  });
});

// Game State
const STATE = {
  TITLE: "TITLE",
  PLAYING: "PLAYING",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER",
  VICTORY: "VICTORY"
};

let gameState = STATE.TITLE;
let currentLevelIndex = 0;
let totalScore = 0;
let levelScore = 0;
let timeRemaining = 45;
let launchAttempts = 0;
let lastTime = 0;

// Level entities (deep-cloned per level load)
let currentLevel = null;
let ship = null;
let trail = [];
let particles = [];
let beaconEffects = [];

// Input state
let isDragging = false;
let dragStart = { x: 0, y: 0 };
let dragCurrent = { x: 0, y: 0 };
const keys = {};

// Background stars
const stars = Array.from({ length: 120 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * canvas.height,
  r: Math.random() * 1.5 + 0.4,
  alpha: Math.random() * 0.7 + 0.3
}));

// Keyboard listeners
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyR" && gameState === STATE.PLAYING) {
    loadLevel(currentLevelIndex);
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

// Mouse / Pointer listeners for Slingshot
canvas.addEventListener("pointerdown", (e) => {
  if (gameState !== STATE.PLAYING || ship.launched) return;
  const rect = canvas.getBoundingClientRect();
  dragStart = {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height)
  };
  dragCurrent = { ...dragStart };
  isDragging = true;
});

canvas.addEventListener("pointermove", (e) => {
  if (!isDragging) return;
  const rect = canvas.getBoundingClientRect();
  dragCurrent = {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height)
  };
});

window.addEventListener("pointerup", () => {
  if (!isDragging) return;
  isDragging = false;

  if (gameState !== STATE.PLAYING || ship.launched) return;

  const dx = dragStart.x - dragCurrent.x;
  const dy = dragStart.y - dragCurrent.y;
  const pullDist = Math.hypot(dx, dy);

  if (pullDist > 10) {
    const powerScale = 2.6;
    const maxSpeed = 420;
    let vx = dx * powerScale;
    let vy = dy * powerScale;
    const speed = Math.hypot(vx, vy);
    if (speed > maxSpeed) {
      vx = (vx / speed) * maxSpeed;
      vy = (vy / speed) * maxSpeed;
    }

    ship.vx = vx;
    ship.vy = vy;
    ship.launched = true;
    launchAttempts++;
    SoundFX.launch();
    updateHUD();
  }
});

function showScreen(screen) {
  [screenTitle, screenLevelComplete, screenGameOver, screenVictory].forEach((s) =>
    s.classList.add("hidden")
  );
  if (screen) screen.classList.remove("hidden");
}

function startGame(startIndex = 0) {
  totalScore = 0;
  launchAttempts = 0;
  currentLevelIndex = startIndex;
  loadLevel(currentLevelIndex);
}

function nextLevel() {
  currentLevelIndex++;
  if (currentLevelIndex < LEVELS.length) {
    loadLevel(currentLevelIndex);
  } else {
    gameState = STATE.VICTORY;
    hudEl.classList.add("hidden");
    victoryStats.innerHTML = `You conquered all systems!<br><strong>Final Score: ${totalScore}</strong>`;
    showScreen(screenVictory);
  }
}

function loadLevel(index) {
  currentLevel = JSON.parse(JSON.stringify(LEVELS[index]));
  timeRemaining = currentLevel.timeLimit;
  levelScore = 0;
  trail = [];
  particles = [];
  beaconEffects = [];
  isDragging = false;

  ship = {
    x: currentLevel.spawn.x,
    y: currentLevel.spawn.y,
    vx: 0,
    vy: 0,
    radius: 10,
    fuel: 100,
    launched: false,
    slingshotBonusAwarded: new Set()
  };

  gameState = STATE.PLAYING;
  showScreen(null);
  hudEl.classList.remove("hidden");
  updateHUD();
}

function updateHUD() {
  const collected = currentLevel.beacons.filter((b) => b.collected).length;
  hudLevel.textContent = currentLevel.id;
  hudBeacons.textContent = `${collected}/${currentLevel.beacons.length}`;
  hudScore.textContent = totalScore + levelScore;
  hudTimer.textContent = Math.max(0, timeRemaining).toFixed(1);
  hudAttempts.textContent = launchAttempts;
  hudFuel.textContent = Math.round(ship.fuel);
}

function triggerGameOver(reason) {
  SoundFX.fail();
  gameState = STATE.GAME_OVER;
  gameoverReason.textContent = reason;
  showScreen(screenGameOver);
}

function triggerLevelComplete() {
  SoundFX.victory();
  const timeBonus = Math.round(timeRemaining * 10);
  levelScore += timeBonus;
  totalScore += levelScore;

  if (currentLevelIndex === LEVELS.length - 1) {
    gameState = STATE.VICTORY;
    hudEl.classList.add("hidden");
    victoryStats.innerHTML = `Level 2 Complete! Time Bonus: +${timeBonus}<br><strong>Final Score: ${totalScore}</strong>`;
    showScreen(screenVictory);
  } else {
    gameState = STATE.LEVEL_COMPLETE;
    levelCompleteStats.innerHTML = `Time Bonus: +${timeBonus} pts<br>Level Score: ${levelScore} pts<br><strong>Total Score: ${totalScore}</strong>`;
    showScreen(screenLevelComplete);
  }
}

function update(dt) {
  if (gameState !== STATE.PLAYING) return;

  // Update dynamic hazards even before launch so player can time their shot
  for (const h of currentLevel.hazards) {
    if (h.type === "orbitingMoon") {
      h.angle += h.speed * dt;
      h.x = h.centerX + Math.cos(h.angle) * h.orbitRadius;
      h.y = h.centerY + Math.sin(h.angle) * h.orbitRadius;
    } else if (h.type === "solarPulse") {
      if (h.active) {
        h.currentRadius += h.pulseSpeed * dt;
        if (h.currentRadius >= h.maxRadius) {
          h.active = false;
          h.cooldownTimer = h.cooldown;
        }
      } else {
        h.cooldownTimer -= dt;
        if (h.cooldownTimer <= 0) {
          h.active = true;
          h.currentRadius = h.minRadius;
        }
      }
    } else if (h.type === "rogueAsteroid") {
      h.y += h.vy * dt;
      if (h.y <= h.minY || h.y >= h.maxY) {
        h.vy *= -1;
      }
    }
  }

  if (!ship.launched) return;

  // Countdown timer
  timeRemaining -= dt;
  if (timeRemaining <= 0) {
    timeRemaining = 0;
    updateHUD();
    triggerGameOver("Time ran out before reaching all orbital beacons!");
    return;
  }

  // Gravity
  const { ax, ay } = Physics.computeGravity(ship.x, ship.y, currentLevel.planets);
  ship.vx += ax * dt;
  ship.vy += ay * dt;

  // Optional mid-flight thrusters
  const thrustPower = 140;
  let thrusting = false;
  if (ship.fuel > 0) {
    if (keys["KeyW"] || keys["ArrowUp"]) {
      ship.vy -= thrustPower * dt;
      thrusting = true;
    }
    if (keys["KeyS"] || keys["ArrowDown"]) {
      ship.vy += thrustPower * dt;
      thrusting = true;
    }
    if (keys["KeyA"] || keys["ArrowLeft"]) {
      ship.vx -= thrustPower * dt;
      thrusting = true;
    }
    if (keys["KeyD"] || keys["ArrowRight"]) {
      ship.vx += thrustPower * dt;
      thrusting = true;
    }
    if (thrusting) {
      ship.fuel = Math.max(0, ship.fuel - 28 * dt);
      // Spawn thruster exhaust particles
      const shipAngle = Math.atan2(ship.vy, ship.vx);
      for (let i = 0; i < 2; i++) {
        particles.push({
          x: ship.x - Math.cos(shipAngle) * 12,
          y: ship.y - Math.sin(shipAngle) * 12,
          vx: -Math.cos(shipAngle) * (80 + Math.random() * 60) + (Math.random() - 0.5) * 40,
          vy: -Math.sin(shipAngle) * (80 + Math.random() * 60) + (Math.random() - 0.5) * 40,
          life: 0.35,
          maxLife: 0.35,
          size: Math.random() * 2.5 + 1.5
        });
      }
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) {
      particles.splice(i, 1);
    }
  }

  // Move ship
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Record trail
  trail.push({ x: ship.x, y: ship.y });
  if (trail.length > 60) trail.shift();

  // Check out of bounds
  if (
    ship.x < -30 ||
    ship.x > canvas.width + 30 ||
    ship.y < -30 ||
    ship.y > canvas.height + 30
  ) {
    triggerGameOver("Your spacecraft drifted into deep space!");
    return;
  }

  // Check planet collisions & slingshot style bonus
  for (let i = 0; i < currentLevel.planets.length; i++) {
    const p = currentLevel.planets[i];
    if (Physics.circlesCollide(ship, p)) {
      triggerGameOver("Crashed into a planet!");
      return;
    }
    const dist = Physics.distance(ship.x, ship.y, p.x, p.y);
    if (dist < p.radius + 35 && !ship.slingshotBonusAwarded.has(i)) {
      ship.slingshotBonusAwarded.add(i);
      levelScore += 100;
      SoundFX.slingshot();
    }
  }

  // Check static obstacle collisions
  for (const obs of currentLevel.obstacles) {
    if (Physics.circlesCollide(ship, obs)) {
      const msg =
        obs.kind === "debris"
          ? "Struck space debris!"
          : obs.kind === "meteor"
          ? "Smashed into a meteor rock!"
          : "Collided with an asteroid!";
      triggerGameOver(msg);
      return;
    }
  }

  // Check dynamic hazard collisions
  for (const h of currentLevel.hazards) {
    if (h.type === "orbitingMoon" || h.type === "rogueAsteroid") {
      if (Physics.circlesCollide(ship, h)) {
        triggerGameOver("Destroyed by a moving hazard!");
        return;
      }
    } else if (h.type === "solarPulse" && h.active) {
      const dist = Physics.distance(ship.x, ship.y, h.x, h.y);
      if (Math.abs(dist - h.currentRadius) < ship.radius + 4) {
        triggerGameOver("Vaporized by a solar flare pulse!");
        return;
      }
    }
  }

  // Check beacon collection
  for (const b of currentLevel.beacons) {
    if (!b.collected && Physics.circlesCollide(ship, b)) {
      b.collected = true;
      levelScore += 500;
      SoundFX.beacon();

      // Spawn glowing activation shockwave & burst particles
      beaconEffects.push({ x: b.x, y: b.y, radius: b.radius, maxRadius: 70, life: 0.5, maxLife: 0.5 });
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        const spd = 70 + Math.random() * 60;
        particles.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.45,
          maxLife: 0.45,
          size: 3,
          color: "34, 211, 238"
        });
      }
    }
  }

  // Update beacon activation effects
  for (let i = beaconEffects.length - 1; i >= 0; i--) {
    const ef = beaconEffects[i];
    ef.life -= dt;
    ef.radius += 110 * dt;
    if (ef.life <= 0) {
      beaconEffects.splice(i, 1);
    }
  }

  // Check win condition
  if (currentLevel.beacons.every((b) => b.collected)) {
    updateHUD();
    triggerLevelComplete();
    return;
  }

  updateHUD();
}

function draw(time) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw stars
  for (const s of stars) {
    ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!currentLevel) return;

  // Draw planets & gravity wells
  for (const p of currentLevel.planets) {
    // Transparent circular gravity field
    const fieldGrad = ctx.createRadialGradient(p.x, p.y, p.radius, p.x, p.y, p.gravityRadius);
    fieldGrad.addColorStop(0, p.glowColor);
    fieldGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = fieldGrad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.gravityRadius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle outer gravity boundary ring
    ctx.strokeStyle = p.glowColor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.gravityRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Planet body
    const grad = ctx.createRadialGradient(
      p.x - p.radius * 0.3,
      p.y - p.radius * 0.3,
      p.radius * 0.1,
      p.x,
      p.y,
      p.radius
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.25, p.color);
    grad.addColorStop(1, "#0f172a");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw static obstacles (asteroids, space debris, meteor rocks)
  for (const obs of currentLevel.obstacles) {
    if (obs.kind === "debris") {
      // Metallic space debris
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.rotate(0.6);
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.5;
      ctx.fillRect(-obs.radius * 0.8, -obs.radius * 0.5, obs.radius * 1.6, obs.radius);
      ctx.strokeRect(-obs.radius * 0.8, -obs.radius * 0.5, obs.radius * 1.6, obs.radius);
      ctx.restore();
    } else if (obs.kind === "meteor") {
      // Darkcratered meteor rock
      ctx.fillStyle = "#78350f";
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Asteroid
      ctx.fillStyle = "#64748b";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Draw dynamic hazards
  for (const h of currentLevel.hazards) {
    if (h.type === "orbitingMoon") {
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.type === "solarPulse" && h.active) {
      ctx.strokeStyle = "rgba(249, 115, 22, 0.85)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.currentRadius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (h.type === "rogueAsteroid") {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw orbital beacons
  const pulse = Math.sin(time * 0.005) * 3;
  for (const b of currentLevel.beacons) {
    if (b.collected) continue;

    // Outer glow
    const bGrad = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.radius + 14 + pulse);
    bGrad.addColorStop(0, "rgba(34, 211, 238, 0.9)");
    bGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.3)");
    bGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 14 + pulse, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing ring
    ctx.strokeStyle = "rgba(34, 211, 238, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 6 + pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Core
    ctx.fillStyle = "#ecfeff";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw beacon activation shockwaves
  for (const ef of beaconEffects) {
    const alpha = Math.max(0, ef.life / ef.maxLife);
    ctx.strokeStyle = `rgba(34, 211, 238, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw aiming trajectory preview
  if (isDragging && !ship.launched) {
    const dx = dragStart.x - dragCurrent.x;
    const dy = dragStart.y - dragCurrent.y;
    const powerScale = 2.6;
    const maxSpeed = 420;
    let vx = dx * powerScale;
    let vy = dy * powerScale;
    const speed = Math.hypot(vx, vy);
    if (speed > maxSpeed) {
      vx = (vx / speed) * maxSpeed;
      vy = (vy / speed) * maxSpeed;
    }

    // Slingshot pull line
    ctx.strokeStyle = "rgba(56, 189, 248, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x - dx * 0.5, ship.y - dy * 0.5);
    ctx.stroke();

    // Aiming direction indicator (arrow pointing in launch direction)
    const launchAngle = Math.atan2(vy, vx);
    const powerRatio = Math.min(1, speed / maxSpeed);
    const arrowLen = 28 + powerRatio * 36;
    const tipX = ship.x + Math.cos(launchAngle) * arrowLen;
    const tipY = ship.y + Math.sin(launchAngle) * arrowLen;

    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Arrowhead
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - Math.cos(launchAngle - 0.45) * 9, tipY - Math.sin(launchAngle - 0.45) * 9);
    ctx.lineTo(tipX - Math.cos(launchAngle + 0.45) * 9, tipY - Math.sin(launchAngle + 0.45) * 9);
    ctx.closePath();
    ctx.fill();

    // Launch power meter near spacecraft
    const meterW = 64;
    const meterH = 7;
    const meterX = ship.x - meterW / 2;
    const meterY = ship.y + 22;

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(meterX, meterY, meterW, meterH);

    const meterColor =
      powerRatio > 0.8 ? "#ef4444" : powerRatio > 0.45 ? "#f59e0b" : "#22c55e";
    ctx.fillStyle = meterColor;
    ctx.fillRect(meterX, meterY, meterW * powerRatio, meterH);

    ctx.strokeStyle = "rgba(226, 232, 240, 0.6)";
    ctx.lineWidth = 1;
    ctx.strokeRect(meterX, meterY, meterW, meterH);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.fillText(`PWR ${Math.round(powerRatio * 100)}%`, meterX, meterY + 19);

    // Predicted path
    const points = Physics.predictTrajectory(
      ship.x,
      ship.y,
      vx,
      vy,
      currentLevel.planets
    );
    ctx.fillStyle = "rgba(56, 189, 248, 0.7)";
    for (let i = 0; i < points.length; i += 2) {
      ctx.beginPath();
      ctx.arc(points[i].x, points[i].y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw ship trail
  if (trail.length > 1) {
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) {
      ctx.lineTo(trail[i].x, trail[i].y);
    }
    ctx.stroke();
  }

  // Draw exhaust & activation particles
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    const rgb = pt.color || "251, 146, 60";
    ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw spacecraft
  ctx.save();
  ctx.translate(ship.x, ship.y);
  let angle = 0;
  if (ship.launched) {
    angle = Math.atan2(ship.vy, ship.vx);
  } else if (isDragging) {
    const dx = dragStart.x - dragCurrent.x;
    const dy = dragStart.y - dragCurrent.y;
    if (Math.hypot(dx, dy) > 5) {
      angle = Math.atan2(dy, dx);
    }
  }
  ctx.rotate(angle);

  // Engine glow when launched
  if (ship.launched) {
    const flicker = 6 + Math.random() * 5;
    const flameGrad = ctx.createLinearGradient(-10, 0, -10 - flicker, 0);
    flameGrad.addColorStop(0, "#38bdf8");
    flameGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.lineTo(-10 - flicker, 0);
    ctx.lineTo(-9, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Swept wings
  ctx.fillStyle = "#64748b";
  ctx.beginPath();
  ctx.moveTo(2, -3);
  ctx.lineTo(-9, -11);
  ctx.lineTo(-11, -7);
  ctx.lineTo(-5, -2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(2, 3);
  ctx.lineTo(-9, 11);
  ctx.lineTo(-11, 7);
  ctx.lineTo(-5, 2);
  ctx.closePath();
  ctx.fill();

  // Main fuselage
  ctx.fillStyle = "#f1f5f9";
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(4, -5);
  ctx.lineTo(-9, -4);
  ctx.lineTo(-9, 4);
  ctx.lineTo(4, 5);
  ctx.closePath();
  ctx.fill();

  // Cockpit canopy
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.ellipse(4, 0, 4.5, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Canopy highlight
  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  ctx.beginPath();
  ctx.ellipse(5, -0.7, 2, 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Level 1 Tutorial Instructions
  if (currentLevel.id === 1 && gameState === STATE.PLAYING) {
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1;
    const boxX = 18;
    const boxY = 66;
    const boxW = 350;
    const boxH = 108;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 12px 'Segoe UI', sans-serif";
    ctx.fillText("LEVEL 1 TUTORIAL", boxX + 12, boxY + 20);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "12px 'Segoe UI', sans-serif";
    ctx.fillText("1. Click & drag to aim launch direction.", boxX + 12, boxY + 40);
    ctx.fillText("2. Pull further back to increase launch power.", boxX + 12, boxY + 58);
    ctx.fillText("3. Release to launch into the gravity fields.", boxX + 12, boxY + 76);
    ctx.fillText("4. Curve around planets to hit the beacon & avoid rocks!", boxX + 12, boxY + 94);
    ctx.restore();
  }
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  update(dt);
  draw(timestamp);

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame((t) => {
  lastTime = t;
  gameLoop(t);
});
