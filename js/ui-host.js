/**
 * 地板大作戰 — Host Lobby, DIY Question Manager & Live Big-Screen Stage Controller
 */
(function (global) {
  'use strict';

  const Config = global.FloorBattle.Config;
  const QRCode = global.FloorBattle.QRCode;
  const AudioSFX = global.FloorBattle.Audio;
  const Avatar = global.FloorBattle.Avatar;
  const Questions = global.FloorBattle.Questions;
  const Network = global.FloorBattle.Network;
  const EngineFactory = global.FloorBattle.Engine;

  let roomPin = '';
  let joinUrl = '';
  let deck = [];
  let engine = null;
  let localDemoPlayerId = null;
  let lastCountUpdate = 0;

  // Cached DOM references
  const els = {};

  function cacheDom() {
    const ids = [
      'host-room-pin', 'host-join-url', 'host-qr-canvas', 'host-mode-badge',
      'btn-copy-join-url', 'btn-host-back-home', 'btn-lobby-mute', 'btn-start-game',
      'setting-read-sec', 'setting-run-sec', 'setting-next-mode',
      'lobby-player-count', 'lobby-player-list',
      'btn-add-ai-5', 'btn-add-ai-20', 'btn-clear-ai', 'btn-open-player-tab',
      'question-count-badge', 'btn-clear-questions',
      'single-question-form', 'edit-q-index', 'input-q-text',
      'input-opt-a', 'input-opt-b', 'input-opt-c', 'input-opt-d',
      'btn-submit-q', 'btn-cancel-edit', 'question-deck-list',
      'btn-copy-template', 'bulk-import-textarea', 'bulk-preview-count',
      'btn-bulk-append', 'btn-bulk-replace', 'preset-packs-grid',
      // Stage
      'stage-canvas', 'stage-room-pin', 'stage-q-progress', 'stage-phase-banner',
      'stage-question-text', 'stage-timer-orb', 'stage-timer-value',
      'stage-options-strip', 'stage-opt-text-a', 'stage-opt-text-b', 'stage-opt-text-c', 'stage-opt-text-d',
      'stage-opt-count-a', 'stage-opt-count-b', 'stage-opt-count-c', 'stage-opt-count-d',
      'stage-lb-list', 'stage-result-banner', 'stage-result-title', 'stage-result-sub', 'stage-result-explain', 'btn-result-next',
      'btn-stage-exit', 'btn-stage-qr-toggle', 'btn-stage-mute', 'btn-stage-next',
      'btn-toggle-mini-pad', 'host-mini-pad', 'btn-close-mini-pad', 'mini-pad-status',
      'stage-podium-overlay', 'podium-winner-headline', 'podium-full-ranking',
      'btn-play-again', 'btn-podium-lobby',
      // Stage QR Modal
      'modal-stage-qr', 'btn-close-stage-qr', 'modal-qr-pin', 'modal-qr-canvas', 'modal-qr-url'
    ];
    ids.forEach((id) => {
      els[id] = document.getElementById(id);
    });
  }

  function init(appCallbacks) {
    cacheDom();
    deck = Questions.loadDeck();

    engine = EngineFactory.createEngine(els['stage-canvas'], {
      onRosterChange: renderLobbyRoster,
      onStateChange: handleEngineState,
      onLiveCounts: handleLiveCounts
    });

    bindLobbyEvents(appCallbacks);
    bindQuestionEvents();
    bindStageEvents(appCallbacks);
    renderPresetPacks();
    renderDeckList();

    global.addEventListener('resize', () => {
      if (document.getElementById('view-host-stage').classList.contains('active')) {
        engine.resize();
      }
    });
  }

  function buildJoinUrl(pin) {
    const base = global.location.origin === 'null'
      ? global.location.href.split('?')[0]
      : global.location.origin + global.location.pathname;
    return base + '?room=' + pin;
  }

  async function openNewRoom(options) {
    const opts = options || {};
    AudioSFX.unlock();
    roomPin = Network.generateRoomPin();
    joinUrl = buildJoinUrl(roomPin);
    localDemoPlayerId = null;

    // Clear old players & create fresh room
    engine.clearAIPlayers();
    for (const p of engine.getPlayersArray()) {
      engine.removePlayer(p.id);
    }

    try {
      await Network.hostCreateRoom(roomPin, {
        onPlayerJoin: (id, data) => {
          if (!data) return;
          engine.upsertPlayer(id, data);
          AudioSFX.playJoin();
          Config.showToast('🎉 ' + (data.name || '新玩家') + ' 加入了房間！', 'success');
        },
        onPlayerUpdate: (id, data) => {
          if (!data) return;
          if (data._partial && typeof data.target === 'string') {
            engine.setPlayerTarget(id, data.target);
          } else {
            engine.upsertPlayer(id, data);
          }
        },
        onPlayerLeave: (id) => {
          engine.removePlayer(id);
        }
      });
    } catch (err) {
      console.error(err);
      Config.showToast('開房遇到錯誤，改以單機模擬模式運行', 'warn');
    }

    updateRoomDisplays();

    if (opts.autoDemoAI) {
      engine.addAIPlayers(20);
      ensureLocalDemoPlayer();
      launchStage();
      els['host-mini-pad'].classList.remove('hidden');
      Config.showToast('🤖 已加入 20 個 AI 玩家 + 你自己！按左下角或鍵盤 A/B/C/D 即時走位！', 'success');
    }
  }

  function updateRoomDisplays() {
    els['host-room-pin'].textContent = roomPin;
    els['host-join-url'].textContent = joinUrl;
    els['stage-room-pin'].textContent = roomPin;
    els['modal-qr-pin'].textContent = roomPin;
    els['modal-qr-url'].textContent = joinUrl;

    QRCode.renderToCanvas(els['host-qr-canvas'], joinUrl);
    QRCode.renderToCanvas(els['modal-qr-canvas'], joinUrl);

    const isOnline = Network.getMode() === 'firebase';
    els['host-mode-badge'].textContent = isOnline ? '🌐 Firebase 跨裝置連線中' : '🤖 單機 AI 模擬模式';
    els['host-mode-badge'].classList.toggle('mode-online', isOnline);
    syncMuteButtons();
  }

  function syncMuteButtons() {
    const muted = AudioSFX.isMuted();
    els['btn-lobby-mute'].textContent = muted ? '🔇 已靜音' : '🔊 音效開';
    els['btn-stage-mute'].textContent = muted ? '🔇' : '🔊';
  }

  // =========================================================================
  // Lobby Events & Roster Rendering
  // =========================================================================
  function bindLobbyEvents(appCallbacks) {
    els['btn-host-back-home'].addEventListener('click', () => {
      AudioSFX.playClick();
      engine.stop();
      Network.disconnect();
      appCallbacks.showView('view-home');
    });

    els['btn-lobby-mute'].addEventListener('click', () => {
      AudioSFX.toggleMute();
      syncMuteButtons();
    });

    els['btn-copy-join-url'].addEventListener('click', () => {
      AudioSFX.playClick();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(joinUrl).then(() => {
          Config.showToast('✅ 已複製入房連結：' + joinUrl, 'success');
        }).catch(() => fallbackCopy(joinUrl));
      } else {
        fallbackCopy(joinUrl);
      }
    });

    els['btn-add-ai-5'].addEventListener('click', () => {
      AudioSFX.unlock();
      engine.addAIPlayers(5);
      Config.showToast('🤖 已新增 5 位 AI 玩家', 'success');
    });

    els['btn-add-ai-20'].addEventListener('click', () => {
      AudioSFX.unlock();
      engine.addAIPlayers(20);
      Config.showToast('🤖 已加入 20 位 AI 玩家！準備逼爆地板！', 'success');
    });

    els['btn-clear-ai'].addEventListener('click', () => {
      AudioSFX.playClick();
      engine.clearAIPlayers();
      Config.showToast('已清除所有 AI 玩家');
    });

    els['btn-open-player-tab'].addEventListener('click', () => {
      AudioSFX.playClick();
      global.open(joinUrl, '_blank');
    });

    els['btn-start-game'].addEventListener('click', () => {
      AudioSFX.unlock();
      if (deck.length === 0) {
        Config.showToast('請先新增至少 1 條題目，或載入內建趣味題庫！', 'error');
        return;
      }
      if (engine.getPlayersArray().length === 0) {
        // Auto-add 20 AI bots if host clicks start with 0 players so it never feels empty!
        engine.addAIPlayers(20);
        Config.showToast('未有真實玩家入場，自動為你加入 20 位 AI 玩家開戰！', 'warn');
      }
      launchStage();
    });
  }

  function renderLobbyRoster(playerArr) {
    els['lobby-player-count'].textContent = String(playerArr.length);
    const listEl = els['lobby-player-list'];
    listEl.innerHTML = '';

    if (playerArr.length === 0) {
      listEl.innerHTML = '<div class="empty-hint">等待同事掃碼入房，或按右上角加入 20 個 AI 玩家立即試玩！</div>';
      return;
    }

    playerArr.forEach((p) => {
      const chip = document.createElement('div');
      chip.className = 'player-chip' + (p.isAI ? ' is-ai' : '');

      const cv = document.createElement('canvas');
      cv.width = 30;
      cv.height = 30;
      Avatar.renderThumbnail(cv, p.avatar, p.isLeader);

      const span = document.createElement('span');
      span.className = 'player-chip-name';
      span.textContent = (p.isAI ? '🤖 ' : '') + p.name;
      span.title = p.name;

      chip.appendChild(cv);
      chip.appendChild(span);
      listEl.appendChild(chip);
    });
  }

  // =========================================================================
  // DIY Question Manager Events
  // =========================================================================
  function bindQuestionEvents() {
    // Tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioSFX.playClick();
        tabBtns.forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        const target = document.getElementById(btn.dataset.tab);
        if (target) target.classList.add('active');
      });
    });

    // Single Question Add/Edit Submit
    els['single-question-form'].addEventListener('submit', (e) => {
      e.preventDefault();
      AudioSFX.playClick();
      const ansRadio = document.querySelector('input[name="correctAns"]:checked');
      const item = Questions.sanitizeQuestion({
        q: els['input-q-text'].value,
        A: els['input-opt-a'].value,
        B: els['input-opt-b'].value,
        C: els['input-opt-c'].value,
        D: els['input-opt-d'].value,
        answer: ansRadio ? ansRadio.value : 'A'
      });
      if (!item) {
        Config.showToast('請完整填寫題目與 A/B/C/D 四個選項！', 'error');
        return;
      }

      const editIdx = parseInt(els['edit-q-index'].value, 10);
      if (editIdx >= 0 && editIdx < deck.length) {
        deck[editIdx] = item;
        Config.showToast('✅ 已更新第 ' + (editIdx + 1) + ' 題！', 'success');
      } else {
        deck.push(item);
        Config.showToast('✅ 已新增題目！目前共 ' + deck.length + ' 題', 'success');
      }
      resetSingleForm();
      Questions.saveDeck(deck);
      renderDeckList();
    });

    els['btn-cancel-edit'].addEventListener('click', () => {
      AudioSFX.playClick();
      resetSingleForm();
    });

    els['btn-clear-questions'].addEventListener('click', () => {
      AudioSFX.playClick();
      deck = [];
      Questions.saveDeck(deck);
      renderDeckList();
      Config.showToast('已清空目前題庫');
    });

    // Bulk import template copy & live preview
    els['btn-copy-template'].addEventListener('click', () => {
      AudioSFX.playClick();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(Questions.BULK_TEMPLATE).then(() => {
          Config.showToast('📋 已複製空白格式範本！可直接貼到 Excel 或記事本編輯', 'success');
        }).catch(() => fallbackCopy(Questions.BULK_TEMPLATE));
      } else {
        fallbackCopy(Questions.BULK_TEMPLATE);
      }
      if (!els['bulk-import-textarea'].value.trim()) {
        els['bulk-import-textarea'].value = Questions.BULK_TEMPLATE;
        updateBulkPreview();
      }
    });

    els['bulk-import-textarea'].addEventListener('input', updateBulkPreview);

    els['btn-bulk-append'].addEventListener('click', () => {
      AudioSFX.playClick();
      const parsed = Questions.parseBulkText(els['bulk-import-textarea'].value);
      if (parsed.length === 0) {
        Config.showToast('未能解析到有效題目，請檢查格式（需包含題目、A/B/C/D 及正確答案）', 'error');
        return;
      }
      deck = deck.concat(parsed);
      Questions.saveDeck(deck);
      renderDeckList();
      els['bulk-import-textarea'].value = '';
      updateBulkPreview();
      Config.showToast('⚡ 成功追加匯入 ' + parsed.length + ' 條題目！', 'success');
      switchToDeckTab();
    });

    els['btn-bulk-replace'].addEventListener('click', () => {
      AudioSFX.playClick();
      const parsed = Questions.parseBulkText(els['bulk-import-textarea'].value);
      if (parsed.length === 0) {
        Config.showToast('未能解析到有效題目，請檢查格式！', 'error');
        return;
      }
      deck = parsed;
      Questions.saveDeck(deck);
      renderDeckList();
      els['bulk-import-textarea'].value = '';
      updateBulkPreview();
      Config.showToast('⚡ 已取代並匯入 ' + parsed.length + ' 條題目！', 'success');
      switchToDeckTab();
    });
  }

  function switchToDeckTab() {
    const firstTab = document.querySelector('.tab-btn[data-tab="tab-deck"]');
    if (firstTab) firstTab.click();
  }

  function updateBulkPreview() {
    const parsed = Questions.parseBulkText(els['bulk-import-textarea'].value);
    if (parsed.length > 0) {
      els['bulk-preview-count'].textContent = '✅ 已成功解析 ' + parsed.length + ' 條有效題目！';
    } else {
      els['bulk-preview-count'].textContent = '尚未偵測到有效題目';
    }
  }

  function resetSingleForm() {
    els['edit-q-index'].value = '-1';
    els['input-q-text'].value = '';
    els['input-opt-a'].value = '';
    els['input-opt-b'].value = '';
    els['input-opt-c'].value = '';
    els['input-opt-d'].value = '';
    const radA = document.querySelector('input[name="correctAns"][value="A"]');
    if (radA) radA.checked = true;
    els['btn-submit-q'].textContent = '＋ 新增題目';
    els['btn-cancel-edit'].classList.add('hidden');
  }

  function renderDeckList() {
    els['question-count-badge'].textContent = String(deck.length);
    const listEl = els['question-deck-list'];
    listEl.innerHTML = '';

    if (deck.length === 0) {
      listEl.innerHTML = '<div class="empty-hint">目前未有題目！可直接在上方逐題輸入、批量貼上，或到「內建趣味題庫」一鍵載入。</div>';
      return;
    }

    deck.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'q-item';

      const main = document.createElement('div');
      main.className = 'q-item-main';

      const title = document.createElement('div');
      title.className = 'q-item-title';
      title.textContent = (idx + 1) + '. ' + item.q;
      main.appendChild(title);

      const opts = document.createElement('div');
      opts.className = 'q-item-opts';
      Config.ZONES.forEach((z) => {
        const pill = document.createElement('span');
        pill.className = 'q-opt-pill' + (item.answer === z ? ' is-correct' : '');
        pill.textContent = z + ': ' + item[z] + (item.answer === z ? ' ✓' : '');
        opts.appendChild(pill);
      });
      main.appendChild(opts);

      const actions = document.createElement('div');
      actions.className = 'q-item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-xs btn-white';
      editBtn.textContent = '編輯';
      editBtn.addEventListener('click', () => {
        els['edit-q-index'].value = String(idx);
        els['input-q-text'].value = item.q;
        els['input-opt-a'].value = item.A;
        els['input-opt-b'].value = item.B;
        els['input-opt-c'].value = item.C;
        els['input-opt-d'].value = item.D;
        const rad = document.querySelector('input[name="correctAns"][value="' + item.answer + '"]');
        if (rad) rad.checked = true;
        els['btn-submit-q'].textContent = '💾 儲存修改';
        els['btn-cancel-edit'].classList.remove('hidden');
        els['input-q-text'].focus();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-xs btn-danger-outline';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => {
        AudioSFX.playClick();
        deck.splice(idx, 1);
        Questions.saveDeck(deck);
        renderDeckList();
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      card.appendChild(main);
      card.appendChild(actions);
      listEl.appendChild(card);
    });
  }

  function renderPresetPacks() {
    const grid = els['preset-packs-grid'];
    grid.innerHTML = '';
    Questions.PRESET_PACKS.forEach((pack) => {
      const card = document.createElement('div');
      card.className = 'preset-card';
      card.innerHTML =
        '<h4>' + pack.title + ' (' + pack.questions.length + ' 題)</h4>' +
        '<p>' + pack.desc + '</p>';

      const acts = document.createElement('div');
      acts.className = 'preset-card-actions';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-xs btn-teal';
      loadBtn.textContent = '一鍵載入';
      loadBtn.addEventListener('click', () => {
        AudioSFX.playClick();
        deck = pack.questions.map((q) => Object.assign({}, q));
        Questions.saveDeck(deck);
        renderDeckList();
        Config.showToast('🎁 已載入「' + pack.title + '」(' + deck.length + ' 題)！', 'success');
        switchToDeckTab();
      });

      const appendBtn = document.createElement('button');
      appendBtn.type = 'button';
      appendBtn.className = 'btn btn-xs btn-white';
      appendBtn.textContent = '＋ 追加';
      appendBtn.addEventListener('click', () => {
        AudioSFX.playClick();
        deck = deck.concat(pack.questions.map((q) => Object.assign({}, q)));
        Questions.saveDeck(deck);
        renderDeckList();
        Config.showToast('＋ 已追加 ' + pack.questions.length + ' 題，共 ' + deck.length + ' 題！', 'success');
      });

      acts.appendChild(loadBtn);
      acts.appendChild(appendBtn);
      card.appendChild(acts);
      grid.appendChild(card);
    });
  }

  // =========================================================================
  // Live Big-Screen Stage Events & HUD Updates
  // =========================================================================
  function launchStage() {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById('view-host-stage').classList.add('active');
    els['stage-podium-overlay'].classList.add('hidden');
    els['stage-result-banner'].classList.add('hidden');
    els['stage-options-strip'].classList.remove('hidden');

    const readSec = parseInt(els['setting-read-sec'].value, 10) || 5;
    const runSec = parseInt(els['setting-run-sec'].value, 10) || 5;
    const manualNext = !els['setting-next-mode'] || els['setting-next-mode'].value !== 'auto';

    engine.resize();
    engine.startLoop();
    engine.startGame(deck, { readSec, runSec, manualNext });
  }

  function ensureLocalDemoPlayer() {
    if (!localDemoPlayerId) {
      localDemoPlayerId = 'local_hero';
      engine.upsertPlayer(localDemoPlayerId, {
        name: '我(親自參戰)',
        avatar: Avatar.encode(0, 6, 2), // Peach pink + mini crown + star eyes
        isAI: false,
        isLocalDemo: true
      });
    }
    return localDemoPlayerId;
  }

  function bindStageEvents(appCallbacks) {
    els['btn-stage-exit'].addEventListener('click', () => {
      AudioSFX.playClick();
      engine.stop();
      els['host-mini-pad'].classList.add('hidden');
      Network.hostBroadcastState({ phase: 'lobby' });
      appCallbacks.showView('view-host-lobby');
    });

    els['btn-stage-mute'].addEventListener('click', () => {
      AudioSFX.toggleMute();
      syncMuteButtons();
    });

    const goNextRound = () => {
      AudioSFX.playClick();
      engine.nextRound();
    };
    els['btn-stage-next'].addEventListener('click', goNextRound);
    if (els['btn-result-next']) {
      els['btn-result-next'].addEventListener('click', goNextRound);
    }
    global.addEventListener('keydown', (e) => {
      if (!document.getElementById('view-host-stage').classList.contains('active')) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        if (!els['btn-stage-next'].classList.contains('hidden')) {
          e.preventDefault();
          goNextRound();
        }
      }
    });

    els['btn-stage-qr-toggle'].addEventListener('click', () => {
      AudioSFX.playClick();
      els['modal-stage-qr'].classList.remove('hidden');
    });

    els['btn-close-stage-qr'].addEventListener('click', () => {
      els['modal-stage-qr'].classList.add('hidden');
    });

    // Solo Mini Phone Pad (lets a single user jump right into the chaos!)
    els['btn-toggle-mini-pad'].addEventListener('click', () => {
      AudioSFX.unlock();
      ensureLocalDemoPlayer();
      els['host-mini-pad'].classList.toggle('hidden');
      if (!els['host-mini-pad'].classList.contains('hidden')) {
        Config.showToast('📱 已加入「我(親自參戰)」！衝刺階段按 A/B/C/D 或鍵盤即可走位', 'success');
      }
    });

    els['btn-close-mini-pad'].addEventListener('click', () => {
      els['host-mini-pad'].classList.add('hidden');
    });

    document.querySelectorAll('.mini-pad-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        triggerMiniPadZone(btn.dataset.zone);
      });
    });

    // Keyboard shortcuts A/B/C/D for mini pad!
    global.addEventListener('keydown', (e) => {
      if (els['host-mini-pad'].classList.contains('hidden')) return;
      if (!document.getElementById('view-host-stage').classList.contains('active')) return;
      const key = e.key.toUpperCase();
      if (Config.ZONES.includes(key)) {
        triggerMiniPadZone(key);
      }
    });

    // Podium buttons
    els['btn-play-again'].addEventListener('click', () => {
      AudioSFX.playClick();
      launchStage();
    });

    els['btn-podium-lobby'].addEventListener('click', () => {
      AudioSFX.playClick();
      engine.stop();
      Network.hostBroadcastState({ phase: 'lobby' });
      appCallbacks.showView('view-host-lobby');
    });
  }

  function triggerMiniPadZone(zone) {
    if (engine.getPhase() !== 'running') {
      els['mini-pad-status'].textContent = '🔒 地板鎖定中，等衝刺開始！';
      return;
    }
    const id = ensureLocalDemoPlayer();
    engine.setPlayerTarget(id, zone);
    document.querySelectorAll('.mini-pad-btn').forEach((b) => {
      b.classList.toggle('is-selected', b.dataset.zone === zone);
    });
    els['mini-pad-status'].textContent = '🏃 衝向 ' + zone + ' 區地板！可隨時反悔';
  }

  function handleLiveCounts(counts) {
    const now = performance.now();
    if (now - lastCountUpdate < 140) return;
    lastCountUpdate = now;
    els['stage-opt-count-a'].textContent = counts.A + '人';
    els['stage-opt-count-b'].textContent = counts.B + '人';
    els['stage-opt-count-c'].textContent = counts.C + '人';
    els['stage-opt-count-d'].textContent = counts.D + '人';
  }

  function handleEngineState(st) {
    // Broadcast compact state to connected Firebase / BroadcastChannel phones!
    Network.hostBroadcastState({
      phase: st.phase,
      qIndex: st.qIndex,
      qTotal: st.qTotal,
      timer: st.timer,
      question: st.question || null,
      correctAnswer: st.correctAnswer,
      explain: st.phase === 'collapse' && st.roundSummary ? (st.roundSummary.explain || '') : '',
      scores: st.scores,
      leaders: st.leaders
    });

    // Update top question progress
    if (st.phase !== 'podium') {
      els['stage-q-progress'].textContent = '第 ' + (st.qIndex + 1) + ' / ' + st.qTotal + ' 題';
    } else {
      els['stage-q-progress'].textContent = '🎉 比賽結束';
    }

    // Update Question & Options
    if (st.question) {
      els['stage-question-text'].textContent = st.question.q;
      els['stage-opt-text-a'].textContent = st.question.A;
      els['stage-opt-text-b'].textContent = st.question.B;
      els['stage-opt-text-c'].textContent = st.question.C;
      els['stage-opt-text-d'].textContent = st.question.D;
    }

    // Update counts
    if (st.counts) {
      els['stage-opt-count-a'].textContent = st.counts.A + '人';
      els['stage-opt-count-b'].textContent = st.counts.B + '人';
      els['stage-opt-count-c'].textContent = st.counts.C + '人';
      els['stage-opt-count-d'].textContent = st.counts.D + '人';
    }

    // Phase Banner & Timer Orb
    const banner = els['stage-phase-banner'];
    const orb = els['stage-timer-orb'];
    banner.className = 'phase-badge';
    orb.classList.remove('timer-urgent');
    els['btn-stage-next'].classList.add('hidden');

    document.querySelectorAll('.stage-opt-card').forEach((c) => {
      c.classList.remove('is-wrong-reveal', 'is-correct-reveal');
    });

    if (st.phase === 'reading') {
      banner.classList.add('phase-reading');
      banner.textContent = '📖 階段一：純閱讀時間（地板鎖定，先睇清楚題目！）';
      els['stage-timer-value'].textContent = String(st.timer);
      els['stage-result-banner'].classList.add('hidden');
      els['mini-pad-status'].textContent = '📖 睇題目中（地板鎖定）';
      document.querySelectorAll('.mini-pad-btn').forEach((b) => b.classList.remove('is-selected'));
    } else if (st.phase === 'running') {
      banner.classList.add('phase-running');
      banner.textContent = '🏃 階段二：自由衝刺！隨時可反悔轉區！';
      els['stage-timer-value'].textContent = String(st.timer);
      if (st.timer <= 3) orb.classList.add('timer-urgent');
      els['mini-pad-status'].textContent = '⚡ 快撳 A/B/C/D 走位！';
    } else if (st.phase === 'warning') {
      banner.classList.add('phase-collapse');
      banner.textContent = '⚠️ 時間到！錯誤地板出現紅色裂紋...';
      els['stage-timer-value'].textContent = '0';
      orb.classList.add('timer-urgent');
      els['mini-pad-status'].textContent = '⚠️ 時間到！鎖定地板！';
    } else if (st.phase === 'collapse') {
      banner.classList.add('phase-collapse');
      banner.textContent = '💥 階段三：地板塌陷結算！';
      els['stage-timer-value'].textContent = '✓';
      els['btn-stage-next'].classList.remove('hidden');

      document.querySelectorAll('.stage-opt-card').forEach((c) => {
        if (c.dataset.zone === st.correctAnswer) c.classList.add('is-correct-reveal');
        else c.classList.add('is-wrong-reveal');
      });

      if (st.roundSummary) {
        const s = st.roundSummary;
        els['stage-result-title'].textContent =
          '✅ 正確答案：' + s.correctAnswer + '（' + s.correctOptionText + '）';
        els['stage-result-sub'].textContent =
          s.winnerCount +
          ' 人過關（+' +
          s.totalGain +
          ' 分' +
          (s.underdogBonus > 0 ? '，含 🔥 冷門加成 +' + s.underdogBonus : '') +
          '）｜' +
          s.loserCount +
          ' 人跌落街！';
        if (els['stage-result-explain']) {
          if (s.explain) {
            els['stage-result-explain'].textContent = '💡 ' + s.explain;
            els['stage-result-explain'].classList.remove('hidden');
          } else {
            els['stage-result-explain'].classList.add('hidden');
          }
        }
        if (els['btn-result-next']) {
          const isLast = st.qIndex + 1 >= st.qTotal;
          els['btn-result-next'].textContent = isLast ? '🏆 查看最終頒獎台（空白鍵） →' : '下一題（空白鍵） →';
          els['btn-result-next'].classList.remove('hidden');
        }
        els['stage-result-banner'].classList.remove('hidden');
      }
    } else if (st.phase === 'podium') {
      banner.classList.add('phase-podium');
      banner.textContent = '🏆 派對大結局！頒獎典禮！';
      els['stage-question-text'].textContent = '地板大作戰 最終頒獎台';
      els['stage-timer-value'].textContent = '👑';
      els['stage-result-banner'].classList.add('hidden');
      els['stage-options-strip'].classList.add('hidden');
      renderPodiumOverlay(st.leaderboard || [], st.podiumRank1 || []);
    }

    // Update Floating Top-Right Leaderboard
    renderStageLeaderboard(st.leaderboard || []);
  }

  function renderStageLeaderboard(lb) {
    const list = els['stage-lb-list'];
    list.innerHTML = '';
    const top = lb.slice(0, 6);
    top.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = 'lb-row' + (p.isLeader ? ' is-leader' : '');

      const rank = document.createElement('span');
      rank.className = 'lb-rank';
      rank.textContent = p.isLeader ? '👑' : String(idx + 1);

      const name = document.createElement('span');
      name.className = 'lb-name';
      name.textContent = p.name;

      const size = document.createElement('span');
      size.className = 'lb-size';
      size.textContent = p.targetScale.toFixed(1) + 'x';

      const score = document.createElement('span');
      score.className = 'lb-score';
      score.textContent = String(p.score);

      li.appendChild(rank);
      li.appendChild(name);
      li.appendChild(size);
      li.appendChild(score);
      list.appendChild(li);
    });
  }

  function renderPodiumOverlay(lb, rank1) {
    els['stage-podium-overlay'].classList.remove('hidden');
    if (rank1.length > 1) {
      els['podium-winner-headline'].textContent =
        '🔥 ' + rank1.length + ' 位巨無霸並列冠軍逼爆頒獎台：' + rank1.map((p) => p.name).join('、');
    } else if (rank1.length === 1) {
      els['podium-winner-headline'].textContent =
        '👑 巨無霸總冠軍：' + rank1[0].name + '（' + rank1[0].score + ' 分｜體型 ' + rank1[0].targetScale.toFixed(1) + 'x）';
    } else {
      els['podium-winner-headline'].textContent = '派對結束！';
    }

    const strip = els['podium-full-ranking'];
    strip.innerHTML = '';
    lb.slice(0, 8).forEach((p, idx) => {
      const pill = document.createElement('span');
      pill.className = 'podium-rank-pill' + (p.isLeader ? ' rank-1' : '');
      pill.textContent = (p.isLeader ? '👑 ' : '#' + (idx + 1) + ' ') + p.name + ' · ' + p.score + '分';
      strip.appendChild(pill);
    });
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      Config.showToast('📋 已複製到剪貼簿！', 'success');
    } catch (_) {
      Config.showToast('請手動複製內容', 'warn');
    }
    ta.remove();
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.HostUI = {
    init,
    openNewRoom,
    updateRoomDisplays
  };
})(window);
