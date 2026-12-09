(() => {
  const socket = io();

  // DOM Elements
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const previewCanvas = document.getElementById('previewCanvas');
  const pCtx = previewCanvas.getContext('2d');

  const lobbyOverlay = document.getElementById('lobbyOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const hud = document.getElementById('hud');
  const playerNameInput = document.getElementById('playerName');
  const randomNameBtn = document.getElementById('randomNameBtn');
  const playBtn = document.getElementById('playBtn');
  const previewTag = document.getElementById('previewTag');
  const muteBtn = document.getElementById('muteBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const resumeBtn = document.getElementById('resumeBtn');
  const exitBtn = document.getElementById('exitBtn');
  const lobbyPvpOnly = document.getElementById('lobbyPvpOnly');
  const settingsPvpOnly = document.getElementById('settingsPvpOnly');
  const settingsSound = document.getElementById('settingsSound');
  const modeBadge = document.getElementById('modeBadge');
  const pvpHint = document.getElementById('pvpHint');

  const hudOriginIcon = document.getElementById('hudOriginIcon');
  const hudName = document.getElementById('hudName');
  const hudScore = document.getElementById('hudScore');
  const hudHpBar = document.getElementById('hudHpBar');
  const hudHpText = document.getElementById('hudHpText');
  const leaderboardEl = document.getElementById('leaderboard');
  const killFeedEl = document.getElementById('killFeed');
  const respawnBanner = document.getElementById('respawnBanner');

  const pickupSlot = document.getElementById('pickupSlot');
  const pickupEmoji = document.getElementById('pickupEmoji');
  const pickupLabel = document.getElementById('pickupLabel');
  const pickupCharges = document.getElementById('pickupCharges');
  const originEmoji = document.getElementById('originEmoji');
  const originLabel = document.getElementById('originLabel');
  const originCdOverlay = document.getElementById('originCdOverlay');

  // State
  let config = null;
  let myId = null;
  let joined = false;
  let isPaused = false;
  let botsEnabled = true;
  let selectedOrigin = 'greece';
  let selectedColor = '#29b6f6';
  let muted = false;

  const state = {
    players: [],
    projectiles: [],
    pickups: [],
  };
  const renderPlayers = new Map(); // Smooth interpolation map
  const particles = [];
  const floatingTexts = [];
  const aoeRings = [];
  const clickRipples = [];
  const bushWiggles = new Map();

  const camera = { x: 1000, y: 700, shake: 0 };
  let screenFlash = 0;
  const input = { targetX: null, targetY: null, angle: 0 };
  let leftMouseDown = false;
  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;

  const FUNNY_NAMES = [
    'Zeus Đẹp Trai',
    'Caesar Ném Đá',
    'Pharaoh Ngủ Quên',
    'Thor Mất Búa',
    'Athena Siêu Quậy',
    'Spartacus Mũ Đỏ',
    'Anubis Đi Dạo',
    'Loki Cười Khẩy',
    'Cleopatra Chill',
    'Ragnar Mũ Sừng',
  ];

  const ORIGIN_META = {
    greece: { icon: '🏛️', label: '🏛️ Hy Lạp' },
    rome: { icon: '🛡️', label: '🛡️ La Mã' },
    egypt: { icon: '🏺', label: '🏺 Ai Cập' },
    viking: { icon: '🪓', label: '🪓 Viking' },
  };
  function originIcon(origin) {
    return (ORIGIN_META[origin] && ORIGIN_META[origin].icon) || '⚔️';
  }

  // ========================
  // WEB AUDIO SYNTH (Zero Assets!)
  // ========================
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playTone(freqStart, freqEnd, duration, type = 'sine', vol = 0.12) {
    if (muted || !audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {
      // Ignore audio errors
    }
  }

  function playExplosion() {
    if (muted || !audioCtx) return;
    try {
      // Deep bass thump
      playTone(130, 32, 0.36, 'sawtooth', 0.2);
      // White noise blast
      const bufSize = Math.floor(audioCtx.sampleRate * 0.28);
      const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buf;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 650;
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.28);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      noise.start();
    } catch (e) {
      // Ignore audio errors
    }
  }

  function playGunshot() {
    if (muted || !audioCtx) return;
    playTone(760, 140, 0.065, 'square', 0.09);
  }
  playerNameInput.value = FUNNY_NAMES[Math.floor(Math.random() * FUNNY_NAMES.length)];

  randomNameBtn.addEventListener('click', () => {
    playerNameInput.value = FUNNY_NAMES[Math.floor(Math.random() * FUNNY_NAMES.length)];
  });

  document.querySelectorAll('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedColor = btn.dataset.color;
    });
  });

  document.querySelectorAll('.origin-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.origin-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedOrigin = card.dataset.origin;
      previewTag.textContent = (ORIGIN_META[selectedOrigin] && ORIGIN_META[selectedOrigin].label) || '🏛️ Hy Lạp';
    });
  });

  function syncSoundUI() {
    muteBtn.textContent = muted ? '🔇' : '🔊';
    settingsSound.checked = !muted;
  }

  function syncBotsUI() {
    const pvpOnly = !botsEnabled;
    lobbyPvpOnly.checked = pvpOnly;
    settingsPvpOnly.checked = pvpOnly;
    modeBadge.textContent = pvpOnly ? '👥 Chỉ đấu với người' : '🤖 Có Bot hỗ trợ';
  }

  function clearMovementKeys() {
    leftMouseDown = false;
    input.targetX = null;
    input.targetY = null;
    if (joined) socket.emit('input', input);
  }

  function setPaused(paused) {
    if (!joined) return;
    isPaused = paused;
    pauseOverlay.classList.toggle('hidden', !isPaused);
    if (isPaused) {
      clearMovementKeys();
    }
    socket.emit('setPaused', isPaused);
  }

  function exitToLobby() {
    if (!joined) return;
    clearMovementKeys();
    isPaused = false;
    joined = false;
    myId = null;
    socket.emit('leave');
    pauseOverlay.classList.add('hidden');
    hud.classList.add('hidden');
    respawnBanner.classList.add('hidden');
    pvpHint.classList.add('hidden');
    lobbyOverlay.classList.remove('hidden');
  }

  muteBtn.addEventListener('click', () => {
    muted = !muted;
    syncSoundUI();
  });

  settingsSound.addEventListener('change', () => {
    muted = !settingsSound.checked;
    syncSoundUI();
  });

  settingsPvpOnly.addEventListener('change', () => {
    botsEnabled = !settingsPvpOnly.checked;
    syncBotsUI();
    socket.emit('setBots', botsEnabled);
  });

  lobbyPvpOnly.addEventListener('change', () => {
    botsEnabled = !lobbyPvpOnly.checked;
    syncBotsUI();
  });

  pauseBtn.addEventListener('click', () => setPaused(true));
  resumeBtn.addEventListener('click', () => setPaused(false));
  exitBtn.addEventListener('click', exitToLobby);

  function joinGame() {
    ensureAudio();
    const name = playerNameInput.value.trim() || 'Chiến Binh';
    botsEnabled = !lobbyPvpOnly.checked;
    socket.emit('join', {
      name,
      origin: selectedOrigin,
      color: selectedColor,
      botsEnabled,
    });
  }

  playBtn.addEventListener('click', joinGame);
  playerNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinGame();
  });

  // ========================
  // SOCKET EVENTS
  // ========================
  socket.on('config', (cfg) => {
    config = cfg;
    if (typeof cfg.botsEnabled === 'boolean') {
      botsEnabled = cfg.botsEnabled;
      syncBotsUI();
    }
  });

  socket.on('settingsUpdate', ({ botsEnabled: srvBots } = {}) => {
    if (typeof srvBots === 'boolean') {
      botsEnabled = srvBots;
      syncBotsUI();
    }
  });

  socket.on('joined', ({ id, botsEnabled: srvBots }) => {
    myId = id;
    joined = true;
    isPaused = false;
    if (typeof srvBots === 'boolean') {
      botsEnabled = srvBots;
      syncBotsUI();
    }
    lobbyOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
  });

  socket.on('state', (snapshot) => {
    state.players = snapshot.players;
    state.projectiles = snapshot.projectiles;
    state.pickups = snapshot.pickups;

    const activeIds = new Set();
    for (const p of state.players) {
      activeIds.add(p.id);
      if (!renderPlayers.has(p.id)) {
        renderPlayers.set(p.id, { ...p, rx: p.x, ry: p.y, walkPhase: 0 });
      } else {
        const rp = renderPlayers.get(p.id);
        Object.assign(rp, p);
      }
    }
    for (const id of renderPlayers.keys()) {
      if (!activeIds.has(id)) renderPlayers.delete(id);
    }

    if (joined) {
      updateHUD();
    }
  });

  socket.on('hitEffect', (ev) => {
    const count = ev.megaBoom ? 28 : 14;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = ev.megaBoom ? 90 + Math.random() * 300 : 60 + Math.random() * 180;
      const colors = ev.megaBoom ? ['#ff1744', '#ff9100', '#ffee58', '#424242'] : [ev.color || '#ffd54f'];
      particles.push({
        x: ev.x,
        y: ev.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: ev.megaBoom ? 6 + Math.random() * 10 : 4 + Math.random() * 5,
        color: colors[i % colors.length],
        life: ev.megaBoom ? 0.55 + Math.random() * 0.4 : 0.45 + Math.random() * 0.25,
        maxLife: ev.megaBoom ? 0.95 : 0.7,
      });
    }
    if (ev.text) {
      floatingTexts.push({
        x: ev.x,
        y: ev.y - 24,
        text: ev.damage > 0 ? `${ev.text} -${ev.damage}` : ev.text,
        color: ev.color || '#fff',
        big: !!ev.megaBoom,
        life: ev.megaBoom ? 1.1 : 0.9,
      });
    }
    if (ev.aoeRadius > 0) {
      aoeRings.push({ x: ev.x, y: ev.y, maxR: ev.aoeRadius, r: 12, color: ev.color, life: ev.megaBoom ? 0.48 : 0.35, maxLife: ev.megaBoom ? 0.48 : 0.35 });
    }

    const d = Math.hypot(ev.x - camera.x, ev.y - camera.y);
    if (ev.megaBoom) {
      if (d < 1100) {
        camera.shake = Math.min(26, camera.shake + 16);
        screenFlash = Math.min(0.55, screenFlash + 0.36);
      }
    } else if (d < 500) {
      camera.shake = Math.min(14, camera.shake + (ev.aoeRadius ? 10 : 5));
      playTone(220, 70, 0.16, 'sawtooth', 0.12);
    }
  });

  socket.on('sfx', (ev) => {
    const d = Math.hypot(ev.x - camera.x, ev.y - camera.y);
    if (ev.type === 'boom') {
      if (d < 1200) playExplosion();
      return;
    }
    if (d > 750) return;
    if (ev.type === 'gun') playGunshot();
    if (ev.type === 'rocket') playTone(180, 420, 0.25, 'sawtooth', 0.12);
    if (ev.type === 'throw') playTone(380, 180, 0.12, 'triangle', 0.08);
    if (ev.type === 'pickup' && ev.playerId === myId) playTone(520, 880, 0.15, 'sine', 0.12);
    if (ev.type === 'bounce') playTone(300, 520, 0.09, 'sine', 0.07);
  });

  socket.on('killFeed', (ev) => {
    const item = document.createElement('div');
    item.className = 'kill-item';
    const kIcon = originIcon(ev.killerOrigin);
    const vIcon = originIcon(ev.victimOrigin);
    item.textContent = `${kIcon} ${ev.killer} đã ném bay ${vIcon} ${ev.victim}!`;
    killFeedEl.prepend(item);
    while (killFeedEl.children.length > 4) {
      killFeedEl.removeChild(killFeedEl.lastChild);
    }
    setTimeout(() => item.remove(), 4500);
  });

  // ========================
  // INPUT HANDLING
  // ========================
  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function screenToWorld(sx, sy) {
    return {
      x: camera.x - canvas.width / 2 + sx,
      y: camera.y - canvas.height / 2 + sy,
    };
  }

  function updateAimAngle() {
    const me = renderPlayers.get(myId);
    if (!me) return;
    const world = screenToWorld(mouseX, mouseY);
    input.angle = Math.atan2(world.y - me.ry, world.x - me.rx);
  }

  function emitInputNow() {
    if (!joined || isPaused) return;
    updateAimAngle();
    socket.emit('input', input);
  }

  function setMoveTargetFromMouse(addRipple) {
    if (!config) return;
    const world = screenToWorld(mouseX, mouseY);
    const pad = 24;
    const tx = Math.max(pad, Math.min(config.map.width - pad, world.x));
    const ty = Math.max(pad, Math.min(config.map.height - pad, world.y));
    input.targetX = tx;
    input.targetY = ty;
    if (addRipple) {
      clickRipples.push({ x: tx, y: ty, r: 6, life: 0.4 });
    }
    emitInputNow();
  }

  window.addEventListener('keydown', (e) => {
    if (!joined) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      setPaused(!isPaused);
      return;
    }
    if (isPaused) return;
    if (e.code === 'Space') {
      e.preventDefault();
      ensureAudio();
      emitInputNow();
      socket.emit('throwPickup');
    }
  });

  window.addEventListener('blur', () => {
    clearMovementKeys();
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      leftMouseDown = false;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (joined && !isPaused && leftMouseDown) {
      setMoveTargetFromMouse(false);
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (!joined || isPaused) return;
    ensureAudio();
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (e.button === 0) {
      // Left Click: Move to clicked dot
      leftMouseDown = true;
      setMoveTargetFromMouse(true);
    } else if (e.button === 2) {
      // Right Click: Shoot along aim ray (origin skill / basic shot)
      emitInputNow();
      socket.emit('useOriginSkill');
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Send aim/target heartbeat at 30Hz
  setInterval(() => {
    if (!joined || isPaused) return;
    if (leftMouseDown) {
      setMoveTargetFromMouse(false);
    } else {
      emitInputNow();
    }
  }, 33);

  // ========================
  // HUD UPDATES
  // ========================
  function updateHUD() {
    const me = state.players.find((p) => p.id === myId);
    if (!me || !config) return;

    hudOriginIcon.textContent = originIcon(me.origin);
    hudName.textContent = me.name;
    hudScore.textContent = me.score;

    const hpPct = Math.max(0, Math.min(100, (me.hp / me.maxHp) * 100));
    hudHpBar.style.width = `${hpPct}%`;
    hudHpBar.style.background =
      hpPct > 50
        ? 'linear-gradient(90deg, #4caf50, #8bc34a)'
        : hpPct > 25
        ? 'linear-gradient(90deg, #ff9800, #ffc107)'
        : 'linear-gradient(90deg, #d32f2f, #ff5252)';
    hudHpText.textContent = `${me.hp} / ${me.maxHp}`;

    respawnBanner.classList.toggle('hidden', me.alive);
    pvpHint.classList.toggle('hidden', botsEnabled || state.players.length > 1);

    // Pickup skill slot
    if (me.pickupSkill && config.pickupSkills[me.pickupSkill]) {
      const sk = config.pickupSkills[me.pickupSkill];
      pickupSlot.classList.remove('empty');
      pickupEmoji.textContent = sk.emoji;
      pickupLabel.textContent = sk.name;
      pickupCharges.textContent = `x${me.pickupCharges}`;
    } else {
      pickupSlot.classList.add('empty');
      pickupEmoji.textContent = '❓';
      pickupLabel.textContent = 'Nhặt skill trên map';
      pickupCharges.textContent = '';
    }

    // Origin skill slot
    const oCfg = config.origins[me.origin];
    const oSkill = config.originSkills[oCfg.skillId];
    originEmoji.textContent = oSkill.emoji;
    originLabel.textContent = oSkill.name;
    if (me.originCd > 0) {
      originCdOverlay.classList.add('active');
      originCdOverlay.textContent = `${(me.originCd / 1000).toFixed(1)}s`;
    } else {
      originCdOverlay.classList.remove('active');
      originCdOverlay.textContent = '';
    }

    // Leaderboard
    const sorted = [...state.players].sort((a, b) => b.score - a.score).slice(0, 6);
    leaderboardEl.innerHTML = sorted
      .map((p, idx) => {
        const icon = originIcon(p.origin);
        const isMe = p.id === myId ? 'me' : '';
        return `<li class="${isMe}"><span>${idx + 1}. ${icon} ${escapeHtml(p.name)}</span><span>${p.score} 🏆</span></li>`;
      })
      .join('');
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  // ========================
  // DRAWING HELPERS
  // ========================
  function drawCharacter(c, x, y, angle, origin, color, opts = {}) {
    const { stunned = false, invuln = false, walkPhase = 0, pickupSkill = null, time = 0 } = opts;

    c.save();
    c.translate(x, y);

    // Shadow
    c.fillStyle = 'rgba(0, 0, 0, 0.22)';
    c.beginPath();
    c.ellipse(0, 18, 22, 10, 0, 0, Math.PI * 2);
    c.fill();

    // Invulnerability aura
    if (invuln) {
      c.strokeStyle = `rgba(255, 255, 255, ${0.5 + 0.4 * Math.sin(time * 12)})`;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 0, 31, 0, Math.PI * 2);
      c.stroke();
    }

    // Animated little feet
    const step = Math.sin(walkPhase) * 6;
    c.fillStyle = '#5d4037';
    c.beginPath();
    c.ellipse(-9, 16 + step, 7, 5, 0, 0, Math.PI * 2);
    c.ellipse(9, 16 - step, 7, 5, 0, 0, Math.PI * 2);
    c.fill();

    // Body / Tunic
    c.fillStyle = color;
    c.strokeStyle = '#2d241c';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 23, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Toga / Armor sash
    c.strokeStyle = origin === 'greece' ? '#fff8e1' : '#ffd54f';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, 17, 0.3, Math.PI - 0.3);
    c.stroke();

    // Eyes looking toward aim angle
    const ex = Math.cos(angle) * 6;
    const ey = Math.sin(angle) * 5;
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(ex - 6, ey - 3, 5, 0, Math.PI * 2);
    c.arc(ex + 6, ey - 3, 5, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#1a1a1a';
    c.beginPath();
    c.arc(ex - 6 + Math.cos(angle) * 2, ey - 3 + Math.sin(angle) * 2, 2.5, 0, Math.PI * 2);
    c.arc(ex + 6 + Math.cos(angle) * 2, ey - 3 + Math.sin(angle) * 2, 2.5, 0, Math.PI * 2);
    c.fill();

    // Origin Headgear
    if (origin === 'greece') {
      // Golden Laurel Wreath
      c.strokeStyle = '#ffd54f';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, -10, 17, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
      c.fillStyle = '#aed581';
      for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.ellipse(i * 7, -22 + Math.abs(i) * 2, 5, 3, i * 0.3, 0, Math.PI * 2);
        c.fill();
      }
    } else if (origin === 'rome') {
      // Roman Centurion Red Plume Helmet
      c.fillStyle = '#b0bec5';
      c.strokeStyle = '#37474f';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, -10, 16, Math.PI, 0);
      c.fill();
      c.stroke();

      c.fillStyle = '#e53935';
      c.beginPath();
      c.ellipse(0, -26, 15, 7, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#b71c1c';
      c.stroke();
    } else if (origin === 'egypt') {
      // Pharaoh Striped Nemes Headdress
      c.fillStyle = '#fbc02d';
      c.strokeStyle = '#1a237e';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-22, 4);
      c.lineTo(-18, -22);
      c.quadraticCurveTo(0, -32, 18, -22);
      c.lineTo(22, 4);
      c.lineTo(14, 0);
      c.lineTo(12, -16);
      c.quadraticCurveTo(0, -22, -12, -16);
      c.lineTo(-14, 0);
      c.closePath();
      c.fill();
      c.stroke();

      // Blue royal stripes + golden cobra jewel
      c.strokeStyle = '#1565c0';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-16, -15);
      c.lineTo(16, -15);
      c.stroke();
      c.fillStyle = '#00e5ff';
      c.beginPath();
      c.arc(0, -22, 4, 0, Math.PI * 2);
      c.fill();
    } else if (origin === 'viking') {
      // Viking Horned Helmet
      c.fillStyle = '#78909c';
      c.strokeStyle = '#263238';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, -10, 17, Math.PI, 0);
      c.closePath();
      c.fill();
      c.stroke();

      // Curved ivory horns
      c.fillStyle = '#fff8e1';
      c.strokeStyle = '#6d4c41';
      c.lineWidth = 2;
      // Left horn
      c.beginPath();
      c.moveTo(-14, -14);
      c.quadraticCurveTo(-28, -18, -24, -32);
      c.quadraticCurveTo(-18, -24, -10, -20);
      c.closePath();
      c.fill();
      c.stroke();
      // Right horn
      c.beginPath();
      c.moveTo(14, -14);
      c.quadraticCurveTo(28, -18, 24, -32);
      c.quadraticCurveTo(18, -24, 10, -20);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // Hand holding picked-up weapon or skill orb
    const handX = Math.cos(angle) * 26;
    const handY = Math.sin(angle) * 26;
    if (pickupSkill === 'gun') {
      c.save();
      c.rotate(angle);
      c.fillStyle = '#37474f';
      c.strokeStyle = '#111';
      c.lineWidth = 2;
      c.fillRect(14, -4, 24, 8);
      c.strokeRect(14, -4, 24, 8);
      c.fillStyle = '#ffca28';
      c.fillRect(35, -3, 5, 6);
      c.restore();
    } else if (pickupSkill === 'mega_rocket') {
      c.save();
      c.rotate(angle);
      c.fillStyle = '#4e342e';
      c.strokeStyle = '#111';
      c.lineWidth = 2;
      c.fillRect(6, -7, 32, 14);
      c.strokeRect(6, -7, 32, 14);
      c.fillStyle = '#ff1744';
      c.beginPath();
      c.moveTo(38, -7);
      c.lineTo(48, 0);
      c.lineTo(38, 7);
      c.closePath();
      c.fill();
      c.restore();
    } else if (pickupSkill && config && config.pickupSkills[pickupSkill]) {
      const sk = config.pickupSkills[pickupSkill];
      c.fillStyle = sk.color;
      c.beginPath();
      c.arc(handX, handY, 10, 0, Math.PI * 2);
      c.fill();
      c.font = '13px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(sk.emoji, handX, handY + 1);
    } else {
      c.fillStyle = '#ffcc80';
      c.strokeStyle = '#2d241c';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(handX, handY, 6, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }

    // Stunned spinning stars
    if (stunned) {
      for (let i = 0; i < 3; i++) {
        const sa = time * 6 + (i * Math.PI * 2) / 3;
        c.font = '14px sans-serif';
        c.textAlign = 'center';
        c.fillText('⭐', Math.cos(sa) * 20, -32 + Math.sin(sa) * 6);
      }
    }

    c.restore();
  }

  // ========================
  // MAIN RENDER LOOP
  // ========================
  let lastTime = performance.now();

  function render(nowMs) {
    const dt = Math.min(0.05, (nowMs - lastTime) / 1000);
    lastTime = nowMs;
    const time = nowMs / 1000;

    // Lobby preview character animation
    if (!joined) {
      pCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      drawCharacter(pCtx, 80, 92, Math.sin(time * 1.8) * 0.6, selectedOrigin, selectedColor, {
        walkPhase: time * 5,
        time,
      });
    }

    // Predict local player click-to-move smoothly + interpolate remote players
    for (const rp of renderPlayers.values()) {
      if (rp.id === myId && config && rp.alive && !isPaused && !rp.stunned) {
        const originCfg = config.origins[rp.origin];
        const speed = originCfg ? originCfg.speed : 265;

        if (typeof input.targetX === 'number' && typeof input.targetY === 'number') {
          const dx = input.targetX - rp.rx;
          const dy = input.targetY - rp.ry;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            const step = Math.min(dist, speed * dt);
            rp.rx += (dx / dist) * step;
            rp.ry += (dy / dist) * step;
            rp.walkPhase += dt * 15;
          } else {
            input.targetX = null;
            input.targetY = null;
          }
        }

        // Clamp to map & push out of solid obstacles (matches server physics)
        const pr = 24;
        rp.rx = Math.max(pr, Math.min(config.map.width - pr, rp.rx));
        rp.ry = Math.max(pr, Math.min(config.map.height - pr, rp.ry));
        for (const o of config.map.obstacles) {
          const odx = rp.rx - o.x;
          const ody = rp.ry - o.y;
          const minDist = pr + o.r;
          const d2 = odx * odx + ody * ody;
          if (d2 < minDist * minDist && d2 > 0.0001) {
            const d = Math.sqrt(d2);
            rp.rx += (odx / d) * (minDist - d);
            rp.ry += (ody / d) * (minDist - d);
          }
        }

        // Gentle server reconciliation (instant snap only on large knockback/respawn)
        const err = Math.hypot(rp.x - rp.rx, rp.y - rp.ry);
        if (err > 120) {
          rp.rx = rp.x;
          rp.ry = rp.y;
        } else if (err > 1.5) {
          const pull = Math.min(1, dt * 9);
          rp.rx += (rp.x - rp.rx) * pull;
          rp.ry += (rp.y - rp.ry) * pull;
        }

        // Instant local aim rotation
        updateAimAngle();
        rp.angle = input.angle;
      } else {
        if (rp.id === myId && !rp.alive) {
          input.targetX = null;
          input.targetY = null;
        }
        const dx = rp.x - rp.rx;
        const dy = rp.y - rp.ry;
        const dist = Math.hypot(dx, dy);
        if (dist > 180) {
          rp.rx = rp.x;
          rp.ry = rp.y;
        } else {
          const lerp = Math.min(1, dt * 20);
          rp.rx += dx * lerp;
          rp.ry += dy * lerp;
        }
        if (dist > 1.2) {
          rp.walkPhase += dt * 14;
        }
      }
    }

    // Update camera smoothly
    const me = renderPlayers.get(myId);
    if (me) {
      const camLerp = Math.min(1, dt * 12);
      camera.x += (me.rx - camera.x) * camLerp;
      camera.y += (me.ry - camera.y) * camLerp;
    } else if (config) {
      camera.x = config.map.width / 2 + Math.cos(time * 0.25) * 220;
      camera.y = config.map.height / 2 + Math.sin(time * 0.2) * 140;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (camera.shake > 0.2) {
      shakeX = (Math.random() - 0.5) * camera.shake;
      shakeY = (Math.random() - 0.5) * camera.shake;
      camera.shake *= 0.85;
    } else {
      camera.shake = 0;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!config) {
      requestAnimationFrame(render);
      return;
    }

    const map = config.map;

    ctx.save();
    ctx.translate(
      Math.round(canvas.width / 2 - camera.x + shakeX),
      Math.round(canvas.height / 2 - camera.y + shakeY)
    );

    // 1. Lush Mediterranean Grass Ground
    ctx.fillStyle = '#6ec05d';
    ctx.fillRect(0, 0, map.width, map.height);

    // Subtle meadow grid tiles
    const tileSize = 100;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let gx = 0; gx < map.width; gx += tileSize) {
      for (let gy = 0; gy < map.height; gy += tileSize) {
        if (((gx + gy) / tileSize) % 2 === 0) {
          ctx.fillRect(gx, gy, tileSize, tileSize);
        }
      }
    }

    // Arena marble border
    ctx.strokeStyle = '#e8dcc4';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, map.width, map.height);

    // 2. Swaying Grass Tufts
    ctx.strokeStyle = '#4b9c3e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const g of map.grassTufts) {
      const sway = Math.sin(time * 2.5 + g.phase) * 4;
      for (let b = 0; b < g.blades; b++) {
        const ox = (b - 1) * 5;
        ctx.beginPath();
        ctx.moveTo(g.x + ox, g.y);
        ctx.quadraticCurveTo(g.x + ox + sway * 0.5, g.y - 8, g.x + ox + sway + (b - 1) * 2, g.y - 14);
        ctx.stroke();
      }
    }

    // 3. Cute Flowers
    for (const f of map.flowers) {
      const bob = Math.sin(time * 3 + f.phase) * 1.5;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x + bob, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.arc(f.x + bob, f.y, f.size * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Wiggly Bushes (wiggle when players walk near!)
    for (const b of map.bushes) {
      let wiggle = bushWiggles.get(b.id) || 0;
      for (const rp of renderPlayers.values()) {
        if (!rp.alive) continue;
        if (Math.hypot(rp.rx - b.x, rp.ry - b.y) < b.r + 22) {
          wiggle = 1;
        }
      }
      wiggle = Math.max(0, wiggle - dt * 2.2);
      bushWiggles.set(b.id, wiggle);

      const jiggleX = wiggle > 0 ? Math.sin(time * 32) * 4 * wiggle : 0;
      ctx.save();
      ctx.translate(b.x + jiggleX, b.y);
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath();
      ctx.ellipse(0, 10, b.r, b.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#388e3c';
      ctx.beginPath();
      ctx.arc(-b.r * 0.35, 0, b.r * 0.72, 0, Math.PI * 2);
      ctx.arc(b.r * 0.35, 0, b.r * 0.72, 0, Math.PI * 2);
      ctx.arc(0, -b.r * 0.25, b.r * 0.78, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4caf50';
      ctx.beginPath();
      ctx.arc(-b.r * 0.15, -b.r * 0.3, b.r * 0.48, 0, Math.PI * 2);
      ctx.fill();

      if (b.hasBerries) {
        ctx.fillStyle = '#ff5252';
        ctx.beginPath();
        ctx.arc(-8, -4, 3.5, 0, Math.PI * 2);
        ctx.arc(9, 2, 3.5, 0, Math.PI * 2);
        ctx.arc(1, -10, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (b.hasEyes) {
        // Goofy peeking eyes inside the bush!
        const blink = Math.sin(time * 1.4 + b.x) > 0.96;
        if (!blink) {
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(-6, -2, 4, 0, Math.PI * 2);
          ctx.arc(6, -2, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111';
          ctx.beginPath();
          ctx.arc(-5, -2, 2, 0, Math.PI * 2);
          ctx.arc(7, -2, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 5. Obstacles (Pillars & Central Fountain)
    for (const o of map.obstacles) {
      if (o.type === 'trunk') continue; // Drawn with trees
      if (o.type === 'fountain') {
        // Outer marble rim
        ctx.fillStyle = '#ece5d5';
        ctx.strokeStyle = '#bdb39f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Sparkling water
        ctx.fillStyle = '#29b6f6';
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r - 12, 0, Math.PI * 2);
        ctx.fill();

        // Water ripples
        const ripple = ((time * 28) % (o.r - 22)) + 10;
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.x, o.y, ripple, 0, Math.PI * 2);
        ctx.stroke();

        // Center spout
        ctx.fillStyle = '#fff8e7';
        ctx.beginPath();
        ctx.arc(o.x, o.y, 16, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.type === 'pillar') {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(o.x + 8, o.y + 10, o.r, o.r * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f4efe2';
        ctx.strokeStyle = '#c5bca8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner carved ring
        ctx.strokeStyle = '#dcd3be';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r * 0.65, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 5.5 Click-to-Move Dot Marker & Ripples (no movement line, just clean focus dot)
    if (joined && me && me.alive && typeof input.targetX === 'number' && typeof input.targetY === 'number') {
      const pulse = 1 + Math.sin(time * 9) * 0.16;
      ctx.save();
      ctx.strokeStyle = '#c6ff00';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(input.targetX, input.targetY, 10 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#c6ff00';
      ctx.beginPath();
      ctx.arc(input.targetX, input.targetY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5.6 Aiming Ray rotating with mouse cursor (for Right-Click shot & Space super skill)
    if (joined && me && me.alive && !isPaused) {
      const hasSuperSkill = !!(me.pickupSkill && config.pickupSkills[me.pickupSkill]);
      const superCfg = hasSuperSkill ? config.pickupSkills[me.pickupSkill] : null;
      const aimLen = hasSuperSkill ? 230 : 175;
      const ax = me.rx + Math.cos(me.angle) * aimLen;
      const ay = me.ry + Math.sin(me.angle) * aimLen;
      const startX = me.rx + Math.cos(me.angle) * 30;
      const startY = me.ry + Math.sin(me.angle) * 30;

      ctx.save();
      // Special glowing outer beam when a Space super-skill is ready
      if (hasSuperSkill) {
        ctx.strokeStyle = superCfg.color + '55';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(ax, ay);
        ctx.stroke();
      }

      // Crisp aiming line following mouse
      ctx.strokeStyle = hasSuperSkill ? superCfg.color : 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = hasSuperSkill ? 3 : 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.setLineDash([]);

      // Aim arrowhead at tip
      ctx.translate(ax, ay);
      ctx.rotate(me.angle);
      ctx.fillStyle = hasSuperSkill ? superCfg.color : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -5.5);
      ctx.lineTo(-5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (let i = clickRipples.length - 1; i >= 0; i--) {
      const cr = clickRipples[i];
      cr.life -= dt;
      cr.r += 65 * dt;
      ctx.save();
      ctx.strokeStyle = '#c6ff00';
      ctx.globalAlpha = Math.max(0, cr.life / 0.4);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (cr.life <= 0) clickRipples.splice(i, 1);
    }

    // 6. Skill Pickups
    for (const pk of state.pickups) {
      const sk = config.pickupSkills[pk.skillId];
      if (!sk) continue;
      const bob = Math.sin(time * 4 + pk.id) * 5;
      const pulse = 1 + Math.sin(time * 5 + pk.id) * 0.08;

      ctx.save();
      ctx.translate(pk.x, pk.y + bob);

      // Glow ring
      ctx.fillStyle = sk.color + '44';
      ctx.beginPath();
      ctx.arc(0, 0, pk.r * 1.45 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Orb
      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = sk.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, pk.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sk.emoji, 0, 1);

      // Label underneath
      ctx.font = 'bold 11px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 3;
      ctx.strokeText(sk.name, 0, pk.r + 13);
      ctx.fillText(sk.name, 0, pk.r + 13);
      ctx.restore();
    }

    // 7. Players
    for (const rp of renderPlayers.values()) {
      if (!rp.alive) continue;
      drawCharacter(ctx, rp.rx, rp.ry, rp.angle, rp.origin, rp.color, {
        stunned: rp.stunned,
        invuln: rp.invuln,
        walkPhase: rp.walkPhase,
        pickupSkill: rp.pickupSkill,
        time,
      });

      // Nameplate & mini HP bar
      ctx.save();
      ctx.translate(rp.rx, rp.ry - 38);
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.78)';
      ctx.lineWidth = 3;
      const label = `${originIcon(rp.origin)} ${rp.name}${rp.paused ? ' ⏸️' : ''}`;
      ctx.strokeText(label, 0, -8);
      ctx.fillStyle = rp.id === myId ? '#fff176' : '#ffffff';
      ctx.fillText(label, 0, -8);

      // HP bar
      const bw = 46;
      const pct = Math.max(0, rp.hp / rp.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(-bw / 2, -2, bw, 6);
      ctx.fillStyle = pct > 0.5 ? '#66bb6a' : pct > 0.25 ? '#ffa726' : '#ef5350';
      ctx.fillRect(-bw / 2 + 1, -1, (bw - 2) * pct, 4);
      ctx.restore();
    }

    // 8. Projectiles
    for (const pr of state.projectiles) {
      const sk = config.pickupSkills[pr.skillId] || config.originSkills[pr.skillId];
      ctx.save();
      ctx.translate(pr.x, pr.y);

      if (pr.skillId === 'gun') {
        const a = Math.atan2(pr.vy, pr.vx);
        ctx.rotate(a);
        ctx.fillStyle = '#fff59d';
        ctx.strokeStyle = '#ff6f00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-6, 0, 14, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pr.skillId === 'mega_rocket') {
        const a = Math.atan2(pr.vy, pr.vx);
        ctx.rotate(a);
        // Exhaust flame
        ctx.fillStyle = Math.random() > 0.5 ? '#ff9100' : '#ffee58';
        ctx.beginPath();
        ctx.moveTo(-14, -7);
        ctx.lineTo(-32 - Math.random() * 14, 0);
        ctx.lineTo(-14, 7);
        ctx.closePath();
        ctx.fill();
        // Rocket body
        ctx.fillStyle = '#eceff1';
        ctx.strokeStyle = '#263238';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-14, -8, 24, 16);
        ctx.strokeRect(-14, -8, 24, 16);
        // Red warhead nose
        ctx.fillStyle = '#ff1744';
        ctx.beginPath();
        ctx.moveTo(10, -8);
        ctx.lineTo(24, 0);
        ctx.lineTo(10, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Glow trail
        ctx.fillStyle = pr.color + '55';
        ctx.beginPath();
        ctx.arc(-pr.vx * 0.02, -pr.vy * 0.02, pr.r * 1.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pr.color;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (sk) {
          ctx.font = `${Math.round(pr.r * 1.35)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sk.emoji, 0, 1);
        }
      }
      ctx.restore();
    }

    // 9. Swaying Trees (rendered above players slightly for fun canopy depth)
    for (const t of map.trees) {
      const sway = Math.sin(time * 2 + t.phase) * 4;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.scale, t.scale);

      // Trunk shadow & trunk
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(8, 12, 34, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#6d4c41';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      // Swaying canopy
      ctx.translate(sway, -10);
      if (t.kind === 'olive') {
        ctx.fillStyle = '#558b2f';
        ctx.beginPath();
        ctx.arc(-18, 4, 24, 0, Math.PI * 2);
        ctx.arc(18, 4, 24, 0, Math.PI * 2);
        ctx.arc(0, -14, 26, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7cb342';
        ctx.beginPath();
        ctx.arc(-6, -12, 18, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tall funny Mediterranean cypress tree
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath();
        ctx.ellipse(0, -16, 22, 36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#43a047';
        ctx.beginPath();
        ctx.ellipse(-5, -20, 11, 24, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. AoE Rings, Particles & Floating Comic Texts
    for (let i = aoeRings.length - 1; i >= 0; i--) {
      const ring = aoeRings[i];
      ring.life -= dt;
      ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 14);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = Math.max(0, ring.life / (ring.maxLife || 0.35));
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (ring.life <= 0) aoeRings.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 42 * dt;
      ft.life -= dt;
      ctx.globalAlpha = Math.max(0, ft.life / (ft.big ? 1.1 : 0.9));
      ctx.font = ft.big ? '900 28px sans-serif' : '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = ft.big ? 6 : 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.globalAlpha = 1;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    ctx.restore();

    // Full-screen explosion flash!
    if (screenFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 160, 40, ${screenFlash})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      screenFlash = Math.max(0, screenFlash - dt * 1.9);
    }

    // 11. Minimap (Bottom Right)
    if (joined) {
      drawMinimap(map);
    }

    requestAnimationFrame(render);
  }

  function drawMinimap(map) {
    const mw = 170;
    const mh = Math.round((mw * map.height) / map.width);
    const mx = canvas.width - mw - 16;
    const my = canvas.height - mh - 16;
    const sx = mw / map.width;
    const sy = mh / map.height;

    ctx.save();
    ctx.fillStyle = 'rgba(20, 32, 22, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    // Pickups
    ctx.fillStyle = '#ffd600';
    for (const pk of state.pickups) {
      ctx.fillRect(mx + pk.x * sx - 1.5, my + pk.y * sy - 1.5, 3, 3);
    }

    // Players
    for (const rp of renderPlayers.values()) {
      if (!rp.alive) continue;
      ctx.fillStyle = rp.id === myId ? '#76ff03' : '#ff5252';
      ctx.beginPath();
      ctx.arc(mx + rp.rx * sx, my + rp.ry * sy, rp.id === myId ? 4 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  requestAnimationFrame(render);
})();
