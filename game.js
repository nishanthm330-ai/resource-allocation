(function () {
  "use strict";

  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");

  var W = 960;
  var H = 540;

  var STATE = {
    MENU: "menu",
    LEVEL_SELECT: "level_select",
    HOW_TO_PLAY: "how_to_play",
    PLAYING: "playing",
    PAUSED: "paused",
    WIN: "win",
    LOSE: "lose"
  };

  var soundEnabled = true;
  var audioCtx = null;
  function playSound(kind) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        var AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioCtor) audioCtx = new AudioCtor();
      }
      if (!audioCtx) return;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      var now = audioCtx.currentTime;
      if (kind === "load") { osc.frequency.setValueAtTime(520, now); gain.gain.setValueAtTime(0.08, now); osc.start(now); osc.stop(now + 0.08); }
      else if (kind === "deliver") { osc.frequency.setValueAtTime(680, now); osc.frequency.exponentialRampToValueAtTime(880, now + 0.1); gain.gain.setValueAtTime(0.09, now); osc.start(now); osc.stop(now + 0.12); }
      else if (kind === "error") { osc.type = "sawtooth"; osc.frequency.setValueAtTime(190, now); gain.gain.setValueAtTime(0.06, now); osc.start(now); osc.stop(now + 0.12); }
      else if (kind === "win") { osc.frequency.setValueAtTime(523, now); osc.frequency.setValueAtTime(659, now + 0.09); osc.frequency.setValueAtTime(784, now + 0.18); gain.gain.setValueAtTime(0.1, now); osc.start(now); osc.stop(now + 0.32); }
      else if (kind === "lose") { osc.type = "triangle"; osc.frequency.setValueAtTime(280, now); osc.frequency.exponentialRampToValueAtTime(140, now + 0.25); gain.gain.setValueAtTime(0.1, now); osc.start(now); osc.stop(now + 0.28); }
      else { osc.frequency.setValueAtTime(440, now); gain.gain.setValueAtTime(0.06, now); osc.start(now); osc.stop(now + 0.05); }
    } catch (e) {}
  }

  var progress = {
    level1Won: false,
    stars: [0, 0],
    bestScores: [0, 0],
    soundEnabled: true
  };
  try {
    var saved = window.localStorage.getItem("resourceAllocationProgress");
    if (saved) {
      var parsed = JSON.parse(saved);
      if (parsed && typeof parsed.level1Won === "boolean") {
        progress = parsed;
        if (typeof parsed.soundEnabled === "boolean") soundEnabled = parsed.soundEnabled;
      }
    }
  } catch (e) {}

  function saveProgress() {
    try {
      progress.soundEnabled = soundEnabled;
      window.localStorage.setItem("resourceAllocationProgress", JSON.stringify(progress));
    } catch (e) {}
  }

  var menuIndex = 0; // 0=PLAY, 1=HOW TO PLAY, 2=SOUND
  var selectIndex = 0; // 0=Level 1, 1=Level 2, 2=Back

  var COLORS = {
    bg: "#0d1522",
    grid: "rgba(96, 134, 180, 0.08)",
    panel: "rgba(12, 21, 35, 0.92)",
    border: "rgba(128, 168, 218, 0.3)",
    text: "#eaf2fd",
    muted: "#95aac5",
    energy: "#f7c948",
    water: "#4fd1e8",
    food: "#8ef5a8",
    depot: "#7ea8ff",
    danger: "#ff5c72",
    blocker: "#2a3b55",
    blockerStroke: "#4d678c"
  };

  var RESOURCE_META = {
    energy: { label: "ENERGY", key: "1", color: COLORS.energy },
    water: { label: "WATER", key: "2", color: COLORS.water },
    food: { label: "FOOD", key: "3", color: COLORS.food }
  };

  var HUD_HEIGHT = 60;
  var PAD_W = 130;
  var PAD_H = 90;

  var LEVELS = [
    {
      number: 1,
      name: "LEVEL 1 — TRAINING",
      subtitle: "Untimed • Open Arena • Deliver minimums to all 3 stations",
      timed: false,
      timeLimit: 0,
      depot: { name: "DEPOT", x: 480, y: 460, padW: PAD_W, padH: PAD_H },
      depotStock: { energy: 6, water: 6, food: 4 },
      stations: [
        {
          id: "hospital", kind: "hospital", name: "HOSPITAL",
          x: 160, y: 170, padW: PAD_W, padH: PAD_H, r: 36,
          min: { energy: 2, water: 1, food: 1 },
          max: { energy: 3, water: 3, food: 1 }
        },
        {
          id: "farm", kind: "farm", name: "FARM",
          x: 480, y: 150, padW: PAD_W, padH: PAD_H, r: 36,
          min: { energy: 1, water: 2, food: 0 },
          max: { energy: 2, water: 4, food: 1 }
        },
        {
          id: "factory", kind: "factory", name: "FACTORY",
          x: 800, y: 170, padW: PAD_W, padH: PAD_H, r: 36,
          min: { energy: 2, water: 1, food: 1 },
          max: { energy: 4, water: 2, food: 2 }
        }
      ],
      blockers: []
    },
    {
      number: 2,
      name: "LEVEL 2 — TIMED BLOCKERS",
      subtitle: "90 Seconds • Navigate blockers • Balance limited stock",
      timed: true,
      timeLimit: 90,
      depot: { name: "DEPOT", x: 480, y: 460, padW: PAD_W, padH: PAD_H },
      depotStock: { energy: 8, water: 8, food: 6 },
      stations: [
        {
          id: "hospital", kind: "hospital", name: "HOSPITAL",
          x: 130, y: 170, padW: PAD_W, padH: PAD_H, r: 36,
          min: { energy: 2, water: 2, food: 1 },
          max: { energy: 3, water: 4, food: 2 }
        },
        {
          id: "farm", kind: "farm", name: "FARM",
          x: 365, y: 150, padW: PAD_W, padH: PAD_H, r: 36,
          min: { energy: 1, water: 2, food: 0 },
          max: { energy: 2, water: 4, food: 1 }
        },
        {
          id: "factory", kind: "factory", name: "FACTORY",
          x: 595, y: 150, padW: PAD_W, padH: PAD_H, r: 36,
          min: { energy: 2, water: 1, food: 1 },
          max: { energy: 4, water: 2, food: 2 }
        },
        {
          id: "shelter", kind: "shelter", name: "SHELTER",
          x: 830, y: 170, padW: PAD_W, padH: PAD_H, r: 36,
          min: { energy: 1, water: 1, food: 2 },
          max: { energy: 2, water: 2, food: 4 }
        }
      ],
      blockers: [
        { x: 140, y: 270, w: 96, h: 24, speed: 120, dir: 1 },
        { x: 640, y: 325, w: 96, h: 24, speed: 160, dir: -1 },
        { x: 360, y: 375, w: 96, h: 24, speed: 200, dir: 1 }
      ]
    }
  ];

  var gameState = STATE.MENU;
  var currentLevelIndex = 0;
  var lastTime = 0;
  var elapsed = 0;
  var hoverPos = { x: -1, y: -1 };
  var keys = {};
  var touchVec = { x: 0, y: 0 };

  var depot = { x: 480, y: 205, r: 46, stock: { energy: 0, water: 0, food: 0 } };
  var drone = { x: 480, y: 460, r: 15, speed: 230, vx: 0, vy: 0, tilt: 0, maxCargo: 3, cargo: [], target: null };
  var stations = [];
  var blockers = [];
  var timeLeft = 0;
  var score = 0;
  var particles = [];
  var floatingTexts = [];
  var levelHint = "";
  var hintTimer = 0;
  var popupMessage = "";
  var popupColor = COLORS.depot;
  var popupTimer = 0;
  var endReason = "";
  var activePad = null;
  var showHitboxes = false;
  var safetyTimer = 0;
  var shakeTimer = 0;
  var fadeAlpha = 0.65;
  var urgentStationId = null;
  var urgentTimer = 0;
  var urgentTriggered = { t65: false, t35: false };
  var tutorialStep = 0; // 0=move, 1=load, 2=deliver, 3=minimum, 4=limited, 5=done
  var tutorialTimer = 0;
  var deliveredAny = false;

  function showPopup(text, color, duration) {
    popupMessage = text;
    popupColor = color || COLORS.depot;
    popupTimer = duration || 2.0;
  }

  var buttons = {
    menuPlay: { x: 370, y: 268, w: 220, h: 44, label: "PLAY" },
    menuHow: { x: 370, y: 322, w: 220, h: 44, label: "HOW TO PLAY" },
    menuSound: { x: 370, y: 376, w: 220, h: 44, label: "SOUND: ON" },
    selectL1: { x: 185, y: 185, w: 260, h: 165 },
    selectL2: { x: 515, y: 185, w: 260, h: 165 },
    selectBack: { x: 380, y: 382, w: 200, h: 42, label: "BACK" },
    howBack: { x: 380, y: 392, w: 200, h: 42, label: "BACK" },
    resume: { x: 380, y: 230, w: 200, h: 44, label: "RESUME" },
    restartPause: { x: 380, y: 286, w: 200, h: 44, label: "RESTART" },
    menuPause: { x: 380, y: 342, w: 200, h: 44, label: "MAIN MENU" },
    nextLevel: { x: 380, y: 300, w: 200, h: 46, label: "NEXT LEVEL" },
    retry: { x: 380, y: 300, w: 200, h: 46, label: "RETRY LEVEL" },
    toMenu: { x: 380, y: 358, w: 200, h: 42, label: "MAIN MENU" },
    pauseHud: { x: 862, y: 12, w: 80, h: 32, label: "PAUSE" },
    loadEnergy: { x: 540, y: 478, w: 120, h: 44 },
    loadWater: { x: 672, y: 478, w: 120, h: 44 },
    loadFood: { x: 804, y: 478, w: 120, h: 44 }
  };

  function loadLevel(index) {
    currentLevelIndex = index;
    var def = LEVELS[index];

    depot.x = def.depot.x;
    depot.y = def.depot.y;
    depot.name = def.depot.name;
    depot.padW = def.depot.padW;
    depot.padH = def.depot.padH;
    depot.stock = {
      energy: def.depotStock.energy,
      water: def.depotStock.water,
      food: def.depotStock.food
    };

    stations = [];
    for (var i = 0; i < def.stations.length; i++) {
      var s = def.stations[i];
      stations.push({
        id: s.id,
        kind: s.kind,
        name: s.name,
        x: s.x,
        y: s.y,
        padW: s.padW,
        padH: s.padH,
        r: s.r,
        have: { energy: 0, water: 0, food: 0 },
        min: { energy: s.min.energy, water: s.min.water, food: s.min.food },
        max: { energy: s.max.energy, water: s.max.water, food: s.max.food },
        pulse: 0
      });
    }

    blockers = [];
    for (var b = 0; b < def.blockers.length; b++) {
      var bl = def.blockers[b];
      blockers.push({
        x: bl.x,
        y: bl.y,
        w: bl.w,
        h: bl.h,
        speed: bl.speed || 0,
        dir: bl.dir || 1
      });
    }

    drone.x = depot.x;
    drone.y = depot.y;
    drone.vx = 0;
    drone.vy = 0;
    drone.tilt = 0;
    drone.cargo = [];
    drone.target = null;

    timeLeft = def.timed ? def.timeLimit : 0;
    score = 0;
    particles = [];
    floatingTexts = [];
    endReason = "";
    safetyTimer = 0;
    shakeTimer = 0;
    fadeAlpha = 0.65;
    urgentStationId = null;
    urgentTimer = 0;
    urgentTriggered = { t65: false, t35: false };
    tutorialStep = def.number === 1 ? 0 : 5;
    tutorialTimer = 0;
    deliveredAny = false;
    levelHint = def.subtitle;
    hintTimer = 4.5;
    gameState = STATE.PLAYING;
  }

  function getPadRect(entity) {
    var pw = entity.padW || PAD_W;
    var ph = entity.padH || PAD_H;
    return {
      x: entity.x - pw / 2,
      y: entity.y - ph / 2,
      w: pw,
      h: ph
    };
  }

  function circleIntersectsRect(cx, cy, cr, rect) {
    var closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    var closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    var dx = cx - closestX;
    var dy = cy - closestY;
    return dx * dx + dy * dy <= cr * cr;
  }

  function detectActivePad() {
    if (circleIntersectsRect(drone.x, drone.y, drone.r, getPadRect(depot))) {
      return "depot";
    }
    for (var i = 0; i < stations.length; i++) {
      if (circleIntersectsRect(drone.x, drone.y, drone.r, getPadRect(stations[i]))) {
        return stations[i].id;
      }
    }
    return null;
  }

  function isNearDepot() {
    return circleIntersectsRect(drone.x, drone.y, drone.r + 16, getPadRect(depot));
  }

  function tryLoadCrate(type) {
    if (gameState !== STATE.PLAYING) return;
    if (!isNearDepot()) {
      spawnText(drone.x, drone.y - 24, "FLY TO DEPOT TO LOAD", COLORS.danger);
      return;
    }
    if (drone.cargo.length >= drone.maxCargo) {
      spawnText(drone.x, drone.y - 24, "CARGO FULL (3/3)", COLORS.danger);
      return;
    }
    if (depot.stock[type] <= 0) {
      spawnText(depot.x, depot.y - 56, "OUT OF " + type.toUpperCase(), COLORS.danger);
      return;
    }
    depot.stock[type] -= 1;
    drone.cargo.push(type);
    spawnBurst(depot.x, depot.y, RESOURCE_META[type].color, 8);
    spawnText(drone.x, drone.y - 26, "+1 " + type.toUpperCase(), RESOURCE_META[type].color);
  }

  function returnCargo() {
    if (gameState !== STATE.PLAYING) return;
    if (drone.cargo.length === 0) {
      spawnText(drone.x, drone.y - 24, "NO CARGO TO RETURN", COLORS.muted);
      return;
    }
    if (!isNearDepot()) {
      spawnText(drone.x, drone.y - 24, "FLY TO DEPOT TO RETURN", COLORS.danger);
      return;
    }
    var returned = drone.cargo.length;
    for (var i = 0; i < returned; i++) {
      var type = drone.cargo[i];
      depot.stock[type] += 1;
    }
    drone.cargo = [];
    spawnBurst(depot.x, depot.y, COLORS.depot, 10);
    spawnText(depot.x, depot.y - 54, "RETURNED " + returned + " CRATE(S)", COLORS.depot);
  }

  function getTotalRemainingCrates(type) {
    var count = depot.stock[type];
    for (var i = 0; i < drone.cargo.length; i++) {
      if (drone.cargo[i] === type) count += 1;
    }
    return count;
  }

  function getMissingMinimum(type) {
    var missing = 0;
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      if (st.have[type] < st.min[type]) {
        missing += st.min[type] - st.have[type];
      }
    }
    return missing;
  }

  function checkUncoverableDeficit() {
    var types = ["energy", "water", "food"];
    for (var i = 0; i < types.length; i++) {
      var t = types[i];
      if (getTotalRemainingCrates(t) < getMissingMinimum(t)) {
        return t;
      }
    }
    return null;
  }

  function noCratesLeft() {
    return depot.stock.energy === 0 &&
      depot.stock.water === 0 &&
      depot.stock.food === 0 &&
      drone.cargo.length === 0;
  }

  function finishLevel() {
    if (gameState !== STATE.PLAYING) return;
    var def = LEVELS[currentLevelIndex];
    if (checkWinCondition()) {
      if (def.timed) score += Math.floor(timeLeft);
      var earnedStars = getStarsForScore(score);
      if (currentLevelIndex === 0) progress.level1Won = true;
      if (earnedStars > progress.stars[currentLevelIndex]) progress.stars[currentLevelIndex] = earnedStars;
      if (score > progress.bestScores[currentLevelIndex]) progress.bestScores[currentLevelIndex] = score;
      saveProgress();
      playSound("win");
      endReason = "All station minimums met!";
      gameState = STATE.WIN;
    } else {
      playSound("lose");
      endReason = "Finished early before all minimums were met.";
      gameState = STATE.LOSE;
    }
  }

  function isStationMinMet(st) {
    return st.have.energy >= st.min.energy &&
      st.have.water >= st.min.water &&
      st.have.food >= st.min.food;
  }

  function triggerUrgentStation() {
    var candidates = [];
    for (var i = 0; i < stations.length; i++) {
      if (!isStationFull(stations[i])) candidates.push(stations[i]);
    }
    if (candidates.length === 0) return;
    var pick = candidates[Math.floor(Math.random() * candidates.length)];
    urgentStationId = pick.id;
    urgentTimer = 15;
    playSound("error");
    showPopup("URGENT: " + pick.name + " (+20 pts/crate for 15s!)", COLORS.danger, 3.0);
  }

  function isStationFull(st) {
    return st.have.energy >= st.max.energy &&
      st.have.water >= st.max.water &&
      st.have.food >= st.max.food;
  }

  function findStationById(id) {
    for (var i = 0; i < stations.length; i++) {
      if (stations[i].id === id) return stations[i];
    }
    return null;
  }

  var FULL_BONUSES = {
    hospital: 50,
    factory: 40,
    farm: 30,
    shelter: 40
  };

  function getStarsForScore(pts, levelIdx) {
    var idx = typeof levelIdx === "number" ? levelIdx : currentLevelIndex;
    if (idx === 1) {
      if (pts >= 380) return 3;
      if (pts >= 240) return 2;
      return 1;
    }
    if (pts >= 200) return 3;
    if (pts >= 180) return 2;
    return 1;
  }

  function tryDeliverCrate(type) {
    var st = findStationById(activePad);
    if (!st) return;

    var cargoIdx = drone.cargo.indexOf(type);
    if (cargoIdx === -1) {
      spawnText(st.x, st.y - 52, "NOT CARRYING " + type.toUpperCase(), COLORS.danger);
      return;
    }
    if (st.have[type] >= st.max[type]) {
      spawnText(st.x, st.y - 52, st.name + " " + type.toUpperCase() + " FULL", COLORS.danger);
      return;
    }

    var wasFull = isStationFull(st);

    // Deliver one crate (permanent, cannot be undone): 10 points (20 if urgent!)
    var isUrgent = urgentStationId === st.id && urgentTimer > 0;
    var pts = isUrgent ? 20 : 10;
    drone.cargo.splice(cargoIdx, 1);
    st.have[type] += 1;
    st.pulse = 1;
    deliveredAny = true;
    score += pts;

    if (!wasFull && isStationFull(st)) {
      var bonus = FULL_BONUSES[st.kind] || 30;
      score += bonus;
      if (urgentStationId === st.id) { urgentStationId = null; urgentTimer = 0; }
      spawnBurst(st.x, st.y, COLORS.energy, 18);
      spawnText(st.x, st.y - 52, st.name + " FULL! +" + bonus + " BONUS", COLORS.energy);
    } else {
      spawnBurst(st.x, st.y, isUrgent ? COLORS.danger : RESOURCE_META[type].color, 12);
      spawnText(st.x, st.y - 52, "+1 " + type.toUpperCase() + " (+" + pts + (isUrgent ? " URGENT!" : "") + ")", isUrgent ? COLORS.danger : RESOURCE_META[type].color);
    }
  }

  function handleResourceKey(type) {
    if (activePad && activePad !== "depot") {
      tryDeliverCrate(type);
    } else {
      tryLoadCrate(type);
    }
  }

  function checkDeliveries() {
    // Manual delivery via 1/2/3 at a station
  }

  function checkWinCondition() {
    for (var i = 0; i < stations.length; i++) {
      if (!isStationMinMet(stations[i])) return false;
    }
    return true;
  }

  function spawnBurst(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      if (particles.length >= 60) particles.shift();
      var ang = Math.random() * Math.PI * 2;
      var spd = 30 + Math.random() * 75;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        r: 2 + Math.random() * 2.5,
        color: color
      });
    }
  }

  function spawnText(x, y, text, color) {
    showPopup(text, color, 2.0);
    floatingTexts.push({
      x: x,
      y: y,
      text: text,
      color: color,
      life: 1.0,
      maxLife: 1.0
    });
  }

  function resolveCircleRect(cx, cy, cr, rect) {
    var closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    var closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    var dx = cx - closestX;
    var dy = cy - closestY;
    var distSq = dx * dx + dy * dy;
    if (distSq < cr * cr) {
      var dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        var overlap = cr - dist;
        return { x: cx + (dx / dist) * overlap, y: cy + (dy / dist) * overlap };
      }
      return { x: cx, y: rect.y - cr };
    }
    return { x: cx, y: cy };
  }

  function getCanvasCoords(evt) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left) * (W / rect.width),
      y: (evt.clientY - rect.top) * (H / rect.height)
    };
  }

  function hitRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  canvas.addEventListener("mousemove", function (evt) {
    hoverPos = getCanvasCoords(evt);
  });

  canvas.addEventListener("click", function (evt) {
    var p = getCanvasCoords(evt);

    if (gameState === STATE.MENU) {
      if (hitRect(p.x, p.y, buttons.menuPlay)) { playSound("click"); selectIndex = 0; gameState = STATE.LEVEL_SELECT; }
      else if (hitRect(p.x, p.y, buttons.menuHow)) { playSound("click"); gameState = STATE.HOW_TO_PLAY; }
      else if (hitRect(p.x, p.y, buttons.menuSound)) { soundEnabled = !soundEnabled; saveProgress(); playSound("click"); }
      return;
    }

    if (gameState === STATE.HOW_TO_PLAY) {
      if (hitRect(p.x, p.y, buttons.howBack)) { playSound("click"); gameState = STATE.MENU; }
      return;
    }

    if (gameState === STATE.LEVEL_SELECT) {
      if (hitRect(p.x, p.y, buttons.selectL1)) { playSound("click"); loadLevel(0); }
      else if (hitRect(p.x, p.y, buttons.selectL2)) {
        if (progress.level1Won) { playSound("click"); loadLevel(1); }
        else { playSound("error"); showPopup("Win Level 1 to unlock Level 2!", COLORS.danger, 2.0); }
      } else if (hitRect(p.x, p.y, buttons.selectBack)) { playSound("click"); gameState = STATE.MENU; }
      return;
    }

    if (gameState === STATE.PAUSED) {
      if (hitRect(p.x, p.y, buttons.resume)) gameState = STATE.PLAYING;
      else if (hitRect(p.x, p.y, buttons.restartPause)) {
        soundEnabled = !soundEnabled;
        saveProgress();
        if (soundEnabled) { unlockAudio(); playSound("click"); }
      }
      else if (hitRect(p.x, p.y, buttons.menuPause)) gameState = STATE.MENU;
      return;
    }

    if (gameState === STATE.WIN) {
      if (currentLevelIndex === 0 && hitRect(p.x, p.y, buttons.nextLevel)) {
        loadLevel(1);
      } else if (hitRect(p.x, p.y, buttons.retry)) {
        loadLevel(currentLevelIndex);
      } else if (hitRect(p.x, p.y, buttons.toMenu)) {
        gameState = STATE.MENU;
      }
      return;
    }

    if (gameState === STATE.LOSE) {
      if (hitRect(p.x, p.y, buttons.retry)) loadLevel(currentLevelIndex);
      else if (hitRect(p.x, p.y, buttons.toMenu)) gameState = STATE.MENU;
      return;
    }

    // Playing state clicks
    if (hitRect(p.x, p.y, buttons.pauseHud)) {
      gameState = STATE.PAUSED;
      return;
    }
    if (hitRect(p.x, p.y, buttons.loadEnergy)) {
      tryLoadCrate("energy");
      return;
    }
    if (hitRect(p.x, p.y, buttons.loadWater)) {
      tryLoadCrate("water");
      return;
    }
    if (hitRect(p.x, p.y, buttons.loadFood)) {
      tryLoadCrate("food");
      return;
    }

    // Click-to-move target inside arena (below 60px HUD)
    if (p.y > HUD_HEIGHT) {
      drone.target = { x: p.x, y: p.y };
    }
  });

  function unlockAudio() {
    if (!audioCtx) {
      var AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) audioCtx = new AudioCtor();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      try { audioCtx.resume(); } catch (e) {}
    }
  }

  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("touchstart", unlockAudio, { once: true, passive: true });
  window.addEventListener("keydown", unlockAudio, { once: true });

  window.addEventListener("keydown", function (evt) {
    var k = evt.key.toLowerCase();
    if (k === "arrowup" || k === "arrowdown" || k === "arrowleft" || k === "arrowright" || k === " ") {
      evt.preventDefault();
    }

    if (k === "m") {
      soundEnabled = !soundEnabled;
      saveProgress();
      if (soundEnabled) { unlockAudio(); playSound("click"); }
      showPopup("SOUND: " + (soundEnabled ? "ON" : "MUTED"), soundEnabled ? COLORS.energy : COLORS.muted, 1.5);
      return;
    }

    keys[k] = true;

    if (evt.key === "Escape" || k === "p") {
      if (gameState === STATE.PLAYING) gameState = STATE.PAUSED;
      else if (gameState === STATE.PAUSED) gameState = STATE.PLAYING;
      return;
    }

    if (gameState === STATE.MENU) {
      if (k === "arrowup" || k === "w") menuIndex = (menuIndex + 2) % 3;
      else if (k === "arrowdown" || k === "s") menuIndex = (menuIndex + 1) % 3;
      else if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        playSound("click");
        if (menuIndex === 0) { selectIndex = 0; gameState = STATE.LEVEL_SELECT; }
        else if (menuIndex === 1) gameState = STATE.HOW_TO_PLAY;
        else soundEnabled = !soundEnabled;
      }
      return;
    }

    if (gameState === STATE.HOW_TO_PLAY) {
      if (evt.key === "Escape" || evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        playSound("click");
        gameState = STATE.MENU;
      }
      return;
    }

    if (gameState === STATE.LEVEL_SELECT) {
      if (k === "arrowleft" || k === "a" || k === "arrowup" || k === "w") selectIndex = (selectIndex + 2) % 3;
      else if (k === "arrowright" || k === "d" || k === "arrowdown" || k === "s") selectIndex = (selectIndex + 1) % 3;
      else if (evt.key === "Escape") { playSound("click"); gameState = STATE.MENU; }
      else if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        if (selectIndex === 0) { playSound("click"); loadLevel(0); }
        else if (selectIndex === 1) {
          if (progress.level1Won) { playSound("click"); loadLevel(1); }
          else playSound("error");
        } else { playSound("click"); gameState = STATE.MENU; }
      }
      return;
    }

    if (gameState === STATE.WIN && (evt.key === "Enter" || evt.key === " ")) {
      evt.preventDefault();
      loadLevel(currentLevelIndex === 0 ? 1 : 0);
      return;
    }

    if ((gameState === STATE.WIN || gameState === STATE.LOSE || gameState === STATE.PAUSED) && k === "r") {
      evt.preventDefault();
      loadLevel(currentLevelIndex);
      return;
    }

    if (gameState === STATE.LOSE && (evt.key === "Enter" || evt.key === " ")) {
      evt.preventDefault();
      loadLevel(currentLevelIndex);
      return;
    }

    if (gameState !== STATE.PLAYING) return;

    if (evt.key === "1") handleResourceKey("energy");
    else if (evt.key === "2") handleResourceKey("water");
    else if (evt.key === "3") handleResourceKey("food");
    else if (k === "q") returnCargo();
    else if (k === "f") finishLevel();
    else if (k === "h") showHitboxes = !showHitboxes;
    else if (k === "t" && tutorialStep < 5) {
      tutorialStep = 5;
      showPopup("Tutorial skipped", COLORS.muted, 1.5);
    }
  });

  window.addEventListener("keyup", function (evt) {
    keys[evt.key.toLowerCase()] = false;
  });

  window.addEventListener("blur", function () {
    keys = {};
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && gameState === STATE.PLAYING) {
      keys = {};
      gameState = STATE.PAUSED;
    }
  });

  function update(dt) {
    elapsed += dt;
    if (fadeAlpha > 0) fadeAlpha = Math.max(0, fadeAlpha - dt * 2.4);
    if (gameState !== STATE.PLAYING) return;

    var def = LEVELS[currentLevelIndex];
    if (hintTimer > 0) hintTimer -= dt;
    if (popupTimer > 0) popupTimer -= dt;
    if (safetyTimer > 0) safetyTimer -= dt;
    if (shakeTimer > 0) shakeTimer -= dt;
    if (urgentTimer > 0) {
      urgentTimer -= dt;
      if (urgentTimer <= 0) {
        urgentTimer = 0;
        urgentStationId = null;
      }
    }

    // Level 2 urgent station triggers at 65s and 35s left
    if (def.number === 2) {
      if (!urgentTriggered.t65 && timeLeft <= 65 && timeLeft > 0) {
        urgentTriggered.t65 = true;
        triggerUrgentStation();
      } else if (!urgentTriggered.t35 && timeLeft <= 35 && timeLeft > 0) {
        urgentTriggered.t35 = true;
        triggerUrgentStation();
      }
    }

    // Level 1 step-by-step tutorial progression
    if (def.number === 1 && tutorialStep < 5) {
      if (tutorialStep === 0) {
        if (Math.hypot(drone.x - depot.x, drone.y - depot.y) > 45) tutorialStep = 1;
      } else if (tutorialStep === 1) {
        if (drone.cargo.length > 0) tutorialStep = 2;
      } else if (tutorialStep === 2) {
        if (deliveredAny) {
          tutorialStep = 3;
          tutorialTimer = 4.0;
        }
      } else if (tutorialStep === 3) {
        tutorialTimer -= dt;
        if (tutorialTimer <= 0) {
          tutorialStep = 4;
          tutorialTimer = 4.5;
        }
      } else if (tutorialStep === 4) {
        tutorialTimer -= dt;
        if (tutorialTimer <= 0) tutorialStep = 5;
      }
    }

    // Timer for Level 2: at zero, win only if all minimums are met
    if (def.timed) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        if (checkWinCondition()) {
          var tStars = getStarsForScore(score);
          if (tStars > progress.stars[currentLevelIndex]) progress.stars[currentLevelIndex] = tStars;
          if (score > progress.bestScores[currentLevelIndex]) progress.bestScores[currentLevelIndex] = score;
          saveProgress();
          playSound("win");
          endReason = "Time reached 0 — all station minimums met!";
          gameState = STATE.WIN;
        } else {
          playSound("lose");
          endReason = "Time ran out before all minimums were met.";
          gameState = STATE.LOSE;
        }
        return;
      }
    }

    // Smooth drone movement up to 230 px/s (keyboard or touch joystick overrides click target)
    var mx = 0;
    var my = 0;
    if (keys["arrowleft"] || keys["a"]) mx -= 1;
    if (keys["arrowright"] || keys["d"]) mx += 1;
    if (keys["arrowup"] || keys["w"]) my -= 1;
    if (keys["arrowdown"] || keys["s"]) my += 1;
    if (Math.abs(touchVec.x) > 0.08 || Math.abs(touchVec.y) > 0.08) {
      mx = touchVec.x;
      my = touchVec.y;
    }

    var targetVx = 0;
    var targetVy = 0;
    if (mx !== 0 || my !== 0) {
      drone.target = null;
      var len = Math.sqrt(mx * mx + my * my);
      targetVx = (mx / len) * drone.speed;
      targetVy = (my / len) * drone.speed;
    } else if (drone.target) {
      var tx = drone.target.x - drone.x;
      var ty = drone.target.y - drone.y;
      var dist = Math.sqrt(tx * tx + ty * ty);
      if (dist > 6) {
        var desiredSpeed = Math.min(drone.speed, dist * 4);
        targetVx = (tx / dist) * desiredSpeed;
        targetVy = (ty / dist) * desiredSpeed;
      } else {
        drone.target = null;
      }
    }

    var accel = 10;
    var blend = Math.min(1, accel * dt);
    drone.vx += (targetVx - drone.vx) * blend;
    drone.vy += (targetVy - drone.vy) * blend;

    drone.x += drone.vx * dt;
    drone.y += drone.vy * dt;

    // Small tilt proportional to horizontal velocity
    var targetTilt = (drone.vx / drone.speed) * 0.24;
    drone.tilt += (targetTilt - drone.tilt) * Math.min(1, 12 * dt);

    // Keep inside play area (top 60px reserved for HUD)
    if (drone.x < drone.r + 10) { drone.x = drone.r + 10; drone.vx = 0; }
    if (drone.x > W - drone.r - 10) { drone.x = W - drone.r - 10; drone.vx = 0; }
    if (drone.y < HUD_HEIGHT + drone.r + 6) { drone.y = HUD_HEIGHT + drone.r + 6; drone.vy = 0; }
    if (drone.y > H - drone.r - 10) { drone.y = H - drone.r - 10; drone.vy = 0; }

    // Move horizontal blockers & bounce at edges (never touch any pad)
    for (var bm = 0; bm < blockers.length; bm++) {
      var blk = blockers[bm];
      if (blk.speed > 0) {
        blk.x += blk.dir * blk.speed * dt;
        if (blk.x <= 16) {
          blk.x = 16;
          blk.dir = 1;
        } else if (blk.x + blk.w >= W - 16) {
          blk.x = W - 16 - blk.w;
          blk.dir = -1;
        }
      }
    }

    // Blocker collisions (Level 2)
    for (var b = 0; b < blockers.length; b++) {
      var fixed = resolveCircleRect(drone.x, drone.y, drone.r, blockers[b]);
      if (fixed.x !== drone.x || fixed.y !== drone.y) {
        var nx = fixed.x - drone.x;
        var ny = fixed.y - drone.y;
        var nLen = Math.sqrt(nx * nx + ny * ny) || 1;
        drone.x = fixed.x;
        drone.y = fixed.y;

        if (safetyTimer <= 0) {
          // Push back strongly
          drone.vx = (nx / nLen) * 260;
          drone.vy = (ny / nLen) * 260;
          drone.target = null;

          // Destroy last loaded crate
          var lost = drone.cargo.length > 0 ? drone.cargo.pop() : null;
          safetyTimer = 1.5;
          shakeTimer = 0.28;
          playSound("error");

          if (lost) {
            spawnBurst(drone.x, drone.y, RESOURCE_META[lost].color, 16);
            spawnText(drone.x, drone.y - 28, "HIT! LOST 1 " + lost.toUpperCase() + " CRATE", COLORS.danger);
          } else {
            spawnBurst(drone.x, drone.y, COLORS.danger, 12);
            spawnText(drone.x, drone.y - 28, "BLOCKER HIT! 1.5s SAFETY", COLORS.danger);
          }

          // Immediately run the lose check
          var hitDeficit = checkUncoverableDeficit();
          if (hitDeficit) {
            playSound("lose");
            endReason = "Lost crate — remaining " + hitDeficit.toUpperCase() + " cannot cover missing minimums.";
            gameState = STATE.LOSE;
            return;
          }
        } else {
          if (fixed.x !== drone.x) drone.vx = 0;
          if (fixed.y !== drone.y) drone.vy = 0;
        }
      }
    }

    // Detect which landing pad the drone is currently over
    activePad = detectActivePad();

    // Station pulses
    for (var i = 0; i < stations.length; i++) {
      if (stations[i].pulse > 0) stations[i].pulse = Math.max(0, stations[i].pulse - dt * 2.5);
    }

    checkDeliveries();

    var deficitType = checkUncoverableDeficit();
    if (deficitType) {
      endReason = "Remaining " + deficitType.toUpperCase() + " crates cannot cover missing minimums.";
      gameState = STATE.LOSE;
      return;
    }

    if (noCratesLeft() && checkWinCondition()) {
      if (def.timed) score += Math.floor(timeLeft);
      var autoStars = getStarsForScore(score);
      if (currentLevelIndex === 0) progress.level1Won = true;
      if (autoStars > progress.stars[currentLevelIndex]) progress.stars[currentLevelIndex] = autoStars;
      if (score > progress.bestScores[currentLevelIndex]) progress.bestScores[currentLevelIndex] = score;
      saveProgress();
      playSound("win");
      endReason = "All crates delivered and every minimum need is met!";
      gameState = STATE.WIN;
      return;
    }

    // Particles
    for (var p = particles.length - 1; p >= 0; p--) {
      var pt = particles[p];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(p, 1);
    }

    // Floating texts
    for (var f = floatingTexts.length - 1; f >= 0; f--) {
      var ft = floatingTexts[f];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(f, 1);
    }
  }

  function drawBackground() {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (var x = 0; x <= W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (var y = 0; y <= H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  }

  function drawCrateSprite(x, y, size, type) {
    var meta = RESOURCE_META[type];
    var half = size / 2;
    ctx.save();
    ctx.translate(x, y);

    // Crate body
    ctx.fillStyle = "#0e1a2b";
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = Math.max(1.5, size * 0.1);
    roundRect(-half, -half, size, size, Math.max(2, size * 0.18));
    ctx.fill();
    ctx.stroke();

    // Inner tint
    ctx.fillStyle = meta.color;
    ctx.globalAlpha = 0.22;
    roundRect(-half + 2, -half + 2, size - 4, size - 4, Math.max(1, size * 0.12));
    ctx.fill();
    ctx.globalAlpha = 1;

    // Resource icon
    ctx.fillStyle = meta.color;
    ctx.strokeStyle = meta.color;
    if (type === "energy") {
      // Lightning bolt
      ctx.beginPath();
      ctx.moveTo(size * 0.08, -size * 0.34);
      ctx.lineTo(-size * 0.2, size * 0.04);
      ctx.lineTo(0, size * 0.04);
      ctx.lineTo(-size * 0.08, size * 0.34);
      ctx.lineTo(size * 0.2, -size * 0.04);
      ctx.lineTo(0, -size * 0.04);
      ctx.closePath();
      ctx.fill();
    } else if (type === "water") {
      // Droplet
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.32);
      ctx.quadraticCurveTo(size * 0.26, 0, size * 0.2, size * 0.14);
      ctx.arc(0, size * 0.12, size * 0.2, 0.1, Math.PI - 0.1, false);
      ctx.quadraticCurveTo(-size * 0.26, 0, 0, -size * 0.32);
      ctx.closePath();
      ctx.fill();
    } else {
      // Food leaf
      ctx.beginPath();
      ctx.moveTo(-size * 0.22, size * 0.24);
      ctx.quadraticCurveTo(-size * 0.22, -size * 0.24, size * 0.24, -size * 0.26);
      ctx.quadraticCurveTo(size * 0.22, size * 0.24, -size * 0.22, size * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0e1a2b";
      ctx.lineWidth = Math.max(1, size * 0.06);
      ctx.beginPath();
      ctx.moveTo(-size * 0.16, size * 0.18);
      ctx.lineTo(size * 0.14, -size * 0.14);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStationIcon(kind, color) {
    ctx.save();
    ctx.translate(0, -14);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;

    if (kind === "hospital") {
      // Medical cross
      ctx.fillRect(-3.5, -10, 7, 20);
      ctx.fillRect(-10, -3.5, 20, 7);
    } else if (kind === "farm") {
      // Greenhouse roof & crop rows
      ctx.beginPath();
      ctx.moveTo(-12, 2);
      ctx.lineTo(0, -10);
      ctx.lineTo(12, 2);
      ctx.closePath();
      ctx.stroke();
      ctx.fillRect(-10, 5, 20, 2.5);
      ctx.fillRect(-7, 9, 14, 2.5);
    } else if (kind === "factory") {
      // Sawtooth roof + smokestack
      ctx.beginPath();
      ctx.moveTo(-12, 9);
      ctx.lineTo(-12, -2);
      ctx.lineTo(-4, 3);
      ctx.lineTo(-4, -2);
      ctx.lineTo(4, 3);
      ctx.lineTo(4, -9);
      ctx.lineTo(11, -9);
      ctx.lineTo(11, 9);
      ctx.closePath();
      ctx.fill();
    } else {
      // Shelter dome
      ctx.beginPath();
      ctx.arc(0, 7, 12, Math.PI, 0, false);
      ctx.closePath();
      ctx.stroke();
      ctx.fillRect(-4, 0, 8, 7);
    }
    ctx.restore();
  }

  function drawBlockers() {
    for (var i = 0; i < blockers.length; i++) {
      var bl = blockers[i];
      ctx.save();
      ctx.fillStyle = COLORS.blocker;
      ctx.strokeStyle = COLORS.blockerStroke;
      ctx.lineWidth = 2;
      roundRect(bl.x, bl.y, bl.w, bl.h, 6);
      ctx.fill();
      ctx.stroke();

      // Clipped diagonal hazard stripes
      ctx.beginPath();
      roundRect(bl.x + 2, bl.y + 2, bl.w - 4, bl.h - 4, 4);
      ctx.clip();
      ctx.strokeStyle = "rgba(247, 201, 72, 0.25)";
      ctx.lineWidth = 8;
      for (var s = -bl.h; s < bl.w + bl.h; s += 20) {
        ctx.beginPath();
        ctx.moveTo(bl.x + s, bl.y);
        ctx.lineTo(bl.x + s - bl.h, bl.y + bl.h);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawLandingPad(x, y, w, h, color, name, isHighlighted) {
    ctx.save();
    ctx.translate(x, y);

    if (isHighlighted) {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.16;
      roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 10);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Pad surface
    ctx.fillStyle = isHighlighted ? "rgba(32, 52, 82, 0.94)" : "rgba(18, 30, 48, 0.85)";
    ctx.strokeStyle = isHighlighted ? "#ffffff" : color;
    ctx.lineWidth = isHighlighted ? 3 : 2;
    roundRect(-w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Inner dashed landing guide
    ctx.strokeStyle = isHighlighted ? color : "rgba(234, 242, 253, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    roundRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 5);
    ctx.stroke();
    ctx.setLineDash([]);

    // Nameplate above pad
    ctx.textAlign = "center";
    ctx.fillStyle = isHighlighted ? "#ffffff" : color;
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.fillText(name + (isHighlighted ? " ★" : ""), 0, -h / 2 - 7);
    ctx.restore();
  }

  function drawDepot() {
    var near = gameState === STATE.PLAYING && isNearDepot();
    var overDepot = gameState === STATE.PLAYING && activePad === "depot";

    drawLandingPad(depot.x, depot.y, depot.padW || PAD_W, depot.padH || PAD_H, COLORS.depot, depot.name || "DEPOT", overDepot);

    ctx.save();
    ctx.translate(depot.x, depot.y);

    if (near) {
      ctx.strokeStyle = "rgba(126, 168, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, depot.r + 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Mini crate sprites inside depot pad
    drawCrateSprite(-30, -4, 18, "energy");
    drawCrateSprite(0, -4, 18, "water");
    drawCrateSprite(30, -4, 18, "food");

    ctx.textAlign = "center";
    ctx.font = "bold 12px 'Segoe UI', sans-serif";
    ctx.fillStyle = COLORS.energy;
    ctx.fillText(String(depot.stock.energy), -30, 19);
    ctx.fillStyle = COLORS.water;
    ctx.fillText(String(depot.stock.water), 0, 19);
    ctx.fillStyle = COLORS.food;
    ctx.fillText(String(depot.stock.food), 30, 19);

    ctx.fillStyle = COLORS.muted;
    ctx.font = "9px 'Segoe UI', sans-serif";
    ctx.fillText(near ? "1 / 2 / 3 LOAD  •  Q RETURN" : "FINITE STOCK", 0, 34);
    ctx.restore();
  }

  function drawStations() {
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      var met = isStationMinMet(st);
      var full = isStationFull(st);
      var isUrgent = urgentStationId === st.id && urgentTimer > 0;
      var accent = full ? COLORS.energy : (met ? COLORS.food : COLORS.depot);
      var pw = st.padW || PAD_W;
      var ph = st.padH || PAD_H;

      drawLandingPad(st.x, st.y, pw, ph, full ? COLORS.energy : (met ? COLORS.food : COLORS.danger), st.name, activePad === st.id);

      // Red pulsing border and countdown for urgent station
      if (isUrgent) {
        ctx.save();
        ctx.translate(st.x, st.y);
        var pulseAlpha = 0.55 + 0.45 * Math.sin(elapsed * 10);
        ctx.strokeStyle = "rgba(255, 92, 114, " + pulseAlpha + ")";
        ctx.lineWidth = 4;
        roundRect(-pw / 2 - 6, -ph / 2 - 6, pw + 12, ph + 12, 11);
        ctx.stroke();

        ctx.fillStyle = COLORS.danger;
        ctx.font = "bold 11px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("URGENT " + Math.ceil(urgentTimer) + "s (+20)", 0, ph / 2 + 16);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(st.x, st.y);

      if (st.pulse > 0) {
        ctx.strokeStyle = accent;
        ctx.globalAlpha = st.pulse * 0.7;
        ctx.lineWidth = 3;
        roundRect(-pw / 2 - 4, -ph / 2 - 4, pw + 8, ph + 8, 10);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      drawStationIcon(st.kind, accent);

      // Tick when minimums are met, Gold Star when completely full
      if (full) {
        ctx.fillStyle = COLORS.energy;
        ctx.font = "bold 18px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("★", pw / 2 - 16, -ph / 2 + 20);
      } else if (met) {
        ctx.fillStyle = COLORS.food;
        ctx.font = "bold 18px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("✓", pw / 2 - 16, -ph / 2 + 20);
      }

      ctx.textAlign = "center";
      ctx.font = "bold 10px 'Segoe UI', sans-serif";
      ctx.fillStyle = st.have.energy >= st.min.energy ? COLORS.energy : COLORS.danger;
      ctx.fillText("E " + st.have.energy + "/" + st.min.energy, -36, 18);
      ctx.fillStyle = st.have.water >= st.min.water ? COLORS.water : COLORS.danger;
      ctx.fillText("W " + st.have.water + "/" + st.min.water, 0, 18);
      ctx.fillStyle = st.have.food >= st.min.food ? COLORS.food : COLORS.danger;
      ctx.fillText("F " + st.have.food + "/" + st.min.food, 36, 18);

      ctx.fillStyle = full ? COLORS.energy : (met ? COLORS.food : COLORS.muted);
      ctx.font = "bold 9px 'Segoe UI', sans-serif";
      ctx.fillText(full ? "FULL ★" : (met ? "MINIMUMS MET ✓" : "MAX " + st.max.energy + "/" + st.max.water + "/" + st.max.food), 0, 34);
      ctx.restore();
    }
  }

  function drawDrone() {
    if (drone.target) {
      ctx.strokeStyle = "rgba(126, 168, 255, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(drone.x, drone.y);
      ctx.lineTo(drone.target.x, drone.target.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.translate(drone.x, drone.y);
    if (safetyTimer > 0 && Math.floor(elapsed * 14) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.beginPath();
    ctx.ellipse(4, 15, drone.r + 5, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small tilt when moving
    ctx.rotate(drone.tilt);

    // Thruster glow
    ctx.fillStyle = "rgba(126, 168, 255, 0.25)";
    ctx.beginPath();
    ctx.arc(0, 0, drone.r + 6, 0, Math.PI * 2);
    ctx.fill();

    // Quadcopter arms & speed-reactive spinning rotors with soft glow
    var spdRatio = Math.min(1, Math.hypot(drone.vx, drone.vy) / drone.speed);
    var rotorSpeed = 12 + spdRatio * 18;
    var rotorOffsets = [
      { x: -15, y: -15 },
      { x: 15, y: -15 },
      { x: -15, y: 15 },
      { x: 15, y: 15 }
    ];
    ctx.strokeStyle = COLORS.depot;
    ctx.lineWidth = 3;
    for (var r = 0; r < rotorOffsets.length; r++) {
      var ro = rotorOffsets[r];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ro.x, ro.y);
      ctx.stroke();

      ctx.fillStyle = "rgba(126, 168, 255, " + (0.22 + spdRatio * 0.18) + ")";
      ctx.beginPath();
      ctx.arc(ro.x, ro.y, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(ro.x, ro.y);
      ctx.rotate(elapsed * rotorSpeed + r);
      ctx.strokeStyle = "#e6f2ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5.5, 0);
      ctx.lineTo(5.5, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Drone chassis
    ctx.fillStyle = "#182b47";
    ctx.strokeStyle = COLORS.depot;
    ctx.lineWidth = 2.5;
    roundRect(-12, -10, 24, 20, 6);
    ctx.fill();
    ctx.stroke();

    // Cargo crate sprites carried visibly under the drone
    for (var i = 0; i < drone.cargo.length; i++) {
      var type = drone.cargo[i];
      var ox = (i - (drone.cargo.length - 1) / 2) * 14;
      drawCrateSprite(ox, 20, 12, type);
    }

    ctx.restore();
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var pt = particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (var f = 0; f < floatingTexts.length; f++) {
      var ft = floatingTexts[f];
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = "bold 13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function drawHUD() {
    var def = LEVELS[currentLevelIndex];

    // Top 60px HUD bar: Level, Stock, Cargo, Score, Timer, Pause
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, 0, W, HUD_HEIGHT);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    ctx.lineTo(W, HUD_HEIGHT);
    ctx.stroke();

    // Level
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.muted;
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.fillText("LEVEL", 18, 20);
    ctx.fillStyle = COLORS.depot;
    ctx.font = "bold 18px 'Segoe UI', sans-serif";
    ctx.fillText("L" + def.number, 18, 42);

    // Depot Stock
    ctx.fillStyle = COLORS.muted;
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.fillText("STOCK", 88, 20);
    ctx.font = "bold 14px 'Segoe UI', sans-serif";
    ctx.fillStyle = COLORS.energy;
    ctx.fillText("E:" + depot.stock.energy, 88, 42);
    ctx.fillStyle = COLORS.water;
    ctx.fillText("W:" + depot.stock.water, 134, 42);
    ctx.fillStyle = COLORS.food;
    ctx.fillText("F:" + depot.stock.food, 182, 42);

    // Cargo slots
    ctx.fillStyle = COLORS.muted;
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.fillText("CARGO (" + drone.cargo.length + "/3)", 260, 20);
    for (var i = 0; i < drone.maxCargo; i++) {
      var sx = 260 + i * 32;
      var sy = 26;
      ctx.fillStyle = "#0b121e";
      ctx.strokeStyle = COLORS.border;
      ctx.lineWidth = 1.5;
      roundRect(sx, sy, 26, 26, 5);
      ctx.fill();
      ctx.stroke();
      if (drone.cargo[i]) {
        drawCrateSprite(sx + 13, sy + 13, 18, drone.cargo[i]);
      }
    }

    // Score
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.muted;
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.fillText("SCORE", 495, 20);
    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 20px 'Segoe UI', sans-serif";
    ctx.fillText(String(score), 495, 43);

    // Timer space
    ctx.fillStyle = COLORS.muted;
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.fillText("TIMER", 675, 20);
    ctx.fillStyle = def.timed ? (timeLeft <= 20 ? COLORS.danger : COLORS.energy) : COLORS.food;
    ctx.font = "bold 20px 'Segoe UI', sans-serif";
    ctx.fillText(def.timed ? Math.ceil(timeLeft) + "s" : "UNTIMED", 675, 43);

    // Pause button
    drawButton(buttons.pauseHud, buttons.pauseHud.label, COLORS.depot, 12);

    // One unified popup for messages (or level hint if no active popup)
    var msgText = popupTimer > 0 ? popupMessage : (hintTimer > 0 ? levelHint : "");
    var msgColor = popupTimer > 0 ? popupColor : COLORS.depot;
    if (msgText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, popupTimer > 0 ? popupTimer : hintTimer);
      ctx.fillStyle = "rgba(12, 22, 38, 0.94)";
      ctx.strokeStyle = msgColor;
      ctx.lineWidth = 1.8;
      roundRect(210, HUD_HEIGHT + 8, 540, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(msgText, W / 2, HUD_HEIGHT + 27);
      ctx.restore();
    }

    // Bottom key hint bar
    ctx.fillStyle = "rgba(10, 18, 30, 0.78)";
    ctx.fillRect(0, H - 24, W, 24);
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.fillText("WASD / Arrows: Move  •  1/2/3: Load (Depot) / Deliver (Station)  •  Q: Return Cargo  •  F: Finish  •  P: Pause  •  H: Hitboxes", W / 2, H - 8);
  }

  function drawLoadButton(rect, type) {
    var meta = RESOURCE_META[type];
    var enabled = isNearDepot() && depot.stock[type] > 0 && drone.cargo.length < drone.maxCargo;
    var hover = hitRect(hoverPos.x, hoverPos.y, rect);

    ctx.fillStyle = enabled ? (hover ? "#243b5e" : "#162842") : "rgba(18, 28, 42, 0.7)";
    ctx.strokeStyle = enabled ? meta.color : COLORS.border;
    ctx.lineWidth = 1.8;
    roundRect(rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = enabled ? meta.color : COLORS.muted;
    ctx.font = "bold 12px 'Segoe UI', sans-serif";
    ctx.fillText("[" + meta.key + "] " + meta.label, rect.x + rect.w / 2, rect.y + 18);
    ctx.fillStyle = COLORS.text;
    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.fillText("Stock: " + depot.stock[type], rect.x + rect.w / 2, rect.y + 34);
  }

  function drawButton(rect, label, accent, fontSize) {
    var hover = hitRect(hoverPos.x, hoverPos.y, rect);
    ctx.fillStyle = hover ? accent : "#182c47";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    roundRect(rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hover ? "#08101c" : COLORS.text;
    ctx.font = "bold " + (fontSize || 16) + "px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }

  function drawMenu() {
    drawBackground();
    ctx.fillStyle = "rgba(8, 14, 24, 0.78)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(15, 25, 42, 0.92)";
    ctx.strokeStyle = "rgba(126, 168, 255, 0.45)";
    ctx.lineWidth = 2;
    roundRect(180, 96, 600, 356, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.depot;
    ctx.font = "bold 13px 'Segoe UI', sans-serif";
    ctx.fillText("HTML5 CANVAS • DRONE DISPATCH", W / 2, 144);

    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 46px 'Segoe UI', sans-serif";
    ctx.fillText("RESOURCE ALLOCATION", W / 2, 200);

    ctx.fillStyle = COLORS.muted;
    ctx.font = "13px 'Segoe UI', sans-serif";
    ctx.fillText("Use Mouse or Arrows + Enter", W / 2, 232);

    buttons.menuSound.label = "SOUND: " + (soundEnabled ? "ON" : "OFF");
    drawButton(buttons.menuPlay, buttons.menuPlay.label, menuIndex === 0 ? "#ffffff" : COLORS.food, 16);
    drawButton(buttons.menuHow, buttons.menuHow.label, menuIndex === 1 ? "#ffffff" : COLORS.depot, 16);
    drawButton(buttons.menuSound, buttons.menuSound.label, menuIndex === 2 ? "#ffffff" : COLORS.energy, 16);
  }

  function drawHowToPlay() {
    drawBackground();
    ctx.fillStyle = "rgba(8, 14, 24, 0.82)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(15, 25, 42, 0.95)";
    ctx.strokeStyle = COLORS.depot;
    ctx.lineWidth = 2;
    roundRect(170, 92, 620, 368, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 30px 'Segoe UI', sans-serif";
    ctx.fillText("HOW TO PLAY", W / 2, 142);

    ctx.textAlign = "left";
    ctx.font = "15px 'Segoe UI', sans-serif";
    ctx.fillStyle = COLORS.text;
    var lines = [
      "• Move Drone: WASD / Arrow keys (or click to fly)",
      "• Load at Depot: Press 1 (Energy), 2 (Water), 3 (Food) — max 3 crates",
      "• Return Cargo: Press Q while at the Depot",
      "• Deliver at Station: Press 1 / 2 / 3 (permanent, cannot be undone)",
      "• Finish Level: Press F once every station's minimum (✓) is met",
      "• Other Keys: P = Pause  •  R = Restart  •  H = Hitboxes  •  T = Skip Guide"
    ];
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], 210, 196 + i * 31);
    }

    drawButton(buttons.howBack, buttons.howBack.label, COLORS.depot, 15);
  }

  function drawLevelCard(rect, idx, title, desc, locked, selected) {
    var hover = hitRect(hoverPos.x, hoverPos.y, rect);
    ctx.fillStyle = locked ? "rgba(18, 26, 38, 0.88)" : ((hover || selected) ? "#1f3758" : "#15253b");
    ctx.strokeStyle = locked ? "rgba(149, 170, 197, 0.35)" : ((hover || selected) ? "#ffffff" : COLORS.depot);
    ctx.lineWidth = (hover || selected) ? 3 : 2;
    roundRect(rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = locked ? COLORS.muted : COLORS.text;
    ctx.font = "bold 22px 'Segoe UI', sans-serif";
    ctx.fillText(title, rect.x + rect.w / 2, rect.y + 42);

    ctx.font = "12px 'Segoe UI', sans-serif";
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(desc, rect.x + rect.w / 2, rect.y + 68);

    if (locked) {
      ctx.fillStyle = COLORS.danger;
      ctx.font = "bold 16px 'Segoe UI', sans-serif";
      ctx.fillText("LOCKED — WIN LEVEL 1", rect.x + rect.w / 2, rect.y + 114);
    } else {
      var stCount = progress.stars[idx] || 0;
      ctx.font = "bold 26px 'Segoe UI', sans-serif";
      for (var s = 0; s < 3; s++) {
        ctx.fillStyle = s < stCount ? COLORS.energy : "rgba(149, 170, 197, 0.28)";
        ctx.fillText("★", rect.x + rect.w / 2 + (s - 1) * 34, rect.y + 108);
      }
      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 13px 'Segoe UI', sans-serif";
      ctx.fillText("BEST SCORE: " + (progress.bestScores[idx] || 0), rect.x + rect.w / 2, rect.y + 140);
    }
  }

  function drawLevelSelect() {
    drawBackground();
    ctx.fillStyle = "rgba(8, 14, 24, 0.8)";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 36px 'Segoe UI', sans-serif";
    ctx.fillText("SELECT LEVEL", W / 2, 134);

    drawLevelCard(buttons.selectL1, 0, "LEVEL 1", "Untimed Training • Open Arena", false, selectIndex === 0);
    drawLevelCard(buttons.selectL2, 1, "LEVEL 2", "90 Seconds • Blockers", !progress.level1Won, selectIndex === 1);
    drawButton(buttons.selectBack, buttons.selectBack.label, selectIndex === 2 ? "#ffffff" : COLORS.depot, 15);
  }

  function drawPauseOverlay() {
    ctx.fillStyle = "rgba(8, 12, 20, 0.72)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(16, 26, 42, 0.94)";
    ctx.strokeStyle = COLORS.depot;
    ctx.lineWidth = 2;
    roundRect(300, 146, 360, 268, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 32px 'Segoe UI', sans-serif";
    ctx.fillText("PAUSED", W / 2, 200);

    drawButton(buttons.resume, buttons.resume.label, COLORS.food, 15);
    drawButton(buttons.restartPause, "SOUND: " + (soundEnabled ? "ON" : "OFF"), COLORS.energy, 15);
    drawButton(buttons.menuPause, buttons.menuPause.label, COLORS.depot, 15);
  }

  function drawEndOverlay(isWin) {
    ctx.fillStyle = "rgba(8, 12, 20, 0.76)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(16, 26, 42, 0.95)";
    ctx.strokeStyle = isWin ? COLORS.food : COLORS.danger;
    ctx.lineWidth = 2;
    roundRect(240, 134, 480, 290, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = isWin ? COLORS.food : COLORS.danger;
    ctx.font = "bold 36px 'Segoe UI', sans-serif";
    ctx.fillText(isWin ? "LEVEL COMPLETE!" : "LEVEL FAILED", W / 2, 186);

    if (isWin) {
      var stars = getStarsForScore(score);
      ctx.font = "bold 34px 'Segoe UI', sans-serif";
      for (var s = 0; s < 3; s++) {
        ctx.fillStyle = s < stars ? COLORS.energy : "rgba(149, 170, 197, 0.32)";
        ctx.fillText("★", W / 2 + (s - 1) * 44, 224);
      }
      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 17px 'Segoe UI', sans-serif";
      ctx.fillText("SCORE: " + score + "  (" + stars + "/3 STARS)", W / 2, 250);
    } else {
      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 18px 'Segoe UI', sans-serif";
      ctx.fillText("SCORE: " + score, W / 2, 232);
    }

    ctx.fillStyle = COLORS.muted;
    ctx.font = "13px 'Segoe UI', sans-serif";
    ctx.fillText(
      endReason || (isWin ? "All stations reached their minimum survival need." : "Not all stations reached their minimum."),
      W / 2,
      274
    );
    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.fillText(
      currentLevelIndex === 1
        ? "Stars: Win = 1  •  240 pts = 2  •  380 pts = 3   |   Press R to restart"
        : "Stars: Win = 1  •  180 pts = 2  •  200 pts = 3   |   Press R to restart",
      W / 2,
      294
    );

    if (isWin && currentLevelIndex === 0) {
      drawButton(buttons.nextLevel, buttons.nextLevel.label, COLORS.food, 15);
    } else {
      drawButton(buttons.retry, buttons.retry.label, isWin ? COLORS.energy : COLORS.danger, 15);
    }
    drawButton(buttons.toMenu, buttons.toMenu.label, COLORS.depot, 14);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawHitboxes() {
    if (!showHitboxes) return;
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);

    // Depot pad hitbox
    var dr = getPadRect(depot);
    ctx.strokeStyle = activePad === "depot" ? "#00ffaa" : "#7ea8ff";
    ctx.strokeRect(dr.x, dr.y, dr.w, dr.h);

    // Station pad hitboxes
    for (var i = 0; i < stations.length; i++) {
      var sr = getPadRect(stations[i]);
      ctx.strokeStyle = activePad === stations[i].id ? "#00ffaa" : "#f7c948";
      ctx.strokeRect(sr.x, sr.y, sr.w, sr.h);
    }

    // Blocker hitboxes
    ctx.strokeStyle = "#ff5c72";
    for (var b = 0; b < blockers.length; b++) {
      var bl = blockers[b];
      ctx.strokeRect(bl.x, bl.y, bl.w, bl.h);
    }

    // Drone circular hitbox
    ctx.strokeStyle = "#00ffaa";
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(drone.x, drone.y, drone.r, 0, Math.PI * 2);
    ctx.stroke();

    // Label
    ctx.fillStyle = "#00ffaa";
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("HITBOXES ON (H)  •  PAD: " + (activePad ? activePad.toUpperCase() : "NONE"), 20, H - 14);
    ctx.restore();
  }

  function drawTutorialGuide() {
    if (LEVELS[currentLevelIndex].number !== 1 || tutorialStep >= 5) return;

    var steps = [
      { tx: drone.x, ty: drone.y - 44, msg: "STEP 1/5: Move with WASD / Arrows  (T to skip)" },
      { tx: depot.x, ty: depot.y - 54, msg: "STEP 2/5: At Depot, press 1/2/3 to load crates  (T to skip)" },
      { tx: stations[0].x, ty: stations[0].y + 52, msg: "STEP 3/5: Fly to a station & press 1/2/3 to deliver  (T to skip)" },
      { tx: stations[0].x, ty: stations[0].y + 38, msg: "STEP 4/5: Meet every station's minimum (green ✓)  (T to skip)" },
      { tx: depot.x, ty: depot.y - 54, msg: "STEP 5/5: Stock is limited — can't fill all! Press F when mins met" }
    ];

    var cur = steps[tutorialStep];
    var bob = Math.sin(elapsed * 6) * 5;

    ctx.save();
    // Pulsing guide arrow pointing at the target
    ctx.fillStyle = COLORS.energy;
    ctx.beginPath();
    ctx.moveTo(cur.tx, cur.ty + bob);
    ctx.lineTo(cur.tx - 9, cur.ty - 14 + bob);
    ctx.lineTo(cur.tx + 9, cur.ty - 14 + bob);
    ctx.closePath();
    ctx.fill();

    // Short step message pill above bottom key hint
    ctx.fillStyle = "rgba(12, 22, 38, 0.94)";
    ctx.strokeStyle = COLORS.energy;
    ctx.lineWidth = 1.8;
    roundRect(205, H - 62, 550, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 12px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(cur.msg, W / 2, H - 43);
    ctx.restore();
  }

  function render() {
    if (gameState === STATE.MENU) {
      drawMenu();
      return;
    }
    if (gameState === STATE.HOW_TO_PLAY) {
      drawHowToPlay();
      return;
    }
    if (gameState === STATE.LEVEL_SELECT) {
      drawLevelSelect();
      return;
    }

    ctx.save();
    if (shakeTimer > 0) {
      var mag = 6 * (shakeTimer / 0.28);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    drawBackground();
    drawBlockers();
    drawDepot();
    drawStations();
    drawDrone();
    drawHitboxes();
    drawTutorialGuide();
    drawParticles();
    ctx.restore();
    drawHUD();

    if (gameState === STATE.PAUSED) drawPauseOverlay();
    else if (gameState === STATE.WIN) drawEndOverlay(true);
    else if (gameState === STATE.LOSE) drawEndOverlay(false);

    if (fadeAlpha > 0) {
      ctx.fillStyle = "rgba(8, 12, 20, " + fadeAlpha + ")";
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    var dt = Math.min(0.05, (timestamp - lastTime) / 1000);
    lastTime = timestamp;

    update(dt);
    render();
    // Touch controls binding (joystick + crate/action buttons)
  (function bindTouchControls() {
    var base = document.getElementById("joystickBase");
    var knob = document.getElementById("joystickKnob");
    var activeTouchId = null;

    function updateStick(clientX, clientY) {
      if (!base || !knob) return;
      var r = base.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var dx = clientX - cx;
      var dy = clientY - cy;
      var maxDist = r.width / 2 - 22;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
      }
      knob.style.transform = "translate(" + dx + "px, " + dy + "px)";
      touchVec.x = dx / maxDist;
      touchVec.y = dy / maxDist;
    }

    function resetStick() {
      activeTouchId = null;
      touchVec.x = 0;
      touchVec.y = 0;
      if (knob) knob.style.transform = "translate(0px, 0px)";
    }

    if (base) {
      base.addEventListener("touchstart", function (e) {
        e.preventDefault();
        if (e.changedTouches.length > 0) {
          activeTouchId = e.changedTouches[0].identifier;
          updateStick(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        }
      }, { passive: false });
      base.addEventListener("touchmove", function (e) {
        e.preventDefault();
        for (var i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === activeTouchId) {
            updateStick(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
            break;
          }
        }
      }, { passive: false });
      base.addEventListener("touchend", resetStick);
      base.addEventListener("touchcancel", resetStick);
    }

    function bindBtn(id, handler) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("touchstart", function (e) {
        e.preventDefault();
        handler();
      }, { passive: false });
      el.addEventListener("click", handler);
    }

    bindBtn("btnEnergy", function () { handleResourceKey("energy"); });
    bindBtn("btnWater", function () { handleResourceKey("water"); });
    bindBtn("btnFood", function () { handleResourceKey("food"); });
    bindBtn("btnReturn", function () { returnCargo(); });
    bindBtn("btnFinish", function () { finishLevel(); });
    bindBtn("btnPause", function () {
      if (gameState === STATE.PLAYING) gameState = STATE.PAUSED;
      else if (gameState === STATE.PAUSED) gameState = STATE.PLAYING;
    });
  })();

  window.requestAnimationFrame(loop);
  }

  // Touch controls binding (joystick + crate/action buttons)
  (function bindTouchControls() {
    var base = document.getElementById("joystickBase");
    var knob = document.getElementById("joystickKnob");
    var activeTouchId = null;

    function updateStick(clientX, clientY) {
      if (!base || !knob) return;
      var r = base.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var dx = clientX - cx;
      var dy = clientY - cy;
      var maxDist = r.width / 2 - 22;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
      }
      knob.style.transform = "translate(" + dx + "px, " + dy + "px)";
      touchVec.x = dx / maxDist;
      touchVec.y = dy / maxDist;
    }

    function resetStick() {
      activeTouchId = null;
      touchVec.x = 0;
      touchVec.y = 0;
      if (knob) knob.style.transform = "translate(0px, 0px)";
    }

    if (base) {
      base.addEventListener("touchstart", function (e) {
        e.preventDefault();
        if (e.changedTouches.length > 0) {
          activeTouchId = e.changedTouches[0].identifier;
          updateStick(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        }
      }, { passive: false });
      base.addEventListener("touchmove", function (e) {
        e.preventDefault();
        for (var i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === activeTouchId) {
            updateStick(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
            break;
          }
        }
      }, { passive: false });
      base.addEventListener("touchend", resetStick);
      base.addEventListener("touchcancel", resetStick);
    }

    function bindBtn(id, handler) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("touchstart", function (e) {
        e.preventDefault();
        handler();
      }, { passive: false });
      el.addEventListener("click", handler);
    }

    bindBtn("btnEnergy", function () { handleResourceKey("energy"); });
    bindBtn("btnWater", function () { handleResourceKey("water"); });
    bindBtn("btnFood", function () { handleResourceKey("food"); });
    bindBtn("btnReturn", function () { returnCargo(); });
    bindBtn("btnFinish", function () { finishLevel(); });
    bindBtn("btnPause", function () {
      if (gameState === STATE.PLAYING) gameState = STATE.PAUSED;
      else if (gameState === STATE.PAUSED) gameState = STATE.PLAYING;
    });
  })();

  window.requestAnimationFrame(loop);
})();
