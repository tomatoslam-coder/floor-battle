/**
 * 地板大作戰 — App Bootstrap, Home Mascot Showcase, URL ?room= Auto-Router & Firebase Config Modal
 */
(function (global) {
  'use strict';

  const Config = global.FloorBattle.Config;
  const AudioSFX = global.FloorBattle.Audio;
  const Avatar = global.FloorBattle.Avatar;
  const Network = global.FloorBattle.Network;
  const HostUI = global.FloorBattle.HostUI;
  const PlayerUI = global.FloorBattle.PlayerUI;

  function showView(viewId) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    const target = document.getElementById(viewId);
    if (target) target.classList.add('active');
  }

  function updateConnectionStatusUI() {
    const isOnline = Network.getMode() === 'firebase';
    const chip = document.getElementById('connection-status-chip');
    const txt = document.getElementById('connection-status-text');
    if (chip && txt) {
      chip.classList.toggle('status-online', isOnline);
      chip.classList.toggle('status-demo', !isOnline);
      txt.textContent = isOnline ? 'Firebase 即時多人已連線' : '單機 AI 模擬模式（免設定即玩）';
    }
    HostUI.updateRoomDisplays();
  }

  /**
   * Animated bouncing bean parade on the Home landing screen showing a giant crowned champion
   * alongside playful regular-sized paper-doll beans!
   */
  function initHomeMascotShowcase() {
    const cv = document.getElementById('home-mascot-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const beans = [
      { x: 92, code: '1-3-0', r: 22, leader: false, phase: 0.2 },
      { x: 175, code: '2-2-4', r: 25, leader: false, phase: 1.4 },
      { x: 260, code: '0-6-2', r: 38, leader: true, phase: 2.6 }, // Giant Champion in center!
      { x: 350, code: '3-5-3', r: 24, leader: false, phase: 3.9 },
      { x: 430, code: '5-8-1', r: 21, leader: false, phase: 5.1 }
    ];

    function loop() {
      if (document.getElementById('view-home').classList.contains('active')) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        beans.forEach((b) => {
          b.phase += 0.085;
          Avatar.drawBean(ctx, b.x, 126, b.code, {
            radius: b.r,
            walkPhase: b.phase,
            moving: true,
            state: b.leader ? 'cheer' : 'idle',
            isLeader: b.leader,
            shadow: true
          });
        });
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  function initFirebaseModal() {
    const modal = document.getElementById('modal-firebase');
    const input = document.getElementById('firebase-config-input');

    function openModal() {
      AudioSFX.playClick();
      const existing = Config.loadFirebaseConfig();
      input.value = existing ? JSON.stringify(existing, null, 2) : '';
      modal.classList.remove('hidden');
    }

    document.getElementById('btn-open-firebase').addEventListener('click', openModal);
    document.getElementById('btn-lobby-firebase').addEventListener('click', openModal);
    document.getElementById('btn-close-firebase').addEventListener('click', () => {
      modal.classList.add('hidden');
    });

    document.getElementById('btn-save-firebase').addEventListener('click', () => {
      const parsed = Config.parseFirebaseSnippet(input.value);
      if (!parsed) {
        Config.showToast('格式無效！請貼上包含 apiKey 與 databaseURL 的 firebaseConfig', 'error');
        return;
      }
      const res = Network.initFirebase(parsed);
      if (res.ok) {
        Config.saveFirebaseConfig(parsed);
        updateConnectionStatusUI();
        modal.classList.add('hidden');
        Config.showToast('🌐 Firebase Realtime Database 連線成功！', 'success');
      } else {
        Config.showToast(res.reason || '連線失敗', 'error');
      }
    });

    document.getElementById('btn-clear-firebase').addEventListener('click', () => {
      Config.saveFirebaseConfig(null);
      Network.initFirebase(null);
      updateConnectionStatusUI();
      modal.classList.add('hidden');
      Config.showToast('🤖 已切回單機 AI 模擬模式');
    });
  }

  function bootstrap() {
    // Initialize Firebase if configured (either in config.js or localStorage)
    const savedCfg = Config.loadFirebaseConfig();
    if (savedCfg) {
      Network.initFirebase(savedCfg);
    }

    const appCallbacks = { showView };
    HostUI.init(appCallbacks);
    PlayerUI.init(appCallbacks);
    initFirebaseModal();
    initHomeMascotShowcase();
    updateConnectionStatusUI();

    // Home role selection buttons
    document.getElementById('btn-choose-host').addEventListener('click', async () => {
      AudioSFX.unlock();
      AudioSFX.playClick();
      showView('view-host-lobby');
      await HostUI.openNewRoom({ autoDemoAI: false });
    });

    document.getElementById('btn-choose-player').addEventListener('click', () => {
      AudioSFX.unlock();
      AudioSFX.playClick();
      showView('view-player-join');
    });

    document.getElementById('btn-quick-demo').addEventListener('click', async () => {
      AudioSFX.unlock();
      AudioSFX.playClick();
      await HostUI.openNewRoom({ autoDemoAI: true });
    });

    // Auto-route if opened via QR Code URL (`?room=7319`)!
    const params = new URLSearchParams(global.location.search);
    const roomParam = params.get('room');
    if (roomParam && /^\d{4}$/.test(roomParam)) {
      PlayerUI.prefillPin(roomParam);
      showView('view-player-join');
      Config.showToast('📱 已自動帶入房號 ' + roomParam + '，設計好公仔即可加入！', 'success');
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
