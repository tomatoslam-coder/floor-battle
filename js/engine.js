/**
 * 地板大作戰 — 60fps Fall Guys-Style Stage Physics, 3-Phase Loop & Podium Engine
 * All coordinates, walking, giant proportional scaling (1.0x -> 2.4x),
 * mass-weighted collision knockback, camera shake, cracks, collapse, and podium
 * run 100% locally on the Host browser!
 */
(function (global) {
  'use strict';

  const Config = global.FloorBattle.Config;
  const Avatar = global.FloorBattle.Avatar;
  const AudioSFX = global.FloorBattle.Audio;

  const AI_NAMES = [
    '肥仔聰', '奶茶精', 'OT之王', '摸魚專員', '茶記阿姐',
    '菠蘿油俠', '放工冠軍', '豬隊友', '神隊友', '鍵盤戰士',
    '茄汁撈飯', '黑仔王', '冷氣機長', '芝士控', '早退大師',
    '阿明', 'Mandy', '大胃王', '滑鼠手', '老闆睇唔到',
    '蛋撻超人', '檸檬茶怪', '加班戰神', '幸運星', '午睡專員'
  ];

  const SCREAM_TEXTS = ['AAAAAH!', 'AAAAAH!!', '救命呀!', '信錯人啦!', '跌落街啦!', '唔好呀!'];

  function createEngine(canvas, callbacks) {
    const ctx = canvas.getContext('2d');
    const cb = callbacks || {};

    let rafId = null;
    let lastTs = 0;
    let width = 960;
    let height = 560;
    let dpr = 1;

    // Arena layout geometry (computed on resize)
    let layout = null;

    // Entities & game state
    const players = new Map(); // id -> entity
    let deck = [];
    let qIndex = 0;
    let readSec = 5;
    let runSec = 5;
    let manualNext = true;

    // Phases: 'idle' | 'reading' | 'running' | 'warning' | 'collapse' | 'podium'
    let phase = 'idle';
    let phaseElapsed = 0;
    let phaseDuration = 5;
    let lastWholeSec = -1;
    let currentQuestion = null;

    // Tile animation states
    const tileState = {
      A: { dropY: 0, tilt: 0, crack: 0, falling: false, shake: 0 },
      B: { dropY: 0, tilt: 0, crack: 0, falling: false, shake: 0 },
      C: { dropY: 0, tilt: 0, crack: 0, falling: false, shake: 0 },
      D: { dropY: 0, tilt: 0, crack: 0, falling: false, shake: 0 },
      CENTER: { dropY: 0, tilt: 0, crack: 0, falling: false, shake: 0 }
    };

    // Visual effects
    let shakeMag = 0;
    let particles = [];
    let floatTexts = [];
    let impactRings = [];
    let barrierHeight = 1; // 1 = raised (locked), 0 = lowered (open)
    let aiCounter = 0;
    let lastRoundSummary = null;

    // =========================================================================
    // Layout & Resize
    // =========================================================================
    function computeLayout() {
      const rightPad = width > 980 ? 238 : width > 680 ? 196 : 16;
      const leftPad = 18;
      const topPad = 18;
      const bottomPad = 36;
      const availW = Math.max(320, width - leftPad - rightPad);
      const availH = Math.max(260, height - topPad - bottomPad);

      const stageW = Math.min(availW, availH * 1.62);
      const stageH = Math.min(availH, stageW / 1.48);
      const originX = leftPad + (availW - stageW) * 0.5;
      const originY = topPad + (availH - stageH) * 0.48;

      const gap = Math.max(14, Math.min(26, stageW * 0.028));
      const tileW = (stageW - gap) / 2;
      const tileH = (stageH - gap) / 2;
      const depth = Math.max(18, Math.min(30, stageH * 0.055));

      const tiles = {
        A: { x: originX, y: originY, w: tileW, h: tileH },
        B: { x: originX + tileW + gap, y: originY, w: tileW, h: tileH },
        C: { x: originX, y: originY + tileH + gap, w: tileW, h: tileH },
        D: { x: originX + tileW + gap, y: originY + tileH + gap, w: tileW, h: tileH }
      };

      const cx = originX + stageW / 2;
      const cy = originY + stageH / 2;
      const centerW = Math.max(120, Math.min(220, stageW * 0.25));
      const centerH = Math.max(82, Math.min(148, stageH * 0.28));

      const baseRadius = Math.max(13, Math.min(20, stageW * 0.022));

      layout = {
        originX,
        originY,
        stageW,
        stageH,
        gap,
        depth,
        tiles,
        cx,
        cy,
        centerRect: {
          x: cx - centerW / 2,
          y: cy - centerH / 2,
          w: centerW,
          h: centerH
        },
        baseRadius
      };
    }

    function resize() {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(280, Math.floor(rect.height));
      dpr = Math.min(2, global.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      computeLayout();
    }

    // =========================================================================
    // Player & AI Management
    // =========================================================================
    function computeTargetScale(score) {
      // Smoothly scales 1.0x -> 2.4x as score grows!
      // Calibrated so ~500 pts reaches the maximum 2.4x giant titan size.
      const cap = Math.max(420, Math.min(680, deck.length * 75));
      const progress = Math.min(1, Math.max(0, score / cap));
      return 1.0 + progress * 1.4;
    }

    function randomPointInCenter() {
      if (!layout) return { x: 400, y: 260 };
      const cr = layout.centerRect;
      const pad = 16;
      return {
        x: cr.x + pad + Math.random() * Math.max(10, cr.w - pad * 2),
        y: cr.y + pad + Math.random() * Math.max(10, cr.h - pad * 2)
      };
    }

    function randomPointInTile(zone) {
      if (!layout || !layout.tiles[zone]) return randomPointInCenter();
      const t = layout.tiles[zone];
      const padX = Math.max(28, t.w * 0.14);
      const padY = Math.max(28, t.h * 0.16);
      // Avoid overlapping the central safe corner slightly for nicer distribution
      let px = t.x + padX + Math.random() * Math.max(10, t.w - padX * 2);
      let py = t.y + padY + Math.random() * Math.max(10, t.h - padY * 2);
      const cr = layout.centerRect;
      if (px > cr.x - 12 && px < cr.x + cr.w + 12 && py > cr.y - 12 && py < cr.y + cr.h + 12) {
        px = zone === 'A' || zone === 'C' ? t.x + t.w * 0.32 : t.x + t.w * 0.68;
        py = zone === 'A' || zone === 'B' ? t.y + t.h * 0.34 : t.y + t.h * 0.66;
      }
      return { x: px, y: py };
    }

    function upsertPlayer(id, info) {
      const existing = players.get(id);
      if (existing) {
        if (info.name) existing.name = String(info.name).slice(0, 12);
        if (info.avatar) existing.avatar = info.avatar;
        if (typeof info.target === 'string') {
          setPlayerTarget(id, info.target);
        }
        return existing;
      }

      const pt = randomPointInCenter();
      const entity = {
        id,
        name: String(info.name || '玩家').slice(0, 12),
        avatar: info.avatar || Avatar.randomCode(),
        isAI: Boolean(info.isAI),
        isLocalDemo: Boolean(info.isLocalDemo),
        aiSkill: info.isAI ? 0.34 + Math.random() * 0.5 : 0,
        aiStyle: info.isAI ? ['smart', 'follower', 'panic', 'gambler'][Math.floor(Math.random() * 4)] : 'human',
        aiDecisionTimer: 0,
        aiSwitchesLeft: 0,
        score: 0,
        scale: 1.0,
        targetScale: 1.0,
        isLeader: false,
        targetZone: '',
        goalX: pt.x,
        goalY: pt.y,
        x: pt.x,
        y: pt.y,
        vx: 0,
        vy: 0,
        jumpZ: 0,
        vz: 0,
        fallY: 0,
        fallVy: 0,
        tilt: 0,
        spinRate: 0,
        walkPhase: Math.random() * Math.PI * 2,
        state: 'idle',
        dizzyTimer: 0,
        screamBubble: '',
        lastCorrect: null
      };
      players.set(id, entity);
      notifyRoster();
      return entity;
    }

    function removePlayer(id) {
      if (players.delete(id)) {
        updateLeaders();
        notifyRoster();
      }
    }

    function addAIPlayers(count) {
      const existingNames = new Set(Array.from(players.values()).map((p) => p.name));
      for (let i = 0; i < count; i++) {
        aiCounter++;
        let baseName = AI_NAMES[(aiCounter - 1) % AI_NAMES.length];
        let finalName = baseName;
        if (existingNames.has(finalName)) {
          finalName = baseName + (Math.floor(aiCounter / AI_NAMES.length) + 1);
        }
        existingNames.add(finalName);
        upsertPlayer('ai_' + aiCounter + '_' + Math.random().toString(36).slice(2, 5), {
          name: finalName,
          avatar: Avatar.randomCode(),
          isAI: true
        });
      }
      AudioSFX.playJoin();
      notifyRoster();
    }

    function clearAIPlayers() {
      for (const [id, p] of players.entries()) {
        if (p.isAI) players.delete(id);
      }
      updateLeaders();
      notifyRoster();
    }

    function setPlayerTarget(id, zone) {
      const p = players.get(id);
      if (!p) return;
      if (phase !== 'running') return; // Locked during reading / collapse!
      const z = String(zone || '').toUpperCase();
      if (!Config.ZONES.includes(z)) return;
      if (p.targetZone !== z) {
        p.targetZone = z;
        const pt = randomPointInTile(z);
        p.goalX = pt.x;
        p.goalY = pt.y;
        p.vz = Math.max(p.vz, 130); // Excited little hop when changing tile!
        AudioSFX.playStep();
      }
    }

    function getPlayersArray() {
      return Array.from(players.values());
    }

    function getLeaderboard() {
      const arr = getPlayersArray().sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.name.localeCompare(b.name, 'zh-Hant');
      });
      return arr;
    }

    function updateLeaders() {
      let maxScore = 0;
      for (const p of players.values()) {
        if (p.score > maxScore) maxScore = p.score;
      }
      const leaders = [];
      for (const p of players.values()) {
        p.targetScale = computeTargetScale(p.score);
        p.isLeader = maxScore > 0 && p.score === maxScore;
        if (p.isLeader) leaders.push(p.id);
      }
      return leaders;
    }

    function notifyRoster() {
      if (cb.onRosterChange) cb.onRosterChange(getPlayersArray());
    }

    function emitState(extra) {
      const scores = {};
      const leaders = [];
      for (const p of players.values()) {
        scores[p.id] = {
          score: p.score,
          scale: Number(p.targetScale.toFixed(2)),
          lastCorrect: p.lastCorrect
        };
        if (p.isLeader) leaders.push(p.id);
      }
      if (cb.onStateChange) {
        cb.onStateChange(
          Object.assign(
            {
              phase,
              qIndex,
              qTotal: deck.length,
              timer: Math.ceil(Math.max(0, phaseDuration - phaseElapsed)),
              question: currentQuestion
                ? { q: currentQuestion.q, A: currentQuestion.A, B: currentQuestion.B, C: currentQuestion.C, D: currentQuestion.D }
                : null,
              correctAnswer: phase === 'warning' || phase === 'collapse' ? currentQuestion?.answer || '' : '',
              scores,
              leaders,
              counts: getZoneCounts(),
              leaderboard: getLeaderboard(),
              roundSummary: lastRoundSummary
            },
            extra || {}
          )
        );
      }
    }

    function getZoneCounts() {
      const counts = { A: 0, B: 0, C: 0, D: 0 };
      for (const p of players.values()) {
        const z = getEntityCurrentZone(p);
        if (counts[z] !== undefined) counts[z]++;
      }
      return counts;
    }

    function getEntityCurrentZone(p) {
      if (!layout) return p.targetZone || 'CENTER';
      const cr = layout.centerRect;
      // If still mostly inside central safe zone without reaching a tile
      if (
        !p.targetZone &&
        p.x >= cr.x &&
        p.x <= cr.x + cr.w &&
        p.y >= cr.y &&
        p.y <= cr.y + cr.h
      ) {
        return 'CENTER';
      }
      for (const z of Config.ZONES) {
        const t = layout.tiles[z];
        if (p.x >= t.x && p.x <= t.x + t.w && p.y >= t.y && p.y <= t.y + t.h) {
          return z;
        }
      }
      return p.targetZone || 'CENTER';
    }

    // =========================================================================
    // Game Flow Control
    // =========================================================================
    function resetTiles() {
      for (const key of Object.keys(tileState)) {
        tileState[key] = { dropY: 0, tilt: 0, crack: 0, falling: false, shake: 0 };
      }
    }

    function startGame(questionDeck, options) {
      deck = questionDeck.slice();
      qIndex = 0;
      readSec = (options && options.readSec) || 5;
      runSec = (options && options.runSec) || 5;
      manualNext = options && typeof options.manualNext === 'boolean' ? options.manualNext : true;
      particles = [];
      floatTexts = [];
      impactRings = [];
      lastRoundSummary = null;

      for (const p of players.values()) {
        p.score = 0;
        p.scale = 1.0;
        p.targetScale = 1.0;
        p.isLeader = false;
        p.lastCorrect = null;
      }

      resize();
      startRound(0);
    }

    function startRound(index) {
      if (index >= deck.length) {
        enterPodium();
        return;
      }

      qIndex = index;
      currentQuestion = deck[qIndex];
      phase = 'reading';
      phaseElapsed = 0;
      phaseDuration = readSec;
      lastWholeSec = Math.ceil(phaseDuration);
      barrierHeight = 1;
      lastRoundSummary = null;
      resetTiles();

      // Gather all players back to the Central Safe Zone!
      for (const p of players.values()) {
        const pt = randomPointInCenter();
        p.x = pt.x;
        p.y = pt.y;
        p.goalX = pt.x;
        p.goalY = pt.y;
        p.vx = 0;
        p.vy = 0;
        p.jumpZ = 0;
        p.vz = 0;
        p.fallY = 0;
        p.fallVy = 0;
        p.tilt = 0;
        p.spinRate = 0;
        p.targetZone = '';
        p.state = 'idle';
        p.dizzyTimer = 0;
        p.screamBubble = '';
        p.lastCorrect = null;
      }

      AudioSFX.playReadStart();
      emitState();
    }

    function beginSprintPhase() {
      phase = 'running';
      phaseElapsed = 0;
      phaseDuration = runSec;
      lastWholeSec = Math.ceil(phaseDuration);

      // Schedule AI decisions
      for (const p of players.values()) {
        if (p.isAI) {
          p.aiDecisionTimer = 0.25 + Math.random() * Math.min(1.6, runSec * 0.42);
          p.aiSwitchesLeft = p.aiStyle === 'panic' ? 2 : p.aiStyle === 'follower' ? 1 : Math.random() < 0.35 ? 1 : 0;
        }
      }

      AudioSFX.playGateOpen();
      emitState();
    }

    function beginWarningPhase() {
      phase = 'warning';
      phaseElapsed = 0;
      phaseDuration = 0.95;
      lastWholeSec = 0;

      // Determine who is standing on wrong tile vs right tile for panicked face preview!
      const correct = currentQuestion.answer;
      for (const p of players.values()) {
        const z = getEntityCurrentZone(p);
        if (z !== correct) {
          p.state = 'panic';
        }
      }

      shakeMag = 7;
      AudioSFX.playCrackWarning();
      emitState();
    }

    function beginCollapsePhase() {
      phase = 'collapse';
      phaseElapsed = 0;
      phaseDuration = 3.2;

      const correct = currentQuestion.answer;
      const winners = [];
      const losers = [];

      for (const p of players.values()) {
        const z = getEntityCurrentZone(p);
        if (z === correct) {
          winners.push(p);
        } else {
          losers.push(p);
        }
      }

      // Base score + Underdog bonus if fewer than 50% answered correctly!
      const total = Math.max(1, winners.length + losers.length);
      const correctRatio = winners.length / total;
      const basePts = 100;
      const underdogBonus = winners.length > 0 && correctRatio < 0.5 ? Math.round((0.5 - correctRatio) * 120) : 0;
      const totalGain = basePts + underdogBonus;

      // Mark wrong tiles & center bridge as collapsing
      for (const key of ['A', 'B', 'C', 'D', 'CENTER']) {
        if (key !== correct) {
          tileState[key].falling = true;
          tileState[key].crack = 1;
        }
      }

      // Process losers -> wave arms, scream AAAAH!, tumble downward!
      for (const p of losers) {
        p.state = 'falling';
        p.lastCorrect = false;
        p.fallVy = -80 - Math.random() * 90; // tiny upward cartoon hover before plummeting!
        p.spinRate = (Math.random() < 0.5 ? -1 : 1) * (3.2 + Math.random() * 3.5);
        p.screamBubble =
          Math.random() < 0.62
            ? 'AAAAAH!'
            : SCREAM_TEXTS[Math.floor(Math.random() * SCREAM_TEXTS.length)];
      }

      // Process winners -> jump joyfully, gain score, grow bigger!
      for (const p of winners) {
        p.score += totalGain;
        p.state = 'cheer';
        p.lastCorrect = true;
        p.vz = 260 + Math.random() * 110;
        spawnConfetti(p.x, p.y - 30, 10);
        floatTexts.push({
          x: p.x,
          y: p.y - layout.baseRadius * p.scale * 2.2,
          text: underdogBonus > 0 ? '+' + totalGain + ' 🔥' : '+' + totalGain,
          color: underdogBonus > 0 ? '#FF4D8D' : '#16A34A',
          life: 1.8,
          maxLife: 1.8
        });
      }

      updateLeaders();
      shakeMag = 11;
      AudioSFX.playCollapseAndScream(losers.length);
      if (winners.length > 0) {
        setTimeout(() => {
          if (phase === 'collapse') AudioSFX.playCheer(underdogBonus > 0);
        }, 380);
      }

      lastRoundSummary = {
        correctAnswer: correct,
        correctOptionText: currentQuestion[correct],
        winnerCount: winners.length,
        loserCount: losers.length,
        totalGain,
        underdogBonus,
        explain: currentQuestion.explain || ''
      };

      emitState();
    }

    function nextRound() {
      if (phase === 'podium') return;
      startRound(qIndex + 1);
    }

    function enterPodium() {
      phase = 'podium';
      phaseElapsed = 0;
      phaseDuration = 9999;
      currentQuestion = null;
      resetTiles();
      updateLeaders();

      // Arrange top players onto the 3D Grand Podium!
      const lb = getLeaderboard();
      const topScore = lb.length ? lb[0].score : 0;
      const rank1 = lb.filter((p) => p.score === topScore);
      const rest = lb.filter((p) => p.score < topScore);
      const rank2Score = rest.length ? rest[0].score : -1;
      const rank2 = rest.filter((p) => p.score === rank2Score);
      const rest2 = rest.filter((p) => p.score < rank2Score);
      const rank3Score = rest2.length ? rest2[0].score : -1;
      const rank3 = rest2.filter((p) => p.score === rank3Score);

      const podiumBaseY = height * 0.72;
      const cx = width * 0.5;
      const pedW = Math.min(260, width * 0.25);

      function placeGroup(group, centerX, topY, spanW) {
        group.forEach((p, i) => {
          const offset = group.length === 1 ? 0 : ((i / (group.length - 1)) - 0.5) * spanW;
          p.x = centerX + offset;
          p.y = topY;
          p.goalX = p.x;
          p.goalY = p.y;
          p.vx = 0;
          p.vy = 0;
          p.fallY = 0;
          p.tilt = 0;
          p.state = 'cheer';
          p.jumpZ = 0;
          p.vz = 150 + Math.random() * 140;
          // Make sure tied #1 champions look glorious & big on the podium!
          if (p.isLeader) {
            p.targetScale = Math.max(1.85, p.targetScale);
          }
        });
      }

      placeGroup(rank1, cx, podiumBaseY - 125, Math.min(pedW * 0.72, rank1.length * 44));
      placeGroup(rank2, cx - pedW * 1.05, podiumBaseY - 72, pedW * 0.5);
      placeGroup(rank3, cx + pedW * 1.05, podiumBaseY - 42, pedW * 0.5);

      // Others cheer from the crowd floor below
      const podiumIds = new Set([...rank1, ...rank2, ...rank3].map((p) => p.id));
      let crowdIdx = 0;
      for (const p of lb) {
        if (podiumIds.has(p.id)) continue;
        p.x = width * 0.1 + ((crowdIdx * 97) % (width * 0.8));
        p.y = height * 0.86 + (crowdIdx % 2) * 16;
        p.goalX = p.x;
        p.goalY = p.y;
        p.fallY = 0;
        p.tilt = 0;
        p.state = 'cheer';
        crowdIdx++;
      }

      spawnConfetti(width * 0.5, height * 0.2, 85);
      AudioSFX.playVictoryFanfare();
      emitState({ podiumRank1: rank1 });
    }

    function stop() {
      phase = 'idle';
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function startLoop() {
      if (rafId) return;
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    // =========================================================================
    // AI Decisions
    // =========================================================================
    function updateAI(dt) {
      if (phase !== 'running' || !currentQuestion) return;
      const correct = currentQuestion.answer;
      const wrongZones = Config.ZONES.filter((z) => z !== correct);

      // Find where the biggest leader(s) are heading for 'follower' bots!
      let giantZone = '';
      let maxGiant = 0;
      for (const p of players.values()) {
        if (p.targetZone && p.scale > maxGiant) {
          maxGiant = p.scale;
          giantZone = p.targetZone;
        }
      }

      for (const p of players.values()) {
        if (!p.isAI) continue;
        p.aiDecisionTimer -= dt;
        if (p.aiDecisionTimer <= 0) {
          let chosen;
          if (p.aiStyle === 'follower' && giantZone && Math.random() < 0.72) {
            chosen = giantZone;
          } else if (Math.random() < p.aiSkill) {
            chosen = correct;
          } else {
            chosen = wrongZones[Math.floor(Math.random() * wrongZones.length)];
          }
          setPlayerTarget(p.id, chosen);

          if (p.aiSwitchesLeft > 0) {
            p.aiSwitchesLeft--;
            p.aiDecisionTimer = 0.75 + Math.random() * 1.4;
          } else {
            p.aiDecisionTimer = 99;
          }
        }
      }
    }

    // =========================================================================
    // Physics & Giant Collision Engine
    // =========================================================================
    function updatePhysics(dt) {
      if (!layout) return;
      const arr = getPlayersArray();

      // Smooth barrier drop
      const targetBarrier = phase === 'reading' ? 1 : 0;
      barrierHeight += (targetBarrier - barrierHeight) * Math.min(1, dt * 11);

      // Smoothly update scale & movement
      for (const p of arr) {
        p.scale += (p.targetScale - p.scale) * Math.min(1, dt * 6.5);

        if (p.dizzyTimer > 0) {
          p.dizzyTimer = Math.max(0, p.dizzyTimer - dt);
          if (p.dizzyTimer === 0 && p.state === 'dizzy') {
            p.state = 'idle';
          }
        }

        if (phase === 'collapse' && p.state === 'falling') {
          p.fallVy += 1050 * dt;
          p.fallY += p.fallVy * dt;
          p.tilt += p.spinRate * dt;
          p.walkPhase += dt * 18;
          continue;
        }

        // Jump arc
        if (p.jumpZ > 0 || p.vz !== 0) {
          p.jumpZ += p.vz * dt;
          p.vz -= 780 * dt;
          if (p.jumpZ <= 0) {
            p.jumpZ = 0;
            p.vz = phase === 'podium' && p.isLeader ? 140 + Math.random() * 90 : 0;
          }
        } else if (p.state === 'cheer' && Math.random() < dt * 2.5) {
          p.vz = 150 + Math.random() * 110;
        }

        // Steering toward goal (during reading, stay inside central safe box; during running, sprint to tile!)
        if (phase === 'reading' || phase === 'running') {
          const dx = p.goalX - p.x;
          const dy = p.goalY - p.y;
          const dist = Math.hypot(dx, dy);

          // Slightly heavier inertia for giants, yet still menacingly fast!
          const maxSpeed = phase === 'reading' ? 85 : Math.max(210, 295 - (p.scale - 1) * 28);
          if (dist > 6) {
            const steerGain = p.dizzyTimer > 0 ? 2.2 : 9.5;
            const desiredVx = (dx / dist) * Math.min(maxSpeed, dist * 4.5);
            const desiredVy = (dy / dist) * Math.min(maxSpeed, dist * 4.5);
            p.vx += (desiredVx - p.vx) * Math.min(1, dt * steerGain);
            p.vy += (desiredVy - p.vy) * Math.min(1, dt * steerGain);
          } else {
            p.vx *= Math.pow(0.06, dt);
            p.vy *= Math.pow(0.06, dt);
          }

          p.x += p.vx * dt;
          p.y += p.vy * dt;

          const speed = Math.hypot(p.vx, p.vy);
          p.walkPhase += dt * (speed > 20 ? 11 + speed * 0.03 : 3.4);
          p.tilt = Math.max(-0.24, Math.min(0.24, p.vx * 0.0007));

          // Dust puffs when sprinting!
          if (phase === 'running' && speed > 130 && Math.random() < dt * 11) {
            particles.push({
              x: p.x,
              y: p.y + 4,
              vx: -p.vx * 0.12 + (Math.random() - 0.5) * 30,
              vy: -12 - Math.random() * 20,
              size: (3 + Math.random() * 4) * p.scale,
              color: 'rgba(255,255,255,0.75)',
              life: 0.35,
              maxLife: 0.35,
              gravity: -15
            });
          }

          // Confine inside central safe box during Phase 1 Reading!
          if (phase === 'reading') {
            const cr = layout.centerRect;
            const r = Math.min(layout.baseRadius * p.scale * 0.65, cr.w * 0.25);
            p.x = Math.max(cr.x + r, Math.min(cr.x + cr.w - r, p.x));
            p.y = Math.max(cr.y + r, Math.min(cr.y + cr.h - r, p.y));
          } else {
            // Keep within outer stage bounds
            const pad = layout.baseRadius * 0.7;
            p.x = Math.max(layout.originX + pad, Math.min(layout.originX + layout.stageW - pad, p.x));
            p.y = Math.max(layout.originY + pad, Math.min(layout.originY + layout.stageH - pad, p.y));
          }
        } else if (phase === 'podium') {
          // Gentle joyful shoulder-bumping for crowded tied #1 giant champions on podium!
          const dx = p.goalX - p.x;
          p.vx += dx * 6 * dt;
          p.vx *= Math.pow(0.18, dt);
          p.x += p.vx * dt;
          p.walkPhase += dt * 7;
        } else {
          p.walkPhase += dt * (p.state === 'panic' ? 16 : 6);
        }
      }

      // Pairwise Circle-Circle Giant Push Collisions!
      if (phase === 'running' || phase === 'reading' || phase === 'podium') {
        const baseR = layout.baseRadius;
        for (let i = 0; i < arr.length; i++) {
          const a = arr[i];
          if (a.state === 'falling') continue;
          const rA = baseR * a.scale * 0.88;
          const mA = Math.pow(a.scale, 2.35);

          for (let j = i + 1; j < arr.length; j++) {
            const b = arr[j];
            if (b.state === 'falling') continue;
            // On podium, only collide beans on the same pedestal height
            if (phase === 'podium' && Math.abs(a.y - b.y) > 25) continue;

            const rB = baseR * b.scale * 0.88;
            const mB = Math.pow(b.scale, 2.35);

            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let dist = Math.hypot(dx, dy);
            const minDist = rA + rB;

            if (dist < minDist) {
              if (dist < 0.001) {
                dx = (Math.random() - 0.5) * 2;
                dy = (Math.random() - 0.5) * 2;
                dist = Math.hypot(dx, dy) || 1;
              }
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = minDist - dist;

              // Mass-weighted separation (giants push small beans out of the way!)
              const totalM = mA + mB;
              const shareA = mB / totalM;
              const shareB = mA / totalM;

              a.x -= nx * overlap * shareA;
              if (phase !== 'podium') a.y -= ny * overlap * shareA;
              b.x += nx * overlap * shareB;
              if (phase !== 'podium') b.y += ny * overlap * shareB;

              // Relative velocity along normal
              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;

              if (velAlongNormal < 0 && phase === 'running') {
                const giantRatioA = a.scale / b.scale;
                const giantRatioB = b.scale / a.scale;
                const maxScale = Math.max(a.scale, b.scale);

                // Super bouncy rubbery knockback when a Giant collides with a smaller bean!
                const restitution = maxScale >= 1.35 ? 1.35 : 0.72;
                const impulse = (-(1 + restitution) * velAlongNormal) / (1 / mA + 1 / mB);

                a.vx -= (impulse / mA) * nx;
                a.vy -= (impulse / mA) * ny;
                b.vx += (impulse / mB) * nx;
                b.vy += (impulse / mB) * ny;

                const impactStrength = Math.abs(velAlongNormal);
                if (impactStrength > 65 && (giantRatioA >= 1.18 || giantRatioB >= 1.18 || maxScale >= 1.45)) {
                  const victim = a.scale < b.scale ? a : b;
                  const bully = a.scale < b.scale ? b : a;
                  const dirSign = victim === b ? 1 : -1;
                  const shove = 170 * Math.min(2.2, bully.scale / victim.scale);
                  victim.vx += nx * dirSign * shove;
                  victim.vy += ny * dirSign * shove;
                  victim.vz = Math.max(victim.vz, 120);
                  victim.dizzyTimer = 0.42;
                  victim.state = 'dizzy';

                  // Subtle camera shake + impact ring + bass thud!
                  shakeMag = Math.max(shakeMag, Math.min(8.5, bully.scale * 3.1));
                  impactRings.push({
                    x: (a.x + b.x) * 0.5,
                    y: (a.y + b.y) * 0.5 - 12,
                    r: 8,
                    maxR: 26 * bully.scale,
                    life: 0.28,
                    maxLife: 0.28
                  });
                  AudioSFX.playBump(bully.scale);
                }
              }
            }
          }
        }
      }
    }

    function spawnConfetti(x, y, count) {
      const palette = ['#FF4D8D', '#2F9BFF', '#2ECC71', '#FFD43B', '#A78BFA', '#FFFFFF'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 240;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 140,
          size: 5 + Math.random() * 6,
          color: palette[Math.floor(Math.random() * palette.length)],
          life: 1.2 + Math.random() * 1.1,
          maxLife: 2.3,
          gravity: 340,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 10
        });
      }
    }

    function updateEffects(dt) {
      shakeMag *= Math.pow(0.015, dt);
      if (shakeMag < 0.15) shakeMag = 0;

      // Update tile crack & collapse animation
      for (const key of Object.keys(tileState)) {
        const ts = tileState[key];
        if (phase === 'warning' && currentQuestion && key !== currentQuestion.answer) {
          ts.crack = Math.min(1, phaseElapsed / Math.max(0.1, phaseDuration));
          ts.shake = 5;
        } else if (ts.falling) {
          ts.dropY += (420 + ts.dropY * 2.4) * dt;
          ts.tilt += (key === 'A' || key === 'C' ? -0.45 : 0.45) * dt;
          ts.shake = 0;
        } else {
          ts.shake = 0;
        }
      }

      // Ongoing confetti rain on podium
      if (phase === 'podium' && Math.random() < dt * 22) {
        particles.push({
          x: Math.random() * width,
          y: -12,
          vx: (Math.random() - 0.5) * 60,
          vy: 75 + Math.random() * 90,
          size: 6 + Math.random() * 5,
          color: ['#FF4D8D', '#2F9BFF', '#2ECC71', '#FFD43B', '#FFFFFF'][Math.floor(Math.random() * 5)],
          life: 3.4,
          maxLife: 3.4,
          gravity: 16,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 6
        });
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        pt.vy += (pt.gravity || 0) * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.rot !== undefined) pt.rot += (pt.vrot || 0) * dt;
      }

      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const ft = floatTexts[i];
        ft.life -= dt;
        ft.y -= 42 * dt;
        if (ft.life <= 0) floatTexts.splice(i, 1);
      }

      for (let i = impactRings.length - 1; i >= 0; i--) {
        const ir = impactRings[i];
        ir.life -= dt;
        ir.r += ((ir.maxR - ir.r) * 9) * dt;
        if (ir.life <= 0) impactRings.splice(i, 1);
      }
    }

    // =========================================================================
    // Main Tick
    // =========================================================================
    function tick(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (phase !== 'idle') {
        phaseElapsed += dt;

        // Timer countdown ticks
        if (phase === 'reading' || phase === 'running') {
          const remain = Math.ceil(Math.max(0, phaseDuration - phaseElapsed));
          if (remain !== lastWholeSec && remain > 0) {
            lastWholeSec = remain;
            if (phase === 'running') {
              AudioSFX.playTick(remain <= 3);
            } else if (remain <= 2) {
              AudioSFX.playTick(false);
            }
            emitState();
          }
        }

        // Phase transitions
        if (phase === 'reading' && phaseElapsed >= phaseDuration) {
          beginSprintPhase();
        } else if (phase === 'running' && phaseElapsed >= phaseDuration) {
          beginWarningPhase();
        } else if (phase === 'warning' && phaseElapsed >= phaseDuration) {
          beginCollapsePhase();
        } else if (phase === 'collapse' && !manualNext && phaseElapsed >= phaseDuration) {
          nextRound();
        }

        // Periodic live count refresh during sprint
        if (phase === 'running' && cb.onLiveCounts) {
          cb.onLiveCounts(getZoneCounts());
        }

        updateAI(dt);
        updatePhysics(dt);
        updateEffects(dt);
      }

      render();
      rafId = requestAnimationFrame(tick);
    }

    // =========================================================================
    // 60fps Canvas Renderer
    // =========================================================================
    function render() {
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Subtle arena sky depth rings & clouds
      renderArenaBackdrop();

      if (shakeMag > 0.2) {
        const sx = (Math.random() - 0.5) * shakeMag * 2;
        const sy = (Math.random() - 0.5) * shakeMag * 2;
        ctx.translate(sx, sy);
      }

      if (phase === 'podium') {
        renderPodiumScene();
      } else if (layout) {
        renderTilesAndEntities();
      }

      renderParticlesAndPopups();
      ctx.restore();
    }

    function renderArenaBackdrop() {
      // Soft floating clouds inside the arena abyss
      const t = performance.now() * 0.00025;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      for (let i = 0; i < 5; i++) {
        const cx = ((i * 290 + t * (90 + i * 25)) % (width + 240)) - 120;
        const cy = 50 + ((i * 113) % Math.max(120, height - 100));
        ctx.beginPath();
        ctx.ellipse(cx, cy, 78, 26, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 28, cy - 14, 34, 24, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 24, cy - 10, 28, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function draw3DTile(rect, meta, ts, label, optionText, isCorrectHighlight) {
      if (ts.dropY > height + 180) return;
      ctx.save();
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      const jx = ts.shake ? (Math.random() - 0.5) * ts.shake * 2 : 0;
      const jy = ts.shake ? (Math.random() - 0.5) * ts.shake * 2 : 0;

      ctx.translate(cx + jx, cy + jy + ts.dropY);
      if (ts.tilt) ctx.rotate(ts.tilt);
      ctx.translate(-rect.w / 2, -rect.h / 2);

      const r = 20;
      const depth = layout.depth;

      // Drop shadow into sky
      if (!ts.falling) {
        ctx.fillStyle = 'rgba(12, 42, 82, 0.22)';
        ctx.beginPath();
        ctx.roundRect(6, depth + 10, rect.w, rect.h, r);
        ctx.fill();
      }

      // 3D Extruded Side Slab
      ctx.fillStyle = meta.dark;
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(0, depth, rect.w, rect.h, r);
      ctx.fill();
      ctx.stroke();

      // Top Surface
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.roundRect(0, 0, rect.w, rect.h, r);
      ctx.fill();

      // Glossy top sheen
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(0, 0, rect.w, rect.h * 0.26);

      // Subtle Cube-Block grid & toy studs to match Kenney Cube Pets
      ctx.strokeStyle = label === 'C' ? 'rgba(24, 34, 53, 0.08)' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      const cell = Math.max(28, Math.round(rect.w / 7));
      for (let gx = cell; gx < rect.w; gx += cell) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, rect.h);
        ctx.stroke();
      }
      for (let gy = cell; gy < rect.h; gy += cell) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(rect.w, gy);
        ctx.stroke();
      }

      // Soft toy studs along inner corners
      ctx.fillStyle = label === 'C' ? 'rgba(24, 34, 53, 0.07)' : 'rgba(255, 255, 255, 0.16)';
      const studPts = [
        [24, rect.h - 24],
        [rect.w - 24, 24],
        [rect.w - 24, rect.h - 24],
        [24, 24]
      ];
      for (const [sx, sy] of studPts) {
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle inner decorative frame
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(10, 10, rect.w - 20, rect.h - 20, 14);
      ctx.stroke();

      // Warning red flash overlay!
      if (ts.crack > 0) {
        const pulse = 0.25 + Math.abs(Math.sin(performance.now() * 0.028)) * 0.35;
        ctx.fillStyle = 'rgba(239, 68, 68, ' + pulse.toFixed(2) + ')';
        ctx.fillRect(0, 0, rect.w, rect.h);
      }

      // Correct tile golden celebratory glow!
      if (isCorrectHighlight) {
        ctx.strokeStyle = '#FFF7AE';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.roundRect(5, 5, rect.w - 10, rect.h - 10, 16);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp outer border
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(0, 0, rect.w, rect.h, r);
      ctx.stroke();

      // Big Tile Letter Badge on outer corner
      const badgeX = label === 'A' || label === 'C' ? 32 : rect.w - 32;
      const badgeY = label === 'A' || label === 'B' ? 32 : rect.h - 32;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#182235';
      ctx.font = '900 22px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, badgeX, badgeY + 1);

      // Subtle watermark option hint in center of tile
      if (optionText) {
        ctx.fillStyle = label === 'C' ? 'rgba(24, 34, 53, 0.22)' : 'rgba(255, 255, 255, 0.28)';
        ctx.font = '900 ' + Math.max(15, Math.min(26, rect.w * 0.068)) + 'px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const shortTxt = optionText.length > 11 ? optionText.slice(0, 10) + '…' : optionText;
        ctx.fillText(shortTxt, rect.w * 0.5, rect.h * 0.5);
      }

      // Jagged Glowing Red Cracks!
      if (ts.crack > 0) {
        drawRedCracks(ctx, rect.w, rect.h, ts.crack);
      }

      ctx.restore();
    }

    function drawRedCracks(ctx, w, h, progress) {
      ctx.save();
      const branches = [
        [[0.5, 0.5], [0.35, 0.34], [0.16, 0.26], [0.04, 0.14]],
        [[0.5, 0.5], [0.66, 0.32], [0.84, 0.18], [0.95, 0.08]],
        [[0.5, 0.5], [0.32, 0.68], [0.18, 0.84], [0.06, 0.94]],
        [[0.5, 0.5], [0.68, 0.66], [0.82, 0.82], [0.94, 0.92]],
        [[0.5, 0.5], [0.46, 0.22], [0.54, 0.05]],
        [[0.5, 0.5], [0.58, 0.78], [0.48, 0.96]]
      ];

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Red outer glow
      ctx.strokeStyle = '#FF1E42';
      ctx.lineWidth = 7;
      for (const pts of branches) {
        drawPartialPolyline(ctx, pts, w, h, progress);
      }
      // Hot yellow-white core
      ctx.strokeStyle = '#FFF59D';
      ctx.lineWidth = 2.5;
      for (const pts of branches) {
        drawPartialPolyline(ctx, pts, w, h, progress);
      }
      ctx.restore();
    }

    function drawPartialPolyline(ctx, pts, w, h, progress) {
      const segs = pts.length - 1;
      const total = progress * segs;
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
      for (let i = 0; i < segs; i++) {
        if (total <= i) break;
        const frac = Math.min(1, total - i);
        const x = (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * frac) * w;
        const y = (pts[i][1] + (pts[i + 1][1] - pts[i][1]) * frac) * h;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    function drawCenterSafeIsland() {
      const ts = tileState.CENTER;
      if (ts.dropY > height + 180) return;
      const cr = layout.centerRect;
      ctx.save();
      const jx = ts.shake ? (Math.random() - 0.5) * ts.shake * 2 : 0;
      const jy = ts.shake ? (Math.random() - 0.5) * ts.shake * 2 : 0;
      ctx.translate(cr.x + jx, cr.y + jy + ts.dropY);

      // 3D base
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(0, 12, cr.w, cr.h, 18);
      ctx.fill();
      ctx.stroke();

      // White checkered safe platform
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(0, 0, cr.w, cr.h, 18);
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#F1F5F9';
      const cell = 18;
      for (let r = 0; r < cr.h; r += cell) {
        for (let c = 0; c < cr.w; c += cell) {
          if (((r / cell) + (c / cell)) % 2 === 0) {
            ctx.fillRect(c, r, cell, cell);
          }
        }
      }
      if (ts.crack > 0) {
        drawRedCracks(ctx, cr.w, cr.h, ts.crack);
      }
      ctx.restore();

      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(0, 0, cr.w, cr.h, 18);
      ctx.stroke();

      // Safe zone label
      ctx.fillStyle = 'rgba(24, 34, 53, 0.45)';
      ctx.font = '900 13px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(phase === 'reading' ? '🔒 中央安全線' : '⚡ 起跑區', cr.w / 2, cr.h / 2);

      // Retractable Fall Guys safety barrier during Reading phase!
      if (barrierHeight > 0.05) {
        ctx.save();
        ctx.globalAlpha = barrierHeight;
        ctx.strokeStyle = '#FF4D8D';
        ctx.lineWidth = 6 * barrierHeight;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.roundRect(-4, -4, cr.w + 8, cr.h + 8, 20);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    function renderTilesAndEntities() {
      const correct = currentQuestion ? currentQuestion.answer : '';
      const highlightCorrect = phase === 'collapse';

      // 1. Draw the 4 giant 3D tiles (falling ones draw behind surviving ones!)
      const zoneOrder = Config.ZONES.slice().sort((a, b) => tileState[b].dropY - tileState[a].dropY);
      for (const z of zoneOrder) {
        draw3DTile(
          layout.tiles[z],
          Config.ZONE_META[z],
          tileState[z],
          z,
          currentQuestion ? currentQuestion[z] : '',
          highlightCorrect && z === correct
        );
      }

      // 2. Central safe island
      drawCenterSafeIsland();

      // 3. Impact rings on the floor
      for (const ir of impactRings) {
        const alpha = ir.life / ir.maxLife;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (alpha * 0.9).toFixed(2) + ')';
        ctx.lineWidth = 4 * alpha;
        ctx.beginPath();
        ctx.arc(ir.x, ir.y, ir.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Sort characters by Y (depth order), falling ones shrink slightly into distance
      const sorted = getPlayersArray().sort((a, b) => {
        if (a.state === 'falling' && b.state !== 'falling') return -1;
        if (b.state === 'falling' && a.state !== 'falling') return 1;
        return a.y - b.y;
      });

      for (const p of sorted) {
        if (p.fallY > height + 200) continue;
        const fallShrink = p.state === 'falling' ? Math.max(0.28, 1 - p.fallY / 650) : 1;
        const radius = layout.baseRadius * p.scale * fallShrink;
        const drawY = p.y + p.fallY;

        Avatar.drawBean(ctx, p.x, drawY, p.avatar, {
          radius,
          walkPhase: p.walkPhase,
          moving: Math.hypot(p.vx, p.vy) > 25 && p.state !== 'falling',
          jumpZ: p.jumpZ,
          state: p.state,
          isLeader: p.isLeader,
          tilt: p.tilt,
          shadow: p.state !== 'falling'
        });

        // Nameplate beneath bean (with giant size badge when >= 1.35x!)
        if (p.state !== 'falling') {
          drawNameTag(ctx, p.x, drawY + radius * 0.45, p.name, p.isLeader, p.isLocalDemo, p.scale);
        }

        // Screaming comic speech bubble ("AAAAAH!")
        if (p.state === 'falling' && p.screamBubble && p.fallY < 320) {
          drawSpeechBubble(ctx, p.x, drawY - radius * 2.15, p.screamBubble);
        }
      }
    }

    function drawNameTag(ctx, x, y, name, isLeader, isLocalDemo, scale) {
      ctx.save();
      const label = (isLeader ? '👑 ' : '') + name + (scale >= 1.45 ? ' ' + scale.toFixed(1) + 'x' : '');
      ctx.font = '800 11.5px "Noto Sans TC", sans-serif';
      const w = ctx.measureText(label).width + 12;
      const h = 18;

      ctx.fillStyle = isLocalDemo
        ? '#00C2A8'
        : isLeader
          ? '#FEF08A'
          : 'rgba(255, 255, 255, 0.9)';
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isLocalDemo ? '#FFFFFF' : '#182235';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 0.5);
      ctx.restore();
    }

    function drawSpeechBubble(ctx, x, y, text) {
      ctx.save();
      ctx.font = '900 13px Fredoka, "Noto Sans TC", sans-serif';
      const w = ctx.measureText(text).width + 16;
      const h = 24;

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h, w, h, 10);
      ctx.fill();
      ctx.stroke();

      // Pointer triangle
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#E11D48';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y - h / 2 + 1);
      ctx.restore();
    }

    function renderPodiumScene() {
      const podiumBaseY = height * 0.72;
      const cx = width * 0.5;
      const pedW = Math.min(260, width * 0.25);

      // Celebratory sunbeams behind 1st place
      ctx.save();
      ctx.translate(cx, podiumBaseY - 120);
      ctx.rotate(performance.now() * 0.00025);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-26, -width);
        ctx.lineTo(26, -width);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Draw 3 Pedestals (2nd, 3rd, 1st)
      drawPedestal(cx - pedW * 1.05, podiumBaseY - 72, pedW * 0.9, 130, '#E2E8F0', '#94A3B8', '2');
      drawPedestal(cx + pedW * 1.05, podiumBaseY - 42, pedW * 0.9, 100, '#FDBA74', '#C2410C', '3');
      drawPedestal(cx, podiumBaseY - 125, pedW * 1.08, 183, '#FDE047', '#CA8A04', '1');

      // Draw all characters cheering (giants squeezed shoulder-to-shoulder on #1 pedestal!)
      const sorted = getPlayersArray().sort((a, b) => a.y - b.y);
      for (const p of sorted) {
        const radius = (layout ? layout.baseRadius : 18) * p.scale;
        Avatar.drawBean(ctx, p.x, p.y, p.avatar, {
          radius,
          walkPhase: p.walkPhase,
          moving: false,
          jumpZ: p.jumpZ,
          state: 'cheer',
          isLeader: p.isLeader,
          shadow: true
        });
        drawNameTag(ctx, p.x, p.y + radius * 0.45, p.name + ' (' + p.score + ')', p.isLeader, p.isLocalDemo, p.scale);
      }
    }

    function drawPedestal(centerX, topY, w, h, topColor, sideColor, rankNum) {
      ctx.save();
      const x = centerX - w / 2;
      ctx.fillStyle = sideColor;
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(x, topY, w, h, [16, 16, 6, 6]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.roundRect(x, topY, w, 24, [16, 16, 8, 8]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = 4;
      ctx.font = '900 44px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(rankNum, centerX, topY + h * 0.56);
      ctx.fillText(rankNum, centerX, topY + h * 0.56);
      ctx.restore();
    }

    function renderParticlesAndPopups() {
      for (const pt of particles) {
        const alpha = Math.max(0, Math.min(1, pt.life / Math.min(0.6, pt.maxLife)));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(pt.x, pt.y);
        if (pt.rot) ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.72);
        ctx.restore();
      }

      for (const ft of floatTexts) {
        const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '900 18px Fredoka, "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }

    return {
      resize,
      startLoop,
      stop,
      upsertPlayer,
      removePlayer,
      addAIPlayers,
      clearAIPlayers,
      setPlayerTarget,
      getPlayersArray,
      getLeaderboard,
      startGame,
      nextRound,
      getPhase: () => phase
    };
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.Engine = { createEngine };
})(window);
