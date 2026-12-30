/**
 * 地板大作戰 Floor Battle — Global Config & Firebase Paste Zone
 *
 * 【如何啟用跨裝置即時多人同步？】
 * 方法 A（推薦給不懂寫程式的同事）：直接打開網頁，按右上角「⚙️ Firebase 設定」貼上 firebaseConfig 即可！
 * 方法 B（部署到 GitHub Pages 給全公司共用）：直接把你的 firebaseConfig 貼在下方 DEFAULT_FIREBASE_CONFIG 內。
 */
(function (global) {
  'use strict';

  const FB_STORAGE_KEY = 'floor_battle_firebase_config_v1';

  // =========================================================================
  // 👇 Firebase Realtime Database 設定貼上區（留空則預設啟用「單機 AI 模擬模式」）
  // =========================================================================
  const DEFAULT_FIREBASE_CONFIG = {// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyC-eYS4mbTBPqRBXFW6C-wJAlIBHhqWgGo",
  authDomain: "floor-battle.firebaseapp.com",
  databaseURL: "https://floor-battle-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "floor-battle",
  storageBucket: "floor-battle.firebasestorage.app",
  messagingSenderId: "28034019177",
  appId: "1:28034019177:web:cdf93be37cfb60f6a8d7f8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
  };
  // =========================================================================

  const ZONES = ['A', 'B', 'C', 'D'];

  const ZONE_META = {
    A: { label: 'A', name: '藍色地板', color: '#2F9BFF', dark: '#1668C4', light: '#66B8FF', text: '#FFFFFF' },
    B: { label: 'B', name: '綠色地板', color: '#2ECC71', dark: '#1B8F4B', light: '#63E29A', text: '#FFFFFF' },
    C: { label: 'C', name: '黃色地板', color: '#FFD43B', dark: '#C89200', light: '#FFE57F', text: '#182235' },
    D: { label: 'D', name: '紅色地板', color: '#FF5964', dark: '#BE2532', light: '#FF8A92', text: '#FFFFFF' }
  };

  function isValidFirebaseConfig(cfg) {
    return Boolean(
      cfg &&
      typeof cfg === 'object' &&
      typeof cfg.apiKey === 'string' && cfg.apiKey.trim().length > 5 &&
      typeof cfg.databaseURL === 'string' && cfg.databaseURL.trim().startsWith('http')
    );
  }

  /**
   * Parses either strict JSON or raw JS snippet copied directly from Firebase Console
   * (e.g. `const firebaseConfig = { apiKey: "...", databaseURL: "..." };`).
   */
  function parseFirebaseSnippet(rawText) {
    if (!rawText || !rawText.trim()) return null;
    let text = rawText.trim();

    // Extract object body if user pasted full snippet
    const startIdx = text.indexOf('{');
    const endIdx = text.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      text = text.slice(startIdx, endIdx + 1);
    }

    // Try JSON directly first
    try {
      const parsed = JSON.parse(text);
      if (isValidFirebaseConfig(parsed)) return parsed;
    } catch (_) {
      // Fallback: normalize JS object literal keys & single quotes
    }

    try {
      const normalized = text
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '$1')
        .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
        .replace(/'([^']*)'/g, '"$1"')
        .replace(/,\s*}/g, '}');
      const parsed = JSON.parse(normalized);
      if (isValidFirebaseConfig(parsed)) return parsed;
    } catch (_) {
      return null;
    }
    return null;
  }

  function loadFirebaseConfig() {
    try {
      const saved = localStorage.getItem(FB_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (isValidFirebaseConfig(parsed)) return parsed;
      }
    } catch (_) {
      // Ignore storage errors
    }
    return isValidFirebaseConfig(DEFAULT_FIREBASE_CONFIG) ? DEFAULT_FIREBASE_CONFIG : null;
  }

  function saveFirebaseConfig(cfg) {
    if (!cfg) {
      localStorage.removeItem(FB_STORAGE_KEY);
      return;
    }
    localStorage.setItem(FB_STORAGE_KEY, JSON.stringify(cfg));
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast-' + type : '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-8px)';
      setTimeout(() => el.remove(), 260);
    }, 2700);
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.Config = {
    ZONES,
    ZONE_META,
    DEFAULT_FIREBASE_CONFIG,
    isValidFirebaseConfig,
    parseFirebaseSnippet,
    loadFirebaseConfig,
    saveFirebaseConfig,
    showToast
  };
})(window);
