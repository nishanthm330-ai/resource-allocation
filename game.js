(function () {
  "use strict";

  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");

  var W = 960;
  var H = 540;

  var COLORS = {
    bg: "#0d1522",
    grid: "rgba(96, 134, 180, 0.08)",
    panel: "rgba(14, 24, 39, 0.9)",
    border: "rgba(130, 170, 218, 0.3)",
    text: "#e9f1fc",
    muted: "#95aac5",
    energy: "#f7c948",
    ore: "#ff8c5a",
    water: "#4fd1e8",
    core: "#8ef5a8",
    danger: "#ff5c72",
    hq: "#7ea8ff"
  };

  var STATE = {
    TITLE: "title",
    PLAYING: "playing",
    GAMEOVER: "gameover"
  };

  var gameState = STATE.TITLE;
  var lastTime = 0;
  var elapsed = 0;
  var hoverPos = { x: -1, y: -1 };

  var buttons = {
    play: { x: 390, y: 342, w: 180, h: 48, label: "PLAY" },
    restart: { x: 380, y: 368, w: 200, h: 48, label: "PLAY AGAIN" },
    buyDrone: { x: 742, y: 472, w: 196, h: 46 }
  };

  var hq = { x: 480, y: 282, r: 42 };

  var nodes = [];
  var drones = [];
  var particles = [];
  var floatingTexts = [];
  var resources = {};
  var demand = {};
  var totalDrones = 6;
  var peakDrones = 6;
  var score = 0;
  var stability = 100;
  var wave = 1;
  var waveTimer = 0;
  var waveDuration = 22;
  var eventBanner = "";
  var eventTimer = 0;
  var activeCrisis = null;

  function createInitialNodes() {
    return [
      {
        id: "energy",
        name: "SOLAR ARRAY",
        short: "ENERGY",
        key: "1",
        x: 200,
        y: 175,
        r: 44,
        color: COLORS.energy,
        assigned: 2,
        rate: 2.2,
        pulse: 0
      },
      {
        id: "ore",
        name: "ORE MINE",
        short: "ORE",
        key: "2",
        x: 760,
        y: 175,
        r: 44,
        color: COLORS.ore,
        assigned: 2,
        rate: 1.9,
        pulse: 0
      },
      {
        id: "water",
        name: "WATER PUMP",
        short: "WATER",
        key: "3",
        x: 200,
        y: 390,
        r: 44,
        color: COLORS.water,
        assigned: 1,
        rate: 2.1,
        pulse: 0
      },
      {
        id: "core",
        name: "CORE LAB",
        short: "CORES",
        key: "4",
        x: 760,
        y: 390,
        r: 44,
        color: COLORS.core,
        assigned: 1,
        rate: 1.0,
        pulse: 0
      }
    ];
  }

  function initTitleBackdrop() {
    nodes = createInitialNodes();
    drones = [];
    for (var i = 0; i < 8; i++) {
      var n = nodes[i % nodes.length];
      drones.push({
        nodeIndex: i % nodes.length,
        t: (i * 0.27) % 1,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 0.26 + (i % 3) * 0.06,
        carrying: i % 2 === 1,
        color: n.color
      });
    }
  }

  function resetGame() {
    nodes = createInitialNodes();
    resources = {
      energy: 40,
      ore: 30,
      water: 40
    };
    demand = {
      energy: 1.4,
      ore: 1.0,
      water: 1.2
    };
    totalDrones = 6;
    peakDrones = 6;
    score = 0;
    stability = 100;
    wave = 1;
    waveTimer = waveDuration;
    eventBanner = "Allocate drones to stay above demand!";
    eventTimer = 4.0;
    activeCrisis = null;
    particles = [];
    floatingTexts = [];
    rebuildDrones();
  }

  function getAssignedCount() {
    var sum = 0;
    for (var i = 0; i < nodes.length; i++) {
      sum += nodes[i].assigned;
    }
    return sum;
  }

  function getIdleDrones() {
    return totalDrones - getAssignedCount();
  }

  function getDroneCost() {
    return {
      ore: 18 + (totalDrones - 6) * 8,
      energy: 15 + (totalDrones - 6) * 6
    };
  }

  function rebuildDrones() {
    drones = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      for (var d = 0; d < n.assigned; d++) {
        drones.push({
          nodeIndex: i,
          t: Math.random(),
          dir: Math.random() < 0.5 ? 1 : -1,
          speed: 0.42 + Math.random() * 0.14,
          carrying: false,
          color: n.color
        });
      }
    }
  }

  function syncDroneCountForNode(nodeIndex) {
    var target = nodes[nodeIndex].assigned;
    var existing = [];
    for (var i = 0; i < drones.length; i++) {
      if (drones[i].nodeIndex === nodeIndex) existing.push(i);
    }
    while (existing.length < target) {
      drones.push({
        nodeIndex: nodeIndex,
        t: 0,
        dir: 1,
        speed: 0.42 + Math.random() * 0.14,
        carrying: false,
        color: nodes[nodeIndex].color
      });
      existing.push(drones.length - 1);
    }
    while (existing.length > target) {
      var idx = existing.pop();
      drones.splice(idx, 1);
    }
  }

  function assignDrone(nodeIndex, delta) {
    if (gameState !== STATE.PLAYING) return;
    var node = nodes[nodeIndex];
    if (!node) return;

    if (delta > 0) {
      if (getIdleDrones() > 0) {
        node.assigned += 1;
        node.pulse = 1;
        syncDroneCountForNode(nodeIndex);
        spawnText(node.x, node.y - 54, "+1 DRONE", node.color);
      } else {
        spawnText(hq.x, hq.y - 52, "NO IDLE DRONES", COLORS.danger);
      }
    } else if (delta < 0) {
      if (node.assigned > 0) {
        node.assigned -= 1;
        node.pulse = 0.7;
        syncDroneCountForNode(nodeIndex);
        spawnText(node.x, node.y - 54, "-1 DRONE", COLORS.muted);
      }
    }
  }

  function buyDrone() {
    if (gameState !== STATE.PLAYING) return;
    var cost = getDroneCost();
    if (resources.ore >= cost.ore && resources.energy >= cost.energy) {
      resources.ore -= cost.ore;
      resources.energy -= cost.energy;
      totalDrones += 1;
      if (totalDrones > peakDrones) peakDrones = totalDrones;
      spawnBurst(hq.x, hq.y, COLORS.hq, 16);
      spawnText(hq.x, hq.y - 56, "+1 WORKER DRONE!", COLORS.core);
    } else {
      spawnText(hq.x, hq.y - 56, "NEED ORE & ENERGY", COLORS.danger);
    }
  }

  function spawnBurst(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 25 + Math.random() * 85;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2 + Math.random() * 2.5,
        color: color
      });
    }
  }

  function spawnText(x, y, text, color) {
    floatingTexts.push({
      x: x,
      y: y,
      text: text,
      color: color,
      life: 1.0,
      maxLife: 1.0
    });
  }

  function triggerWaveEvent() {
    wave += 1;
    waveTimer = Math.max(14, waveDuration - wave * 0.8);

    // Base demand scales slowly each wave
    demand.energy += 0.45;
    demand.ore += 0.38;
    demand.water += 0.42;

    var events = [
      { id: "energy", text: "SOLAR STORM: Energy demand spiked!", bonus: 1.4 },
      { id: "ore", text: "HULL DAMAGE: Ore demand spiked!", bonus: 1.3 },
      { id: "water", text: "HEAT WAVE: Water demand spiked!", bonus: 1.4 }
    ];
    var pick = events[Math.floor(Math.random() * events.length)];
    activeCrisis = {
      id: pick.id,
      timer: 10,
      bonus: pick.bonus
    };
    eventBanner = "WAVE " + wave + " — " + pick.text;
    eventTimer = 5.5;
    spawnText(hq.x, hq.y - 68, "WAVE " + wave, COLORS.energy);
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

  function getNodeButtonRects(node) {
    return {
      minus: { x: node.x - 42, y: node.y + 52, w: 26, h: 24 },
      plus: { x: node.x + 16, y: node.y + 52, w: 26, h: 24 }
    };
  }

  canvas.addEventListener("mousemove", function (evt) {
    hoverPos = getCanvasCoords(evt);
  });

  canvas.addEventListener("contextmenu", function (evt) {
    evt.preventDefault();
    if (gameState !== STATE.PLAYING) return;
    var p = getCanvasCoords(evt);
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var dx = p.x - n.x;
      var dy = p.y - n.y;
      if (dx * dx + dy * dy <= (n.r + 12) * (n.r + 12)) {
        assignDrone(i, -1);
        return;
      }
    }
  });

  canvas.addEventListener("click", function (evt) {
    var p = getCanvasCoords(evt);

    if (gameState === STATE.TITLE) {
      if (hitRect(p.x, p.y, buttons.play)) {
        resetGame();
        gameState = STATE.PLAYING;
      }
      return;
    }

    if (gameState === STATE.GAMEOVER) {
      if (hitRect(p.x, p.y, buttons.restart)) {
        resetGame();
        gameState = STATE.PLAYING;
      }
      return;
    }

    if (hitRect(p.x, p.y, buttons.buyDrone)) {
      buyDrone();
      return;
    }

    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var rects = getNodeButtonRects(n);
      if (hitRect(p.x, p.y, rects.minus)) {
        assignDrone(i, -1);
        return;
      }
      if (hitRect(p.x, p.y, rects.plus)) {
        assignDrone(i, 1);
        return;
      }
      var dx = p.x - n.x;
      var dy = p.y - n.y;
      if (dx * dx + dy * dy <= (n.r + 8) * (n.r + 8)) {
        assignDrone(i, 1);
        return;
      }
    }
  });

  window.addEventListener("keydown", function (evt) {
    if (gameState === STATE.TITLE && (evt.key === "Enter" || evt.key === " ")) {
      evt.preventDefault();
      resetGame();
      gameState = STATE.PLAYING;
      return;
    }
    if (gameState === STATE.GAMEOVER && (evt.key === "Enter" || evt.key === " " || evt.key === "r" || evt.key === "R")) {
      evt.preventDefault();
      resetGame();
      gameState = STATE.PLAYING;
      return;
    }
    if (gameState !== STATE.PLAYING) return;

    if (evt.key === "1") assignDrone(0, evt.shiftKey ? -1 : 1);
    else if (evt.key === "2") assignDrone(1, evt.shiftKey ? -1 : 1);
    else if (evt.key === "3") assignDrone(2, evt.shiftKey ? -1 : 1);
    else if (evt.key === "4") assignDrone(3, evt.shiftKey ? -1 : 1);
    else if (evt.key === "b" || evt.key === "B") buyDrone();
  });

  function update(dt) {
    elapsed += dt;

    // Update drones for both Title backdrop and Gameplay
    for (var i = 0; i < drones.length; i++) {
      var dr = drones[i];
      dr.t += dr.dir * dr.speed * dt;
      if (dr.t >= 1) {
        dr.t = 1;
        dr.dir = -1;
        dr.carrying = true;
        if (gameState === STATE.PLAYING) {
          var node = nodes[dr.nodeIndex];
          node.pulse = Math.max(node.pulse, 0.45);
          spawnBurst(node.x, node.y, node.color, 4);
        }
      } else if (dr.t <= 0) {
        dr.t = 0;
        dr.dir = 1;
        dr.carrying = false;
        if (gameState === STATE.PLAYING) {
          var srcNode = nodes[dr.nodeIndex];
          spawnBurst(hq.x, hq.y, srcNode.color, 5);
        }
      }
    }

    if (gameState !== STATE.PLAYING) return;

    // Wave timer
    waveTimer -= dt;
    if (waveTimer <= 0) {
      triggerWaveEvent();
    }
    if (eventTimer > 0) {
      eventTimer -= dt;
    }
    if (activeCrisis) {
      activeCrisis.timer -= dt;
      if (activeCrisis.timer <= 0) {
        activeCrisis = null;
      }
    }

    // Production from assigned drones
    for (var nIdx = 0; nIdx < nodes.length; nIdx++) {
      var nd = nodes[nIdx];
      if (nd.pulse > 0) nd.pulse = Math.max(0, nd.pulse - dt * 2.2);

      if (nd.id === "core") {
        if (nd.assigned > 0) {
          var consumeE = nd.assigned * 0.9 * dt;
          var consumeO = nd.assigned * 0.7 * dt;
          var consumeW = nd.assigned * 0.7 * dt;
          if (resources.energy >= consumeE && resources.ore >= consumeO && resources.water >= consumeW) {
            resources.energy -= consumeE;
            resources.ore -= consumeO;
            resources.water -= consumeW;
            score += nd.assigned * 12 * dt;
          }
        }
      } else {
        resources[nd.id] += nd.assigned * nd.rate * dt;
      }
    }

    // Demand drain
    var deficit = false;
    var keys = ["energy", "ore", "water"];
    for (var k = 0; k < keys.length; k++) {
      var id = keys[k];
      var extra = activeCrisis && activeCrisis.id === id ? activeCrisis.bonus : 0;
      resources[id] -= (demand[id] + extra) * dt;
      if (resources[id] <= 0) {
        resources[id] = 0;
        deficit = true;
      }
      if (resources[id] > 999) resources[id] = 999;
    }

    // Passive score for staying stable
    if (!deficit) {
      score += (2 + wave * 0.5) * dt;
      stability = Math.min(100, stability + 2.5 * dt);
    } else {
      stability = Math.max(0, stability - 11.5 * dt);
      if (stability <= 0) {
        gameState = STATE.GAMEOVER;
      }
    }

    // Particles
    for (var p = particles.length - 1; p >= 0; p--) {
      var pt = particles[p];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.95;
      pt.vy *= 0.95;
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

    // Subtle radar grid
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

    // Soft radial glow around HQ
    var g = ctx.createRadialGradient(hq.x, hq.y, 12, hq.x, hq.y, 260);
    g.addColorStop(0, "rgba(126, 168, 255, 0.14)");
    g.addColorStop(1, "rgba(126, 168, 255, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawLinks() {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      ctx.save();
      ctx.strokeStyle = n.assigned > 0 ? hexToRgba(n.color, 0.45) : "rgba(130, 160, 196, 0.2)";
      ctx.lineWidth = n.assigned > 0 ? 2.5 : 1.5;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -elapsed * (n.assigned > 0 ? 32 : 8);
      ctx.beginPath();
      ctx.moveTo(hq.x, hq.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawDrones() {
    for (var i = 0; i < drones.length; i++) {
      var dr = drones[i];
      var n = nodes[dr.nodeIndex];
      var x = hq.x + (n.x - hq.x) * dr.t;
      var y = hq.y + (n.y - hq.y) * dr.t;

      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = dr.carrying ? dr.color : "#dbe8fb";
      ctx.shadowColor = dr.carrying ? dr.color : COLORS.hq;
      ctx.shadowBlur = dr.carrying ? 10 : 4;
      ctx.beginPath();
      ctx.arc(0, 0, dr.carrying ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHQ() {
    ctx.save();
    ctx.translate(hq.x, hq.y);

    // Outer rotating ring
    ctx.strokeStyle = "rgba(126, 168, 255, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, hq.r + 10, elapsed * 0.4, elapsed * 0.4 + Math.PI * 1.4);
    ctx.stroke();

    // Base hexagon
    ctx.fillStyle = "#16243a";
    ctx.strokeStyle = COLORS.hq;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var ang = (Math.PI / 3) * i - Math.PI / 6;
      var px = Math.cos(ang) * hq.r;
      var py = Math.sin(ang) * hq.r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 14px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HQ DEPOT", 0, -4);

    ctx.fillStyle = COLORS.hq;
    ctx.font = "bold 12px 'Segoe UI', sans-serif";
    var idle = gameState === STATE.PLAYING ? getIdleDrones() : 0;
    ctx.fillText(gameState === STATE.PLAYING ? "IDLE: " + idle : "ONLINE", 0, 15);
    ctx.restore();
  }

  function drawNodes(showControls) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var isCrisis = activeCrisis && activeCrisis.id === n.id;

      ctx.save();
      ctx.translate(n.x, n.y);

      if (isCrisis) {
        var warnAlpha = 0.25 + 0.25 * Math.sin(elapsed * 10);
        ctx.fillStyle = "rgba(255, 92, 114, " + warnAlpha + ")";
        ctx.beginPath();
        ctx.arc(0, 0, n.r + 16, 0, Math.PI * 2);
        ctx.fill();
      }

      if (n.pulse > 0) {
        ctx.strokeStyle = hexToRgba(n.color, n.pulse * 0.7);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, n.r + 6 + (1 - n.pulse) * 14, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = "#142033";
      ctx.strokeStyle = isCrisis ? COLORS.danger : n.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, n.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = n.color;
      ctx.font = "bold 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("[" + n.key + "] " + n.name, 0, -14);

      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 24px 'Segoe UI', sans-serif";
      ctx.fillText(showControls ? String(n.assigned) : "•", 0, 10);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px 'Segoe UI', sans-serif";
      ctx.fillText(showControls ? "DRONES" : n.short, 0, 26);
      ctx.restore();

      if (showControls) {
        var rects = getNodeButtonRects(n);
        drawSmallButton(rects.minus, "-", false);
        drawSmallButton(rects.plus, "+", true, n.color);
      }
    }
  }

  function drawSmallButton(rect, label, active, color) {
    var hover = hitRect(hoverPos.x, hoverPos.y, rect);
    ctx.fillStyle = hover ? "rgba(62, 92, 134, 0.95)" : "rgba(20, 32, 51, 0.92)";
    ctx.strokeStyle = active ? (color || COLORS.hq) : COLORS.border;
    ctx.lineWidth = 1.5;
    roundRect(rect.x, rect.y, rect.w, rect.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 16px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }

  function drawHUD() {
    // Top bar
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, 0, W, 62);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.lineTo(W, 62);
    ctx.stroke();

    drawStat(26, 24, "ENERGY", Math.floor(resources.energy), COLORS.energy, demand.energy + (activeCrisis && activeCrisis.id === "energy" ? activeCrisis.bonus : 0));
    drawStat(170, 24, "ORE", Math.floor(resources.ore), COLORS.ore, demand.ore + (activeCrisis && activeCrisis.id === "ore" ? activeCrisis.bonus : 0));
    drawStat(310, 24, "WATER", Math.floor(resources.water), COLORS.water, demand.water + (activeCrisis && activeCrisis.id === "water" ? activeCrisis.bonus : 0));

    // Stability bar
    ctx.fillStyle = COLORS.muted;
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("STABILITY", 470, 22);
    ctx.fillStyle = "#0b121e";
    roundRect(470, 30, 155, 16, 6);
    ctx.fill();

    var stabColor = stability > 55 ? COLORS.core : stability > 28 ? COLORS.energy : COLORS.danger;
    ctx.fillStyle = stabColor;
    var fillW = Math.max(0, (stability / 100) * 155);
    if (fillW > 0) {
      roundRect(470, 30, fillW, 16, 6);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(Math.ceil(stability) + "%", 547.5, 42);

    // Wave
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.muted;
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.fillText("WAVE " + wave, 665, 22);
    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 18px 'Segoe UI', sans-serif";
    ctx.fillText(Math.ceil(waveTimer) + "s", 665, 44);

    // Score
    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.muted;
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.fillText("SCORE", W - 26, 22);
    ctx.fillStyle = COLORS.core;
    ctx.font = "bold 22px 'Segoe UI', sans-serif";
    ctx.fillText(String(Math.floor(score)), W - 26, 46);

    // Event banner
    if (eventTimer > 0 && eventBanner) {
      var bannerAlpha = Math.min(1, eventTimer);
      ctx.save();
      ctx.globalAlpha = bannerAlpha;
      ctx.fillStyle = activeCrisis ? "rgba(92, 24, 38, 0.9)" : "rgba(22, 38, 62, 0.9)";
      ctx.strokeStyle = activeCrisis ? COLORS.danger : COLORS.hq;
      roundRect(240, 74, 480, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 13px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(eventBanner, W / 2, 94);
      ctx.restore();
    }

    // Bottom bar instructions
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, 462, W, 78);
    ctx.strokeStyle = COLORS.border;
    ctx.beginPath();
    ctx.moveTo(0, 462);
    ctx.lineTo(W, 462);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 13px 'Segoe UI', sans-serif";
    ctx.fillText("DRONES: " + getAssignedCount() + " / " + totalDrones + "  (IDLE: " + getIdleDrones() + ")", 24, 490);

    ctx.fillStyle = COLORS.muted;
    ctx.font = "12px 'Segoe UI', sans-serif";
    ctx.fillText("Left-click node / [+] to assign  •  Right-click / [-] to recall  •  Keys 1-4 (Shift to recall)  •  [B] Buy drone", 24, 514);

    // Buy drone button
    var cost = getDroneCost();
    var canAfford = resources.ore >= cost.ore && resources.energy >= cost.energy;
    var hover = hitRect(hoverPos.x, hoverPos.y, buttons.buyDrone);
    ctx.fillStyle = canAfford ? (hover ? "#295280" : "#1d3d61") : "rgba(26, 36, 52, 0.8)";
    ctx.strokeStyle = canAfford ? COLORS.core : COLORS.border;
    ctx.lineWidth = 2;
    roundRect(buttons.buyDrone.x, buttons.buyDrone.y, buttons.buyDrone.w, buttons.buyDrone.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = canAfford ? COLORS.text : COLORS.muted;
    ctx.font = "bold 13px 'Segoe UI', sans-serif";
    ctx.fillText("BUY DRONE (+1)", buttons.buyDrone.x + buttons.buyDrone.w / 2, buttons.buyDrone.y + 20);
    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.fillText(cost.ore + " Ore  •  " + cost.energy + " Energy", buttons.buyDrone.x + buttons.buyDrone.w / 2, buttons.buyDrone.y + 37);
  }

  function drawStat(x, y, label, val, color, drain) {
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.fillText(label, x, y);

    ctx.fillStyle = val <= 10 ? COLORS.danger : COLORS.text;
    ctx.font = "bold 20px 'Segoe UI', sans-serif";
    ctx.fillText(String(val), x, y + 22);

    ctx.fillStyle = COLORS.muted;
    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.fillText("-" + drain.toFixed(1) + "/s", x + 52, y + 20);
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

  function drawButton(rect, label, accent) {
    var hover = hitRect(hoverPos.x, hoverPos.y, rect);
    ctx.fillStyle = hover ? accent : "#1c3352";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    roundRect(rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hover ? "#08101c" : COLORS.text;
    ctx.font = "bold 18px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }

  function drawTitleScreen() {
    drawBackground();
    drawLinks();
    drawDrones();
    drawHQ();
    drawNodes(false);

    // Dark translucent overlay card
    ctx.fillStyle = "rgba(8, 14, 24, 0.72)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(15, 25, 42, 0.88)";
    ctx.strokeStyle = "rgba(126, 168, 255, 0.45)";
    ctx.lineWidth = 2;
    roundRect(170, 128, 620, 290, 16);
    ctx.fill();
    ctx.stroke();

    // Main title on the 960x540 canvas
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.hq;
    ctx.font = "bold 14px 'Segoe UI', sans-serif";
    ctx.fillText("OUTPOST DISPATCH & STRATEGY", W / 2, 178);

    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 46px 'Segoe UI', sans-serif";
    ctx.shadowColor = "rgba(126, 168, 255, 0.45)";
    ctx.shadowBlur = 18;
    ctx.fillText("RESOURCE ALLOCATION", W / 2, 242);
    ctx.shadowBlur = 0;

    ctx.fillStyle = COLORS.muted;
    ctx.font = "16px 'Segoe UI', sans-serif";
    ctx.fillText("Assign drones to Solar, Ore, Water, and Core Lab.", W / 2, 286);
    ctx.fillText("Keep Stability above 0% and survive escalating crisis waves.", W / 2, 312);

    drawButton(buttons.play, buttons.play.label, COLORS.core);
  }

  function drawGameOverScreen() {
    ctx.fillStyle = "rgba(8, 12, 20, 0.78)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(16, 26, 42, 0.94)";
    ctx.strokeStyle = COLORS.danger;
    ctx.lineWidth = 2;
    roundRect(230, 128, 500, 312, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.danger;
    ctx.font = "bold 36px 'Segoe UI', sans-serif";
    ctx.fillText("OUTPOST OFFLINE", W / 2, 192);

    ctx.fillStyle = COLORS.text;
    ctx.font = "bold 20px 'Segoe UI', sans-serif";
    ctx.fillText("FINAL SCORE: " + Math.floor(score), W / 2, 246);

    ctx.fillStyle = COLORS.muted;
    ctx.font = "16px 'Segoe UI', sans-serif";
    ctx.fillText("Wave Reached: " + wave + "   •   Peak Drones: " + peakDrones, W / 2, 286);
    ctx.fillText("Press Enter, Space, or click below to try again.", W / 2, 326);

    drawButton(buttons.restart, buttons.restart.label, COLORS.energy);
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

  function hexToRgba(hex, alpha) {
    var clean = hex.replace("#", "");
    var num = parseInt(clean, 16);
    var r = (num >> 16) & 255;
    var g = (num >> 8) & 255;
    var b = num & 255;
    return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
  }

  function render() {
    if (gameState === STATE.TITLE) {
      drawTitleScreen();
      return;
    }

    drawBackground();
    drawLinks();
    drawDrones();
    drawHQ();
    drawNodes(true);
    drawParticles();
    drawHUD();

    if (gameState === STATE.GAMEOVER) {
      drawGameOverScreen();
    }
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    var dt = Math.min(0.05, (timestamp - lastTime) / 1000);
    lastTime = timestamp;

    update(dt);
    render();
    window.requestAnimationFrame(loop);
  }

  initTitleBackdrop();
  window.requestAnimationFrame(loop);
})();
