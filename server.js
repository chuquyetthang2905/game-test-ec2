const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingInterval: 10000,
  pingTimeout: 5000,
});

const PORT = process.env.PORT || 4567;

app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => {
  res.json({ status: 'ok', players: Object.keys(players).length });
});

// ========================
// GAME CONSTANTS & CONFIG
// ========================
const MAP_WIDTH = 2000;
const MAP_HEIGHT = 1400;
const PLAYER_RADIUS = 24;
const TICK_RATE = 45;
const DT = 1 / TICK_RATE;
const MAX_PICKUPS = 16;
const MIN_TOTAL_FIGHTERS = 5;

const ORIGINS = {
  greece: {
    id: 'greece',
    name: 'Hy Lạp',
    icon: '🏛️',
    maxHp: 100,
    speed: 275,
    skillId: 'zeus_bolt',
    skillName: 'Sét Zeus',
    skillCooldown: 1200,
  },
  rome: {
    id: 'rome',
    name: 'La Mã',
    icon: '🛡️',
    maxHp: 115,
    speed: 255,
    skillId: 'roman_pilum',
    skillName: 'Lao Pilum',
    skillCooldown: 1400,
  },
  egypt: {
    id: 'egypt',
    name: 'Ai Cập',
    icon: '🏺',
    maxHp: 105,
    speed: 265,
    skillId: 'sandstorm',
    skillName: 'Bão Cát Anubis',
    skillCooldown: 1600,
  },
  viking: {
    id: 'viking',
    name: 'Viking',
    icon: '🪓',
    maxHp: 125,
    speed: 250,
    skillId: 'viking_axe',
    skillName: 'Rìu Bão Tố',
    skillCooldown: 1450,
  },
};

const PICKUP_SKILLS = {
  fireball: {
    id: 'fireball',
    name: 'Cầu Lửa',
    emoji: '🔥',
    color: '#ff5722',
    charges: 2,
    speed: 560,
    radius: 16,
    damage: 26,
    knockback: 420,
    aoeRadius: 95,
    ttl: 1.7,
    hitText: 'BÙM!!',
  },
  tidal: {
    id: 'tidal',
    name: 'Sóng Thần',
    emoji: '🌊',
    color: '#00bcd4',
    charges: 2,
    speed: 500,
    radius: 22,
    damage: 18,
    knockback: 780,
    ttl: 1.5,
    hitText: 'VĂNG XA!',
  },
  boulder: {
    id: 'boulder',
    name: 'Đá Tảng',
    emoji: '🪨',
    color: '#8d6e63',
    charges: 2,
    speed: 440,
    radius: 24,
    damage: 32,
    knockback: 520,
    stunMs: 750,
    ttl: 1.6,
    hitText: 'BONK!',
  },
  chaos_apple: {
    id: 'chaos_apple',
    name: 'Táo Hỗn Loạn',
    emoji: '🍎',
    color: '#e91e63',
    charges: 2,
    speed: 580,
    radius: 12,
    damage: 16,
    knockback: 260,
    bounces: 2,
    spread: 3,
    ttl: 2.1,
    hitText: 'ÁI CHÀ!',
  },
  gun: {
    id: 'gun',
    name: 'Súng Liên Thanh',
    emoji: '🔫',
    color: '#ffca28',
    charges: 5,
    burst: 3,
    burstDelayMs: 75,
    speed: 920,
    radius: 7,
    damage: 11,
    knockback: 140,
    ttl: 1.0,
    hitText: 'PẰNG!',
  },
  mega_rocket: {
    id: 'mega_rocket',
    name: 'Tên Lửa Đùng Đùng',
    emoji: '🚀',
    color: '#ff1744',
    charges: 1,
    speed: 510,
    radius: 18,
    damage: 34,
    knockback: 720,
    aoeRadius: 165,
    chainExplosions: 7,
    ttl: 1.55,
    hitText: 'ĐÙNG!!',
  },
};

const ORIGIN_SKILLS = {
  zeus_bolt: {
    id: 'zeus_bolt',
    name: 'Sét Zeus',
    emoji: '⚡',
    color: '#ffd600',
    speed: 780,
    radius: 12,
    damage: 20,
    knockback: 240,
    stunMs: 450,
    ttl: 1.1,
    hitText: 'ZAP!',
  },
  roman_pilum: {
    id: 'roman_pilum',
    name: 'Lao Pilum',
    emoji: '🗡️',
    color: '#ef5350',
    speed: 650,
    radius: 14,
    damage: 26,
    knockback: 520,
    ttl: 1.35,
    hitText: 'PHẬP!',
  },
  sandstorm: {
    id: 'sandstorm',
    name: 'Bão Cát Anubis',
    emoji: '🌪️',
    color: '#f9a825',
    speed: 540,
    radius: 16,
    damage: 20,
    knockback: 380,
    aoeRadius: 75,
    stunMs: 350,
    ttl: 1.45,
    hitText: 'XOÁY CÁT!',
  },
  viking_axe: {
    id: 'viking_axe',
    name: 'Rìu Bão Tố',
    emoji: '🪓',
    color: '#90a4ae',
    speed: 620,
    radius: 15,
    damage: 28,
    knockback: 440,
    bounces: 1,
    ttl: 1.5,
    hitText: 'BỔ ĐẦU!',
  },
};

const PICKUP_KEYS = Object.keys(PICKUP_SKILLS);

// ========================
// MAP GENERATION
// ========================
function generateMap() {
  const obstacles = [
    // Central fountain
    { id: 'fountain', type: 'fountain', x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2, r: 72 },
    // Marble pillars symmetrically placed
    { id: 'p1', type: 'pillar', x: 520, y: 380, r: 42 },
    { id: 'p2', type: 'pillar', x: 1480, y: 380, r: 42 },
    { id: 'p3', type: 'pillar', x: 520, y: 1020, r: 42 },
    { id: 'p4', type: 'pillar', x: 1480, y: 1020, r: 42 },
    { id: 'p5', type: 'pillar', x: 1000, y: 260, r: 36 },
    { id: 'p6', type: 'pillar', x: 1000, y: 1140, r: 36 },
    { id: 'p7', type: 'pillar', x: 300, y: 700, r: 38 },
    { id: 'p8', type: 'pillar', x: 1700, y: 700, r: 38 },
  ];

  // Deterministic pseudo-random helper so map looks lush and balanced
  let seed = 421337;
  function rand() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }

  const trees = [];
  const bushes = [];
  const flowers = [];
  const grassTufts = [];

  function isClearOfObstacles(x, y, pad) {
    for (const o of obstacles) {
      const dx = x - o.x;
      const dy = y - o.y;
      if (dx * dx + dy * dy < (o.r + pad) * (o.r + pad)) return false;
    }
    return true;
  }

  // Olive & Cypress trees (trunks are small solid obstacles, canopies sway!)
  for (let i = 0; i < 18; i++) {
    let x, y, tries = 0;
    do {
      x = 120 + rand() * (MAP_WIDTH - 240);
      y = 120 + rand() * (MAP_HEIGHT - 240);
      tries++;
    } while (!isClearOfObstacles(x, y, 80) && tries < 30);

    const kind = rand() > 0.42 ? 'olive' : 'cypress';
    const scale = 0.85 + rand() * 0.45;
    trees.push({ id: `t${i}`, kind, x: Math.round(x), y: Math.round(y), scale, phase: rand() * Math.PI * 2 });
    // Add trunk collision
    obstacles.push({ id: `trunk_${i}`, type: 'trunk', x: Math.round(x), y: Math.round(y), r: Math.round(16 * scale) });
  }

  // Wiggly bushes (walkable, wiggle on client when players pass through)
  for (let i = 0; i < 28; i++) {
    const x = 90 + rand() * (MAP_WIDTH - 180);
    const y = 90 + rand() * (MAP_HEIGHT - 180);
    if (!isClearOfObstacles(x, y, 40)) continue;
    bushes.push({
      id: `b${i}`,
      x: Math.round(x),
      y: Math.round(y),
      r: Math.round(24 + rand() * 14),
      hasBerries: rand() > 0.55,
      hasEyes: rand() > 0.72, // goofy bush eyes!
    });
  }

  // Cute flowers
  const flowerColors = ['#ffeb3b', '#ff80ab', '#ffffff', '#b388ff', '#ffab40'];
  for (let i = 0; i < 65; i++) {
    const x = 60 + rand() * (MAP_WIDTH - 120);
    const y = 60 + rand() * (MAP_HEIGHT - 120);
    if (!isClearOfObstacles(x, y, 25)) continue;
    flowers.push({
      x: Math.round(x),
      y: Math.round(y),
      color: flowerColors[Math.floor(rand() * flowerColors.length)],
      size: 4 + rand() * 4,
      phase: rand() * Math.PI * 2,
    });
  }

  // Grass tufts
  for (let i = 0; i < 110; i++) {
    grassTufts.push({
      x: Math.round(50 + rand() * (MAP_WIDTH - 100)),
      y: Math.round(50 + rand() * (MAP_HEIGHT - 100)),
      blades: 3 + Math.floor(rand() * 3),
      phase: rand() * Math.PI * 2,
    });
  }

  return { width: MAP_WIDTH, height: MAP_HEIGHT, obstacles, trees, bushes, flowers, grassTufts };
}

const gameMap = generateMap();

// ========================
// GAME STATE
// ========================
const players = {};
let projectiles = [];
let pickups = [];
let nextProjectileId = 1;
let nextPickupId = 1;
let botCounter = 1;
let botsEnabled = true;

const BOT_NAMES_BY_ORIGIN = {
  greece: ['Zeus Tập Sự', 'Achilles Ngáo', 'Athena Chill', 'Hercules 2kg'],
  rome: ['Caesar Béo', 'Spartacus Mini', 'Brutus Lén Lút', 'Nero Châm Lửa'],
  egypt: ['Pharaoh Ngủ Gật', 'Anubis Thích Đùa', 'Cleopatra Quậy', 'Ra Nóng Tính'],
  viking: ['Thor Quên Búa', 'Loki Ném Trộm', 'Ragnar Mũ Sừng', 'Odin Một Mắt'],
};
const ORIGIN_KEYS = Object.keys(ORIGINS);
const TUNICS = ['#42a5f5', '#ef5350', '#66bb6a', '#ab47bc', '#ffa726', '#26c6da', '#ec407a'];

function findSafeSpawn() {
  for (let tries = 0; tries < 40; tries++) {
    const x = 140 + Math.random() * (MAP_WIDTH - 280);
    const y = 140 + Math.random() * (MAP_HEIGHT - 280);
    let ok = true;
    for (const o of gameMap.obstacles) {
      const dx = x - o.x;
      const dy = y - o.y;
      if (dx * dx + dy * dy < (o.r + PLAYER_RADIUS + 30) * (o.r + PLAYER_RADIUS + 30)) {
        ok = false;
        break;
      }
    }
    if (ok) return { x, y };
  }
  return { x: 200, y: 200 };
}

function spawnPickup() {
  if (pickups.length >= MAX_PICKUPS) return;
  const pos = findSafeSpawn();
  const skillKey = PICKUP_KEYS[Math.floor(Math.random() * PICKUP_KEYS.length)];
  const skill = PICKUP_SKILLS[skillKey];
  pickups.push({
    id: nextPickupId++,
    skillId: skill.id,
    x: Math.round(pos.x),
    y: Math.round(pos.y),
    r: 20,
  });
}

// Seed initial pickups
for (let i = 0; i < MAX_PICKUPS; i++) {
  spawnPickup();
}

function createPlayer({ id, name, origin, color, isBot = false }) {
  const originCfg = ORIGINS[origin] || ORIGINS.greece;
  const spawn = findSafeSpawn();
  const now = Date.now();
  return {
    id,
    name: (name || 'Chiến Binh').trim().slice(0, 18),
    origin: originCfg.id,
    color: color || (originCfg.id === 'greece' ? '#29b6f6' : '#ef5350'),
    isBot,
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    angle: 0,
    hp: originCfg.maxHp,
    maxHp: originCfg.maxHp,
    score: 0,
    deaths: 0,
    alive: true,
    paused: false,
    respawnAt: 0,
    invulnUntil: now + 2000,
    stunUntil: 0,
    originCooldownUntil: 0,
    pickupSkill: null,
    pickupCharges: 0,
    input: { up: false, down: false, left: false, right: false, targetX: null, targetY: null, angle: 0 },
    botAI: isBot
      ? {
          wanderAngle: Math.random() * Math.PI * 2,
          nextDecisionAt: 0,
          nextThrowAt: now + 1500 + Math.random() * 1500,
        }
      : null,
  };
}

function maintainBots() {
  const allIds = Object.keys(players);
  const humanCount = allIds.filter((id) => !players[id].isBot).length;
  const botIds = allIds.filter((id) => players[id].isBot);
  const desiredBots = botsEnabled ? Math.max(0, MIN_TOTAL_FIGHTERS - humanCount) : 0;

  while (botIds.length < desiredBots) {
    const origin = ORIGIN_KEYS[botCounter % ORIGIN_KEYS.length];
    const pool = BOT_NAMES_BY_ORIGIN[origin];
    const name = pool[Math.floor(botCounter / ORIGIN_KEYS.length) % pool.length];
    const id = `bot_${botCounter++}`;
    players[id] = createPlayer({
      id,
      name,
      origin,
      color: TUNICS[botCounter % TUNICS.length],
      isBot: true,
    });
    botIds.push(id);
  }

  while (botIds.length > desiredBots) {
    const removeId = botIds.pop();
    delete players[removeId];
  }
}

maintainBots();

function spawnProjectileWave(player, skillCfg, angle) {
  const spreadCount = skillCfg.spread || 1;
  const spreadStep = 0.22;
  const startOffset = -((spreadCount - 1) * spreadStep) / 2;

  for (let i = 0; i < spreadCount; i++) {
    const jitter = skillCfg.burst ? (Math.random() - 0.5) * 0.09 : 0;
    const a = angle + startOffset + i * spreadStep + jitter;
    const spawnDist = PLAYER_RADIUS + skillCfg.radius + 4;
    projectiles.push({
      id: nextProjectileId++,
      ownerId: player.id,
      skillId: skillCfg.id,
      x: player.x + Math.cos(a) * spawnDist,
      y: player.y + Math.sin(a) * spawnDist,
      vx: Math.cos(a) * skillCfg.speed,
      vy: Math.sin(a) * skillCfg.speed,
      r: skillCfg.radius,
      damage: skillCfg.damage,
      knockback: skillCfg.knockback,
      aoeRadius: skillCfg.aoeRadius || 0,
      chainExplosions: skillCfg.chainExplosions || 0,
      stunMs: skillCfg.stunMs || 0,
      bouncesLeft: skillCfg.bounces || 0,
      hitText: skillCfg.hitText || 'BONK!',
      color: skillCfg.color,
      ttl: skillCfg.ttl,
    });
  }

  const sfxType = skillCfg.id === 'gun' ? 'gun' : skillCfg.id === 'mega_rocket' ? 'rocket' : 'throw';
  io.emit('sfx', { type: sfxType, skillId: skillCfg.id, x: Math.round(player.x), y: Math.round(player.y) });
}

function fireSkill(player, skillCfg, angle) {
  const burstCount = skillCfg.burst || 1;
  const delayMs = skillCfg.burstDelayMs || 80;
  spawnProjectileWave(player, skillCfg, angle);
  for (let b = 1; b < burstCount; b++) {
    setTimeout(() => {
      if (!players[player.id] || !players[player.id].alive || players[player.id].paused) return;
      spawnProjectileWave(players[player.id], skillCfg, players[player.id].angle);
    }, b * delayMs);
  }
}

function applyHit(target, attacker, proj, hitAngle) {
  const now = Date.now();
  if (!target.alive || now < target.invulnUntil) return;

  target.hp -= proj.damage;
  target.vx += Math.cos(hitAngle) * proj.knockback;
  target.vy += Math.sin(hitAngle) * proj.knockback;

  if (proj.stunMs) {
    target.stunUntil = Math.max(target.stunUntil, now + proj.stunMs);
  }

  io.emit('hitEffect', {
    x: Math.round(target.x),
    y: Math.round(target.y),
    color: proj.color,
    text: proj.hitText,
    damage: proj.damage,
    aoeRadius: proj.aoeRadius || 0,
  });

  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    target.deaths += 1;
    target.respawnAt = now + 2200;
    target.pickupSkill = null;
    target.pickupCharges = 0;
    target.input.targetX = null;
    target.input.targetY = null;

    if (attacker && attacker.id !== target.id) {
      attacker.score += 1;
      io.emit('killFeed', {
        killer: attacker.name,
        killerOrigin: attacker.origin,
        victim: target.name,
        victimOrigin: target.origin,
        skillId: proj.skillId,
      });
    }
  }
}

// ========================
// BOT AI
// ========================
function updateBotAI(bot, now) {
  if (!bot.alive || now < bot.stunUntil) {
    bot.input.up = bot.input.down = bot.input.left = bot.input.right = false;
    return;
  }

  // Find nearest enemy (ignore paused players so bots don't cheap-shot paused humans)
  let nearestEnemy = null;
  let enemyDistSq = Infinity;
  for (const id of Object.keys(players)) {
    const other = players[id];
    if (other.id === bot.id || !other.alive || other.paused) continue;
    const dx = other.x - bot.x;
    const dy = other.y - bot.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < enemyDistSq) {
      enemyDistSq = d2;
      nearestEnemy = other;
    }
  }

  // Find nearest pickup if bot doesn't have one
  let targetX = null;
  let targetY = null;
  if (!bot.pickupSkill && pickups.length > 0) {
    let bestP = null;
    let bestD2 = Infinity;
    for (const p of pickups) {
      const dx = p.x - bot.x;
      const dy = p.y - bot.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestP = p;
      }
    }
    if (bestP && bestD2 < 520 * 520) {
      targetX = bestP.x;
      targetY = bestP.y;
    }
  }

  if (targetX === null && nearestEnemy) {
    const dist = Math.sqrt(enemyDistSq);
    if (dist > 340) {
      targetX = nearestEnemy.x;
      targetY = nearestEnemy.y;
    } else if (dist < 170) {
      // Back off slightly
      targetX = bot.x - (nearestEnemy.x - bot.x);
      targetY = bot.y - (nearestEnemy.y - bot.y);
    }
  }

  if (now > bot.botAI.nextDecisionAt) {
    bot.botAI.wanderAngle += (Math.random() - 0.5) * 1.8;
    bot.botAI.nextDecisionAt = now + 700 + Math.random() * 800;
  }

  let moveAngle = bot.botAI.wanderAngle;
  if (targetX !== null) {
    moveAngle = Math.atan2(targetY - bot.y, targetX - bot.x);
  }

  // Keep bots away from edges
  if (bot.x < 120) moveAngle = 0;
  else if (bot.x > MAP_WIDTH - 120) moveAngle = Math.PI;
  if (bot.y < 120) moveAngle = Math.PI / 2;
  else if (bot.y > MAP_HEIGHT - 120) moveAngle = -Math.PI / 2;

  bot.input.right = Math.cos(moveAngle) > 0.3;
  bot.input.left = Math.cos(moveAngle) < -0.3;
  bot.input.down = Math.sin(moveAngle) > 0.3;
  bot.input.up = Math.sin(moveAngle) < -0.3;

  if (nearestEnemy) {
    const aimAngle = Math.atan2(nearestEnemy.y - bot.y, nearestEnemy.x - bot.x);
    bot.angle = aimAngle;
    bot.input.angle = aimAngle;

    if (enemyDistSq < 560 * 560 && now > bot.botAI.nextThrowAt) {
      const inaccuracy = (Math.random() - 0.5) * 0.28;
      if (bot.pickupSkill && bot.pickupCharges > 0) {
        const cfg = PICKUP_SKILLS[bot.pickupSkill];
        fireSkill(bot, cfg, aimAngle + inaccuracy);
        bot.pickupCharges -= 1;
        if (bot.pickupCharges <= 0) bot.pickupSkill = null;
        bot.botAI.nextThrowAt = now + 1100 + Math.random() * 900;
      } else if (now >= bot.originCooldownUntil) {
        const originCfg = ORIGINS[bot.origin];
        fireSkill(bot, ORIGIN_SKILLS[originCfg.skillId], aimAngle + inaccuracy);
        bot.originCooldownUntil = now + originCfg.skillCooldown + 500;
        bot.botAI.nextThrowAt = now + 1300 + Math.random() * 1100;
      }
    }
  } else {
    bot.angle = moveAngle;
  }
}

// ========================
// MAIN PHYSICS LOOP
// ========================
function gameTick() {
  const now = Date.now();

  // 1. Update players & bots
  for (const id of Object.keys(players)) {
    const p = players[id];

    if (!p.alive) {
      if (now >= p.respawnAt) {
        const spawn = findSafeSpawn();
        p.x = spawn.x;
        p.y = spawn.y;
        p.vx = 0;
        p.vy = 0;
        p.hp = p.maxHp;
        p.alive = true;
        p.invulnUntil = now + 2000;
        p.stunUntil = 0;
      }
      continue;
    }

    if (p.isBot) {
      updateBotAI(p, now);
    }

    const originCfg = ORIGINS[p.origin];
    let mx = 0;
    let my = 0;
    if (!p.paused && now >= p.stunUntil) {
      if (typeof p.input.targetX === 'number' && typeof p.input.targetY === 'number') {
        const dx = p.input.targetX - p.x;
        const dy = p.input.targetY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          const stepSpeed = Math.min(originCfg.speed, dist / DT);
          mx = (dx / dist) * stepSpeed;
          my = (dy / dist) * stepSpeed;
        } else {
          p.input.targetX = null;
          p.input.targetY = null;
        }
      } else {
        if (p.input.up) my -= 1;
        if (p.input.down) my += 1;
        if (p.input.left) mx -= 1;
        if (p.input.right) mx += 1;
        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          mx = (mx / len) * originCfg.speed;
          my = (my / len) * originCfg.speed;
        }
      }
      p.angle = p.input.angle;
    }

    // Apply movement + knockback velocity
    p.x += (mx + p.vx) * DT;
    p.y += (my + p.vy) * DT;

    // Frame-rate independent knockback friction
    const damping = Math.pow(0.84, DT * 30);
    p.vx *= damping;
    p.vy *= damping;
    if (Math.abs(p.vx) < 2) p.vx = 0;
    if (Math.abs(p.vy) < 2) p.vy = 0;

    // Map boundary clamping
    p.x = Math.max(PLAYER_RADIUS, Math.min(MAP_WIDTH - PLAYER_RADIUS, p.x));
    p.y = Math.max(PLAYER_RADIUS, Math.min(MAP_HEIGHT - PLAYER_RADIUS, p.y));

    // Obstacle collisions
    for (const o of gameMap.obstacles) {
      const dx = p.x - o.x;
      const dy = p.y - o.y;
      const minDist = PLAYER_RADIUS + o.r;
      const d2 = dx * dx + dy * dy;
      if (d2 < minDist * minDist && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const push = minDist - d;
        p.x += (dx / d) * push;
        p.y += (dy / d) * push;
      }
    }

    // Pickup collection
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const minDist = PLAYER_RADIUS + pk.r;
      if (dx * dx + dy * dy <= minDist * minDist) {
        const cfg = PICKUP_SKILLS[pk.skillId];
        p.pickupSkill = cfg.id;
        p.pickupCharges = cfg.charges;
        pickups.splice(i, 1);
        io.emit('sfx', { type: 'pickup', x: pk.x, y: pk.y, playerId: p.id });
        break;
      }
    }
  }

  // 2. Update projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.x += pr.vx * DT;
    pr.y += pr.vy * DT;
    pr.ttl -= DT;

    let remove = false;
    if (pr.ttl <= 0) {
      if (pr.chainExplosions > 0) {
        triggerAoE(pr);
      }
      remove = true;
    }

    // Wall collision / bounce
    if (!remove) {
      let bounced = false;
      if (pr.x - pr.r < 0 || pr.x + pr.r > MAP_WIDTH) {
        if (pr.bouncesLeft > 0) {
          pr.vx = -pr.vx;
          pr.x = Math.max(pr.r, Math.min(MAP_WIDTH - pr.r, pr.x));
          pr.bouncesLeft--;
          bounced = true;
        } else {
          if (pr.aoeRadius > 0) triggerAoE(pr);
          remove = true;
        }
      }
      if (!remove && (pr.y - pr.r < 0 || pr.y + pr.r > MAP_HEIGHT)) {
        if (pr.bouncesLeft > 0) {
          pr.vy = -pr.vy;
          pr.y = Math.max(pr.r, Math.min(MAP_HEIGHT - pr.r, pr.y));
          pr.bouncesLeft--;
          bounced = true;
        } else {
          if (pr.aoeRadius > 0) triggerAoE(pr);
          remove = true;
        }
      }
      if (bounced) {
        io.emit('sfx', { type: 'bounce', x: Math.round(pr.x), y: Math.round(pr.y) });
      }
    }

    // Obstacle collision
    if (!remove) {
      for (const o of gameMap.obstacles) {
        const dx = pr.x - o.x;
        const dy = pr.y - o.y;
        const minDist = pr.r + o.r;
        if (dx * dx + dy * dy < minDist * minDist) {
          if (pr.bouncesLeft > 0) {
            const len = Math.hypot(dx, dy) || 1;
            const nx = dx / len;
            const ny = dy / len;
            const dot = pr.vx * nx + pr.vy * ny;
            pr.vx -= 2 * dot * nx;
            pr.vy -= 2 * dot * ny;
            pr.x = o.x + nx * (minDist + 2);
            pr.y = o.y + ny * (minDist + 2);
            pr.bouncesLeft--;
          } else {
            if (pr.aoeRadius > 0) {
              triggerAoE(pr);
            }
            remove = true;
          }
          break;
        }
      }
    }

    // Player hit detection
    if (!remove) {
      for (const id of Object.keys(players)) {
        const target = players[id];
        if (id === pr.ownerId || !target.alive) continue;
        const dx = target.x - pr.x;
        const dy = target.y - pr.y;
        const minDist = PLAYER_RADIUS + pr.r;
        if (dx * dx + dy * dy <= minDist * minDist) {
          if (pr.aoeRadius > 0) {
            triggerAoE(pr);
          } else {
            const hitAngle = Math.atan2(pr.vy, pr.vx);
            applyHit(target, players[pr.ownerId], pr, hitAngle);
          }
          remove = true;
          break;
        }
      }
    }

    if (remove) {
      projectiles.splice(i, 1);
    }
  }

  // 3. Broadcast compact snapshot
  const playerList = Object.values(players).map((p) => ({
    id: p.id,
    name: p.name,
    origin: p.origin,
    color: p.color,
    isBot: p.isBot,
    x: Math.round(p.x),
    y: Math.round(p.y),
    angle: Number(p.angle.toFixed(2)),
    hp: Math.round(p.hp),
    maxHp: p.maxHp,
    score: p.score,
    alive: p.alive,
    paused: !!p.paused,
    stunned: now < p.stunUntil,
    invuln: now < p.invulnUntil,
    pickupSkill: p.pickupSkill,
    pickupCharges: p.pickupCharges,
    originCd: Math.max(0, p.originCooldownUntil - now),
  }));

  const projList = projectiles.map((pr) => ({
    id: pr.id,
    skillId: pr.skillId,
    x: Math.round(pr.x),
    y: Math.round(pr.y),
    vx: Math.round(pr.vx),
    vy: Math.round(pr.vy),
    r: pr.r,
    color: pr.color,
  }));

  io.emit('state', {
    players: playerList,
    projectiles: projList,
    pickups,
  });
}

const BOOM_WORDS = ['ĐÙNG!!', 'BÙM!!', 'NỔ TUNG!!', 'TOANG!!', 'OÀNH!!'];

function triggerAoE(proj, isSubBoom = false) {
  const attacker = players[proj.ownerId];
  const isMega = proj.chainExplosions > 0 || isSubBoom;
  io.emit('hitEffect', {
    x: Math.round(proj.x),
    y: Math.round(proj.y),
    color: proj.color,
    text: proj.hitText,
    damage: 0,
    aoeRadius: proj.aoeRadius,
    megaBoom: isMega,
    screenFlash: isMega,
  });
  if (isMega) {
    io.emit('sfx', { type: 'boom', x: Math.round(proj.x), y: Math.round(proj.y) });
  }
  for (const id of Object.keys(players)) {
    const target = players[id];
    if (id === proj.ownerId || !target.alive) continue;
    const dx = target.x - proj.x;
    const dy = target.y - proj.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= proj.aoeRadius + PLAYER_RADIUS) {
      const hitAngle = Math.atan2(dy, dx);
      applyHit(target, attacker, { ...proj, aoeRadius: 0 }, hitAngle);
    }
  }

  // Chain explosions across the screen!
  if (proj.chainExplosions > 0) {
    const count = proj.chainExplosions;
    const cx = proj.x;
    const cy = proj.y;
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const a = Math.random() * Math.PI * 2;
        const dist = 70 + Math.random() * 310;
        const bx = Math.max(60, Math.min(MAP_WIDTH - 60, cx + Math.cos(a) * dist));
        const by = Math.max(60, Math.min(MAP_HEIGHT - 60, cy + Math.sin(a) * dist));
        triggerAoE(
          {
            ownerId: proj.ownerId,
            skillId: proj.skillId,
            x: bx,
            y: by,
            damage: 16,
            knockback: 460,
            aoeRadius: 120,
            chainExplosions: 0,
            stunMs: 250,
            hitText: BOOM_WORDS[i % BOOM_WORDS.length],
            color: i % 2 === 0 ? '#ff3d00' : '#ffab00',
          },
          true
        );
      }, (i + 1) * 135);
    }
  }
}

setInterval(gameTick, 1000 / TICK_RATE);
setInterval(spawnPickup, 2200);

// ========================
// SOCKET.IO HANDLERS
// ========================
io.on('connection', (socket) => {
  socket.emit('config', {
    map: gameMap,
    origins: ORIGINS,
    pickupSkills: PICKUP_SKILLS,
    originSkills: ORIGIN_SKILLS,
    botsEnabled,
  });

  socket.on('join', ({ name, origin, color, botsEnabled: reqBots } = {}) => {
    const cleanOrigin = ORIGINS[origin] ? origin : 'greece';
    const safeName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 18) : 'Chiến Binh';
    const safeColor = typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color : undefined;

    if (typeof reqBots === 'boolean') {
      botsEnabled = reqBots;
      io.emit('settingsUpdate', { botsEnabled });
    }

    players[socket.id] = createPlayer({
      id: socket.id,
      name: safeName,
      origin: cleanOrigin,
      color: safeColor,
      isBot: false,
    });
    maintainBots();
    socket.emit('joined', { id: socket.id, botsEnabled });
  });

  socket.on('setBots', (enabled) => {
    if (typeof enabled !== 'boolean') return;
    botsEnabled = enabled;
    maintainBots();
    io.emit('settingsUpdate', { botsEnabled });
  });

  socket.on('setPaused', (paused) => {
    const p = players[socket.id];
    if (!p) return;
    p.paused = !!paused;
    if (p.paused) {
      p.input.up = p.input.down = p.input.left = p.input.right = false;
      p.input.targetX = null;
      p.input.targetY = null;
    }
  });

  socket.on('leave', () => {
    if (players[socket.id]) {
      delete players[socket.id];
      maintainBots();
    }
  });

  socket.on('input', (input = {}) => {
    const p = players[socket.id];
    if (!p || p.paused) return;
    p.input.up = !!input.up;
    p.input.down = !!input.down;
    p.input.left = !!input.left;
    p.input.right = !!input.right;
    if (typeof input.targetX === 'number' && typeof input.targetY === 'number' && !Number.isNaN(input.targetX) && !Number.isNaN(input.targetY)) {
      p.input.targetX = Math.max(PLAYER_RADIUS, Math.min(MAP_WIDTH - PLAYER_RADIUS, input.targetX));
      p.input.targetY = Math.max(PLAYER_RADIUS, Math.min(MAP_HEIGHT - PLAYER_RADIUS, input.targetY));
    } else if (input.targetX === null || input.targetY === null) {
      p.input.targetX = null;
      p.input.targetY = null;
    }
    if (typeof input.angle === 'number' && !Number.isNaN(input.angle)) {
      p.input.angle = input.angle;
    }
  });

  socket.on('throwPickup', () => {
    const p = players[socket.id];
    const now = Date.now();
    if (!p || !p.alive || p.paused || now < p.stunUntil) return;
    if (!p.pickupSkill || p.pickupCharges <= 0) return;

    const cfg = PICKUP_SKILLS[p.pickupSkill];
    if (!cfg) return;
    fireSkill(p, cfg, p.angle);
    p.pickupCharges -= 1;
    if (p.pickupCharges <= 0) {
      p.pickupSkill = null;
    }
  });

  socket.on('useOriginSkill', () => {
    const p = players[socket.id];
    const now = Date.now();
    if (!p || !p.alive || p.paused || now < p.stunUntil) return;
    if (now < p.originCooldownUntil) return;

    const originCfg = ORIGINS[p.origin];
    const skillCfg = ORIGIN_SKILLS[originCfg.skillId];
    fireSkill(p, skillCfg, p.angle);
    p.originCooldownUntil = now + originCfg.skillCooldown;
  });

  socket.on('disconnect', () => {
    if (players[socket.id]) {
      delete players[socket.id];
      maintainBots();
    }
  });
});

server.listen(PORT, () => {
  console.log(`⚔️  Ancient Legends Arena running on http://localhost:${PORT}`);
});
