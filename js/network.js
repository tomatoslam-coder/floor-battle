/**
 * 地板大作戰 — Dual-Mode Network Transport
 * 1) Firebase Realtime Database mode (when firebaseConfig is configured):
 *    All room data strictly isolated under `/rooms/{roomId}/`:
 *      - `/rooms/{roomId}/meta`    (createdAt, hostActive, readSec, runSec)
 *      - `/rooms/{roomId}/state`   (phase, qIndex, qTotal, timer, question, correctAnswer, scores, leaders)
 *      - `/rooms/{roomId}/players/{playerId}` -> ONLY `{ name, avatar: "c-h-f", target: "A"|"B"|"C"|"D"|"", joinedAt }`
 * 2) Offline / Demo mode (zero backend required!):
 *    Uses BroadcastChannel so multiple tabs in the same browser can play together live,
 *    plus instant single-machine AI testing with 20 AI bots!
 */
(function (global) {
  'use strict';

  const Config = global.FloorBattle.Config;

  let fbApp = null;
  let fbDb = null;
  let activeMode = 'demo'; // 'firebase' | 'demo'

  // Active subscriptions for cleanup
  let activeRoomId = null;
  let activeRole = null; // 'host' | 'player'
  let activePlayerId = null;
  let bcChannel = null;
  let fbRefs = [];
  let localRoomState = null;

  function initFirebase(configObj) {
    if (!Config.isValidFirebaseConfig(configObj)) {
      fbDb = null;
      activeMode = 'demo';
      return { ok: false, mode: 'demo', reason: '未填寫 Firebase 設定，啟用單機 AI 模擬模式' };
    }
    if (typeof global.firebase === 'undefined' || !global.firebase.database) {
      fbDb = null;
      activeMode = 'demo';
      return { ok: false, mode: 'demo', reason: 'Firebase SDK 未載入（離線環境），切換單機模式' };
    }

    try {
      const appName = 'floor-battle-app-' + Date.now();
      fbApp = global.firebase.initializeApp(configObj, appName);
      fbDb = fbApp.database();
      activeMode = 'firebase';
      return { ok: true, mode: 'firebase' };
    } catch (err) {
      console.error('Firebase init failed:', err);
      fbDb = null;
      activeMode = 'demo';
      return { ok: false, mode: 'demo', reason: 'Firebase 設定格式錯誤：' + err.message };
    }
  }

  function getMode() {
    return activeMode;
  }

  function generateRoomPin() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function generatePlayerId() {
    return 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function disconnect() {
    fbRefs.forEach(({ ref, event, fn }) => {
      try {
        ref.off(event, fn);
      } catch (_) {}
    });
    fbRefs = [];

    if (activeMode === 'firebase' && fbDb && activeRoomId && activeRole === 'player' && activePlayerId) {
      try {
        fbDb.ref('rooms/' + activeRoomId + '/players/' + activePlayerId).remove();
      } catch (_) {}
    }

    if (bcChannel) {
      try {
        if (activeRole === 'player' && activePlayerId) {
          bcChannel.postMessage({ type: 'player_leave', playerId: activePlayerId });
        }
        bcChannel.close();
      } catch (_) {}
      bcChannel = null;
    }

    activeRoomId = null;
    activeRole = null;
    activePlayerId = null;
    localRoomState = null;
  }

  // =========================================================================
  // HOST API
  // =========================================================================
  async function hostCreateRoom(roomId, callbacks) {
    disconnect();
    activeRoomId = roomId;
    activeRole = 'host';
    localRoomState = {
      phase: 'lobby',
      qIndex: 0,
      qTotal: 0,
      timer: 0,
      correctAnswer: '',
      scores: {},
      leaders: []
    };

    if (activeMode === 'firebase' && fbDb) {
      const roomRef = fbDb.ref('rooms/' + roomId);
      await roomRef.set({
        meta: {
          createdAt: Date.now(),
          hostActive: true
        },
        state: localRoomState
      });

      const playersRef = fbDb.ref('rooms/' + roomId + '/players');
      const onChildAdded = (snap) => {
        if (callbacks.onPlayerJoin) callbacks.onPlayerJoin(snap.key, snap.val());
      };
      const onChildChanged = (snap) => {
        if (callbacks.onPlayerUpdate) callbacks.onPlayerUpdate(snap.key, snap.val());
      };
      const onChildRemoved = (snap) => {
        if (callbacks.onPlayerLeave) callbacks.onPlayerLeave(snap.key);
      };

      playersRef.on('child_added', onChildAdded);
      playersRef.on('child_changed', onChildChanged);
      playersRef.on('child_removed', onChildRemoved);
      fbRefs.push(
        { ref: playersRef, event: 'child_added', fn: onChildAdded },
        { ref: playersRef, event: 'child_changed', fn: onChildChanged },
        { ref: playersRef, event: 'child_removed', fn: onChildRemoved }
      );
    } else if (typeof BroadcastChannel !== 'undefined') {
      // Offline multi-tab live sync via BroadcastChannel!
      bcChannel = new BroadcastChannel('floor_battle_room_' + roomId);
      bcChannel.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || !msg.type) return;
        if (msg.type === 'ping_room') {
          bcChannel.postMessage({ type: 'room_alive', roomId, state: localRoomState });
        } else if (msg.type === 'player_join') {
          if (callbacks.onPlayerJoin) callbacks.onPlayerJoin(msg.playerId, msg.payload);
          bcChannel.postMessage({ type: 'state_update', state: localRoomState });
        } else if (msg.type === 'player_target') {
          if (callbacks.onPlayerUpdate) {
            callbacks.onPlayerUpdate(msg.playerId, { target: msg.target, _partial: true });
          }
        } else if (msg.type === 'player_leave') {
          if (callbacks.onPlayerLeave) callbacks.onPlayerLeave(msg.playerId);
        }
      };
    }

    return roomId;
  }

  function hostBroadcastState(statePatch) {
    localRoomState = Object.assign({}, localRoomState || {}, statePatch, { updatedAt: Date.now() });
    if (activeMode === 'firebase' && fbDb && activeRoomId) {
      fbDb.ref('rooms/' + activeRoomId + '/state').set(localRoomState).catch(() => {});
    } else if (bcChannel) {
      bcChannel.postMessage({ type: 'state_update', state: localRoomState });
    }
  }

  // =========================================================================
  // PLAYER API (Ultra-lightweight: only writes avatar code & target zone!)
  // =========================================================================
  async function playerJoinRoom(roomId, playerProfile, callbacks) {
    disconnect();
    activeRoomId = roomId;
    activeRole = 'player';
    activePlayerId = generatePlayerId();

    // Minimal payload: avatar is compact string "c-h-f", target is "" initially
    const payload = {
      name: playerProfile.name,
      avatar: playerProfile.avatar,
      target: '',
      joinedAt: Date.now()
    };

    if (activeMode === 'firebase' && fbDb) {
      const metaSnap = await fbDb.ref('rooms/' + roomId + '/meta').once('value');
      if (!metaSnap.exists()) {
        disconnect();
        throw new Error('找不到房間 ' + roomId + '，請確認大螢幕上的 4 位房號！');
      }

      const playerRef = fbDb.ref('rooms/' + roomId + '/players/' + activePlayerId);
      await playerRef.set(payload);
      try {
        playerRef.onDisconnect().remove();
      } catch (_) {}

      const stateRef = fbDb.ref('rooms/' + roomId + '/state');
      const onState = (snap) => {
        if (snap.exists() && callbacks.onStateUpdate) {
          callbacks.onStateUpdate(snap.val());
        }
      };
      stateRef.on('value', onState);
      fbRefs.push({ ref: stateRef, event: 'value', fn: onState });
      return { playerId: activePlayerId, mode: 'firebase' };
    }

    // Offline BroadcastChannel mode (connects to Host tab in same browser!)
    if (typeof BroadcastChannel === 'undefined') {
      disconnect();
      throw new Error('瀏覽器不支援本機分頁同步，請設定 Firebase 以跨裝置連線。');
    }

    return new Promise((resolve, reject) => {
      bcChannel = new BroadcastChannel('floor_battle_room_' + roomId);
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          disconnect();
          reject(
            new Error(
              '單機模式找不到房號 ' +
                roomId +
                '（請先在同一瀏覽器另一個分頁開新房，或設定 Firebase 進行跨手機連線）'
            )
          );
        }
      }, 900);

      bcChannel.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || !msg.type) return;
        if (msg.type === 'room_alive' && !settled) {
          settled = true;
          clearTimeout(timer);
          bcChannel.postMessage({ type: 'player_join', playerId: activePlayerId, payload });
          if (msg.state && callbacks.onStateUpdate) callbacks.onStateUpdate(msg.state);
          resolve({ playerId: activePlayerId, mode: 'demo' });
        } else if (msg.type === 'state_update' && callbacks.onStateUpdate) {
          callbacks.onStateUpdate(msg.state);
        }
      };

      bcChannel.postMessage({ type: 'ping_room', roomId });
    });
  }

  function playerSendTarget(zone) {
    if (activeRole !== 'player' || !activeRoomId || !activePlayerId) return;
    if (activeMode === 'firebase' && fbDb) {
      // Ultra-lightweight single-field write!
      fbDb
        .ref('rooms/' + activeRoomId + '/players/' + activePlayerId + '/target')
        .set(zone)
        .catch(() => {});
    } else if (bcChannel) {
      bcChannel.postMessage({
        type: 'player_target',
        playerId: activePlayerId,
        target: zone
      });
    }
  }

  function getActivePlayerId() {
    return activePlayerId;
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.Network = {
    initFirebase,
    getMode,
    generateRoomPin,
    hostCreateRoom,
    hostBroadcastState,
    playerJoinRoom,
    playerSendTarget,
    getActivePlayerId,
    disconnect
  };
})(window);
