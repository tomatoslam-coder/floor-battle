/**
 * 地板大作戰 — Player Join, Paper-Doll Avatar Studio & Mobile Arcade Controller
 */
(function (global) {
  'use strict';

  const Config = global.FloorBattle.Config;
  const AudioSFX = global.FloorBattle.Audio;
  const Avatar = global.FloorBattle.Avatar;
  const Network = global.FloorBattle.Network;

  let selectedColor = 0;
  let selectedHat = 1;
  let selectedFace = 0;
  let previewRaf = null;
  let previewPhase = 0;
  let currentZone = '';
  let currentRoomPin = '';
  let currentPlayerName = '';
  let lastPhase = 'lobby';

  const els = {};

  function cacheDom() {
    const ids = [
      'btn-player-back-home', 'player-join-form', 'input-player-pin', 'input-player-name',
      'player-avatar-preview', 'btn-random-avatar', 'avatar-code-pill',
      'picker-colors', 'picker-hats', 'picker-faces', 'btn-join-room-submit',
      // Controller
      'ctrl-avatar-mini', 'ctrl-player-name', 'ctrl-crown-badge', 'ctrl-room-pin',
      'ctrl-size-badge', 'ctrl-score-val', 'ctrl-status-banner', 'ctrl-status-title',
      'ctrl-status-sub', 'ctrl-question-card', 'ctrl-question-text', 'ctrl-explain-box',
      'ctrl-opt-text-a', 'ctrl-opt-text-b', 'ctrl-opt-text-c', 'ctrl-opt-text-d',
      'ctrl-pad-grid', 'ctrl-selected-text', 'btn-player-leave'
    ];
    ids.forEach((id) => {
      els[id] = document.getElementById(id);
    });
  }

  function init(appCallbacks) {
    cacheDom();
    randomizeAvatar();
    buildPickers();
    startPreviewLoop();

    els['btn-player-back-home'].addEventListener('click', () => {
      AudioSFX.playClick();
      appCallbacks.showView('view-home');
    });

    els['btn-random-avatar'].addEventListener('click', () => {
      AudioSFX.playClick();
      randomizeAvatar();
      syncPickerHighlight();
    });

    els['player-join-form'].addEventListener('submit', async (e) => {
      e.preventDefault();
      AudioSFX.unlock();
      const pin = els['input-player-pin'].value.trim();
      const name = els['input-player-name'].value.trim();
      if (!/^\d{4}$/.test(pin)) {
        Config.showToast('請輸入大螢幕上的 4 位數字房號！', 'error');
        return;
      }
      if (!name) {
        Config.showToast('請輸入你的暱稱！', 'error');
        return;
      }

      const submitBtn = els['btn-join-room-submit'];
      submitBtn.disabled = true;
      submitBtn.textContent = '連線入房中...';

      const avatarCode = Avatar.encode(selectedColor, selectedHat, selectedFace);
      try {
        await Network.playerJoinRoom(
          pin,
          { name, avatar: avatarCode },
          { onStateUpdate: handleHostState }
        );

        currentRoomPin = pin;
        currentPlayerName = name;
        currentZone = '';
        lastPhase = 'lobby';

        els['ctrl-player-name'].textContent = name;
        els['ctrl-room-pin'].textContent = pin;
        els['ctrl-score-val'].textContent = '0';
        els['ctrl-size-badge'].textContent = '體型 1.0x';
        els['ctrl-crown-badge'].classList.add('hidden');
        Avatar.renderThumbnail(els['ctrl-avatar-mini'], avatarCode, false);

        AudioSFX.playJoin();
        appCallbacks.showView('view-player-controller');
        Config.showToast('🎉 成功進入房間 ' + pin + '！望住大螢幕啦！', 'success');
      } catch (err) {
        Config.showToast(err.message || '無法加入房間，請確認房號', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '🚀 加入房間開戰！';
      }
    });

    // Huge Mobile 4-Button Controller
    document.querySelectorAll('.ctrl-btn').forEach((btn) => {
      const pressHandler = (ev) => {
        ev.preventDefault();
        if (els['ctrl-pad-grid'].classList.contains('pad-locked')) return;
        const zone = btn.dataset.zone;
        selectZone(zone);
      };
      btn.addEventListener('pointerdown', pressHandler);
    });

    // Keyboard A/B/C/D support for desktop second-tab testers!
    global.addEventListener('keydown', (e) => {
      if (!document.getElementById('view-player-controller').classList.contains('active')) return;
      if (els['ctrl-pad-grid'].classList.contains('pad-locked')) return;
      const k = e.key.toUpperCase();
      if (Config.ZONES.includes(k)) {
        selectZone(k);
      }
    });

    els['btn-player-leave'].addEventListener('click', () => {
      AudioSFX.playClick();
      Network.disconnect();
      appCallbacks.showView('view-home');
    });
  }

  function prefillPin(pin) {
    if (pin && /^\d{4}$/.test(pin)) {
      els['input-player-pin'].value = pin;
    }
  }

  function randomizeAvatar() {
    selectedColor = Math.floor(Math.random() * Avatar.COLORS.length);
    selectedHat = Math.floor(Math.random() * Avatar.HATS.length);
    selectedFace = Math.floor(Math.random() * Avatar.FACES.length);
    updateCodePill();
  }

  function updateCodePill() {
    els['avatar-code-pill'].textContent = '代碼 ' + Avatar.encode(selectedColor, selectedHat, selectedFace);
  }

  function buildPickers() {
    // Cube Pets (16 adorable animals)
    els['picker-colors'].innerHTML = '';
    Avatar.COLORS.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn pet-swatch-btn';
      btn.title = c.name;
      btn.dataset.id = String(c.id);
      const img = document.createElement('img');
      img.src = c.src;
      img.alt = c.name;
      img.className = 'pet-swatch-img';
      const lbl = document.createElement('span');
      lbl.className = 'pet-swatch-name';
      lbl.textContent = c.name;
      btn.appendChild(img);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        AudioSFX.playClick();
        selectedColor = c.id;
        syncPickerHighlight();
      });
      els['picker-colors'].appendChild(btn);
    });

    // Hats
    els['picker-hats'].innerHTML = '';
    Avatar.HATS.forEach((h) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pick-chip';
      btn.textContent = h.name;
      btn.dataset.id = String(h.id);
      btn.addEventListener('click', () => {
        AudioSFX.playClick();
        selectedHat = h.id;
        syncPickerHighlight();
      });
      els['picker-hats'].appendChild(btn);
    });

    // Faces
    els['picker-faces'].innerHTML = '';
    Avatar.FACES.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pick-chip';
      btn.textContent = f.name;
      btn.dataset.id = String(f.id);
      btn.addEventListener('click', () => {
        AudioSFX.playClick();
        selectedFace = f.id;
        syncPickerHighlight();
      });
      els['picker-faces'].appendChild(btn);
    });

    syncPickerHighlight();
  }

  function syncPickerHighlight() {
    els['picker-colors'].querySelectorAll('.swatch-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.id) === selectedColor);
    });
    els['picker-hats'].querySelectorAll('.pick-chip').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.id) === selectedHat);
    });
    els['picker-faces'].querySelectorAll('.pick-chip').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.id) === selectedFace);
    });
    updateCodePill();
  }

  function startPreviewLoop() {
    if (previewRaf) return;
    const cv = els['player-avatar-preview'];
    const ctx = cv.getContext('2d');

    function frame() {
      previewPhase += 0.08;
      if (document.getElementById('view-player-join').classList.contains('active')) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        const code = Avatar.encode(selectedColor, selectedHat, selectedFace);
        Avatar.drawBean(ctx, cv.width * 0.5, cv.height * 0.78, code, {
          radius: 42,
          walkPhase: previewPhase,
          moving: true,
          state: 'idle',
          shadow: true
        });
      }
      previewRaf = requestAnimationFrame(frame);
    }
    previewRaf = requestAnimationFrame(frame);
  }

  function selectZone(zone) {
    currentZone = zone;
    AudioSFX.playClick();
    if (navigator.vibrate) {
      try {
        navigator.vibrate(22);
      } catch (_) {}
    }

    document.querySelectorAll('.ctrl-btn').forEach((b) => {
      b.classList.toggle('is-selected', b.dataset.zone === zone);
    });
    const meta = Config.ZONE_META[zone];
    els['ctrl-selected-text'].textContent = '🏃 已衝向 ' + zone + '（' + meta.name + '）— 隨時可轉區！';

    // Ultra-lightweight Firebase/BroadcastChannel write: ONLY target zone letter!
    Network.playerSendTarget(zone);
  }

  function handleHostState(st) {
    if (!st) return;
    const myId = Network.getActivePlayerId();
    const myInfo = st.scores && myId ? st.scores[myId] : null;
    const amLeader = Array.isArray(st.leaders) && myId && st.leaders.includes(myId);

    if (myInfo) {
      els['ctrl-score-val'].textContent = String(myInfo.score || 0);
      els['ctrl-size-badge'].textContent = '體型 ' + (myInfo.scale || 1).toFixed(1) + 'x';
    }
    els['ctrl-crown-badge'].classList.toggle('hidden', !amLeader);

    const avatarCode = Avatar.encode(selectedColor, selectedHat, selectedFace);
    Avatar.renderThumbnail(els['ctrl-avatar-mini'], avatarCode, amLeader);

    const banner = els['ctrl-status-banner'];
    const pad = els['ctrl-pad-grid'];
    banner.className = 'ctrl-status-banner';

    // Sync Question & A/B/C/D Option Texts onto Mobile Screen
    const showQuestion = Boolean(st.question && st.phase !== 'lobby' && st.phase !== 'podium');
    if (els['ctrl-question-card']) {
      els['ctrl-question-card'].classList.toggle('hidden', !showQuestion);
    }
    if (showQuestion && st.question) {
      els['ctrl-question-text'].textContent = 'Q' + (st.qIndex + 1) + '. ' + st.question.q;
      els['ctrl-opt-text-a'].textContent = st.question.A || '藍色地板';
      els['ctrl-opt-text-b'].textContent = st.question.B || '綠色地板';
      els['ctrl-opt-text-c'].textContent = st.question.C || '黃色地板';
      els['ctrl-opt-text-d'].textContent = st.question.D || '紅色地板';
    } else {
      els['ctrl-opt-text-a'].textContent = '藍色地板';
      els['ctrl-opt-text-b'].textContent = '綠色地板';
      els['ctrl-opt-text-c'].textContent = '黃色地板';
      els['ctrl-opt-text-d'].textContent = '紅色地板';
    }

    // Highlight correct/wrong button on collapse + show explanation
    document.querySelectorAll('.ctrl-btn').forEach((b) => {
      b.classList.remove('is-correct-reveal', 'is-wrong-reveal');
      if (st.phase === 'collapse' && st.correctAnswer) {
        if (b.dataset.zone === st.correctAnswer) b.classList.add('is-correct-reveal');
        else b.classList.add('is-wrong-reveal');
      }
    });
    if (els['ctrl-explain-box']) {
      if (st.phase === 'collapse' && st.explain) {
        els['ctrl-explain-box'].textContent = '💡 ' + st.explain;
        els['ctrl-explain-box'].classList.remove('hidden');
      } else {
        els['ctrl-explain-box'].classList.add('hidden');
      }
    }

    if (st.phase === 'lobby') {
      pad.classList.add('pad-locked');
      els['ctrl-status-title'].textContent = '⏳ 等待主持人開始遊戲...';
      els['ctrl-status-sub'].textContent = '望住大螢幕睇下你隻公仔喺邊！';
      clearButtonSelection();
    } else if (st.phase === 'reading') {
      pad.classList.add('pad-locked');
      banner.classList.add('state-reading');
      els['ctrl-status-title'].textContent = '📖 睇題目中（地板鎖定 ' + st.timer + ' 秒）';
      els['ctrl-status-sub'].textContent = '第 ' + (st.qIndex + 1) + ' / ' + st.qTotal + ' 題 — 望大螢幕準備起跑！';
      if (lastPhase !== 'reading') {
        currentZone = '';
        clearButtonSelection();
        els['ctrl-selected-text'].textContent = '安全線等待中...';
      }
    } else if (st.phase === 'running') {
      pad.classList.remove('pad-locked');
      banner.classList.add('state-running');
      els['ctrl-status-title'].textContent = '🏃 快踩地板！剩餘 ' + st.timer + ' 秒！';
      els['ctrl-status-sub'].textContent = '倒數結束前可無限次反悔轉區！';
    } else if (st.phase === 'warning') {
      pad.classList.add('pad-locked');
      banner.classList.add('state-wrong');
      els['ctrl-status-title'].textContent = '⚠️ 時間到！地板出現裂紋...';
      els['ctrl-status-sub'].textContent = '祈禱自己無企錯啦！';
    } else if (st.phase === 'collapse') {
      pad.classList.add('pad-locked');
      const ok = myInfo && myInfo.lastCorrect === true;
      banner.classList.add(ok ? 'state-correct' : 'state-wrong');
      if (ok) {
        els['ctrl-status-title'].textContent = '🎉 過關加分！你越變越大隻啦！';
        els['ctrl-status-sub'].textContent = '正確答案：' + st.correctAnswer + '｜下題撞飛佢哋！';
      } else {
        els['ctrl-status-title'].textContent = '😱 AAAAH! 跌落街啦！';
        els['ctrl-status-sub'].textContent = '正確答案係 ' + st.correctAnswer + '，下題反勝！';
      }
    } else if (st.phase === 'podium') {
      pad.classList.add('pad-locked');
      banner.classList.add(amLeader ? 'state-correct' : 'state-reading');
      els['ctrl-status-title'].textContent = amLeader ? '👑 恭喜成為巨無霸冠軍！' : '🏁 派對結束！快望大螢幕頒獎台！';
      els['ctrl-status-sub'].textContent = '最終得分：' + (myInfo ? myInfo.score : 0) + ' 分';
    }

    lastPhase = st.phase;
  }

  function clearButtonSelection() {
    document.querySelectorAll('.ctrl-btn').forEach((b) => b.classList.remove('is-selected'));
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.PlayerUI = {
    init,
    prefillPin
  };
})(window);
