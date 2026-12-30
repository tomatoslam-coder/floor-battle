/**
 * 地板大作戰 — Kenney Cube Pets 3.0 Avatar System
 * 16 Cube Pets × 9 Hats/Accessories × 6 Ground Auras = 864 unique combinations!
 * Serialized over Firebase as a tiny compact code string: "pet-hat-aura" (e.g. "0-6-2").
 */
(function (global) {
  'use strict';

  const PETS = [
    { id: 0,  key: 'panda',    name: '熊貓',   src: 'assets/pets/animal-panda.png',    body: '#F8FAFC' },
    { id: 1,  key: 'bunny',    name: '兔仔',   src: 'assets/pets/animal-bunny.png',    body: '#FDBA74' },
    { id: 2,  key: 'pig',      name: '豬仔',   src: 'assets/pets/animal-pig.png',      body: '#F472B6' },
    { id: 3,  key: 'cow',      name: '乳牛',   src: 'assets/pets/animal-cow.png',      body: '#E2E8F0' },
    { id: 4,  key: 'dragon',   name: '小飛龍', src: 'assets/pets/animal-dragon.png',   body: '#34D399' },
    { id: 5,  key: 'unicorn',  name: '獨角獸', src: 'assets/pets/animal-unicorn.png',  body: '#E9D5FF' },
    { id: 6,  key: 'hamster',  name: '倉鼠',   src: 'assets/pets/animal-hamster.png',  body: '#FCD34D' },
    { id: 7,  key: 'elephant', name: '大象',   src: 'assets/pets/animal-elephant.png', body: '#94A3B8' },
    { id: 8,  key: 'monkey',   name: '馬騮',   src: 'assets/pets/animal-monkey.png',   body: '#D97742' },
    { id: 9,  key: 'bee',      name: '蜜蜂',   src: 'assets/pets/animal-bee.png',      body: '#FACC15' },
    { id: 10, key: 'deer',     name: '梅花鹿', src: 'assets/pets/animal-deer.png',     body: '#EA580C' },
    { id: 11, key: 'parrot',   name: '鸚鵡',   src: 'assets/pets/animal-parrot.png',   body: '#EF4444' },
    { id: 12, key: 'fish',     name: '小丑魚', src: 'assets/pets/animal-fish.png',     body: '#FB923C' },
    { id: 13, key: 'squirrel', name: '松鼠',   src: 'assets/pets/animal-squirrel.png', body: '#F97316' },
    { id: 14, key: 'goat',     name: '山羊',   src: 'assets/pets/animal-goat.png',     body: '#CBD5E1' },
    { id: 15, key: 'platypus', name: '鴨嘴獸', src: 'assets/pets/animal-platypus.png', body: '#B45309' }
  ];

  // Alias COLORS -> PETS for 100% backward compatibility with existing callers
  const COLORS = PETS;

  const HATS = [
    { id: 0, name: '無頭飾' },
    { id: 1, name: '小呆毛' },
    { id: 2, name: '可愛貓耳' },
    { id: 3, name: '鴨舌帽' },
    { id: 4, name: '圓眼鏡' },
    { id: 5, name: '酷墨鏡' },
    { id: 6, name: '迷你皇冠' },
    { id: 7, name: '蝴蝶結' },
    { id: 8, name: '頭頂小草' }
  ];

  const FACES = [
    { id: 0, name: '簡約影', color: null },
    { id: 1, name: '天空環', color: '#38BDF8' },
    { id: 2, name: '薄荷環', color: '#34D399' },
    { id: 3, name: '蜜桃環', color: '#FF6FA5' },
    { id: 4, name: '香芋環', color: '#A78BFA' },
    { id: 5, name: '烈火環', color: '#FF5964' }
  ];

  // Preload all 16 Cube Pet PNG sprites
  const imageCache = new Map();
  const pendingThumbnails = [];

  function preloadImages() {
    if (typeof Image === 'undefined') return;
    PETS.forEach((pet) => {
      const img = new Image();
      img.onload = () => {
        // Refresh any static thumbnails drawn before image finished loading
        for (let i = pendingThumbnails.length - 1; i >= 0; i--) {
          const item = pendingThumbnails[i];
          if (item.petId === pet.id) {
            renderThumbnail(item.canvas, item.code, item.isLeader);
            pendingThumbnails.splice(i, 1);
          }
        }
      };
      img.src = pet.src;
      imageCache.set(pet.id, img);
    });
  }
  preloadImages();

  function clampInt(val, max) {
    if (!Number.isFinite(val) || val < 0) return 0;
    return val % max;
  }

  function encode(petIdx, hatIdx, auraIdx) {
    const c = clampInt(petIdx, PETS.length);
    const h = clampInt(hatIdx, HATS.length);
    const f = clampInt(auraIdx, FACES.length);
    return c + '-' + h + '-' + f;
  }

  function decode(code) {
    if (typeof code !== 'string') return { c: 0, h: 0, f: 0 };
    const parts = code.split('-').map((n) => parseInt(n, 10));
    return {
      c: clampInt(parts[0], PETS.length),
      h: clampInt(parts[1], HATS.length),
      f: clampInt(parts[2], FACES.length)
    };
  }

  function randomCode() {
    const c = Math.floor(Math.random() * PETS.length);
    const h = Math.floor(Math.random() * HATS.length);
    const f = Math.floor(Math.random() * FACES.length);
    return encode(c, h, f);
  }

  function drawHatAccessory(ctx, h, r, strokeW) {
    if (h === 0) return;
    ctx.save();
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = Math.max(1.6, strokeW * 0.85);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const topY = -r * 0.92;

    if (h === 1) {
      // 小呆毛
      ctx.beginPath();
      ctx.moveTo(0, topY + r * 0.08);
      ctx.quadraticCurveTo(r * 0.22, topY - r * 0.45, r * 0.45, topY - r * 0.15);
      ctx.stroke();
    } else if (h === 2) {
      // 可愛貓耳
      ctx.fillStyle = '#FF6FA5';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.16, topY + r * 0.12);
        ctx.lineTo(dir * r * 0.56, topY - r * 0.36);
        ctx.lineTo(dir * r * 0.66, topY + r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    } else if (h === 3) {
      // 鴨舌帽
      ctx.fillStyle = '#2F9BFF';
      ctx.beginPath();
      ctx.ellipse(0, topY + r * 0.05, r * 0.62, r * 0.28, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1668C4';
      ctx.beginPath();
      ctx.ellipse(r * 0.22, topY + r * 0.07, r * 0.58, r * 0.12, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (h === 4) {
      // 圓眼鏡 (positioned near cube pet eyes)
      ctx.strokeStyle = '#182235';
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = Math.max(1.8, r * 0.09);
      const ey = -r * 0.14;
      ctx.beginPath();
      ctx.arc(-r * 0.26, ey, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.24, ey, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.04, ey);
      ctx.lineTo(r * 0.02, ey);
      ctx.stroke();
    } else if (h === 5) {
      // 酷墨鏡
      ctx.fillStyle = '#182235';
      const ey = -r * 0.16;
      ctx.beginPath();
      ctx.roundRect(-r * 0.56, ey - r * 0.16, r * 0.5, r * 0.3, 4);
      ctx.roundRect(r * 0.04, ey - r * 0.16, r * 0.5, r * 0.3, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-r * 0.48, ey - r * 0.1, r * 0.16, r * 0.07);
      ctx.fillRect(r * 0.12, ey - r * 0.1, r * 0.16, r * 0.07);
    } else if (h === 6) {
      // 迷你皇冠
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, topY + r * 0.1);
      ctx.lineTo(-r * 0.5, topY - r * 0.34);
      ctx.lineTo(-r * 0.16, topY - r * 0.12);
      ctx.lineTo(0, topY - r * 0.44);
      ctx.lineTo(r * 0.16, topY - r * 0.12);
      ctx.lineTo(r * 0.5, topY - r * 0.34);
      ctx.lineTo(r * 0.42, topY + r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (h === 7) {
      // 蝴蝶結
      ctx.fillStyle = '#FF4D8D';
      ctx.beginPath();
      ctx.moveTo(0, topY);
      ctx.lineTo(-r * 0.44, topY - r * 0.24);
      ctx.lineTo(-r * 0.44, topY + r * 0.18);
      ctx.closePath();
      ctx.moveTo(0, topY);
      ctx.lineTo(r * 0.44, topY - r * 0.24);
      ctx.lineTo(r * 0.44, topY + r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, topY - r * 0.02, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (h === 8) {
      // 頭頂小草
      ctx.beginPath();
      ctx.moveTo(0, topY + r * 0.08);
      ctx.lineTo(0, topY - r * 0.34);
      ctx.stroke();
      ctx.fillStyle = '#2ECC71';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, topY - r * 0.32, r * 0.22, r * 0.12, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 0.2, topY - r * 0.32, r * 0.22, r * 0.12, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawLeaderCrown(ctx, r, walkPhase) {
    const floatY = -r * 1.48 + Math.sin(walkPhase * 1.2) * r * 0.08;
    ctx.save();
    ctx.translate(0, floatY);
    ctx.fillStyle = '#FFC700';
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(-r * 0.56, r * 0.22);
    ctx.lineTo(-r * 0.66, -r * 0.28);
    ctx.lineTo(-r * 0.22, 0);
    ctx.lineTo(0, -r * 0.42);
    ctx.lineTo(r * 0.22, 0);
    ctx.lineTo(r * 0.66, -r * 0.28);
    ctx.lineTo(r * 0.56, r * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ruby gem in center
    ctx.fillStyle = '#FF4D8D';
    ctx.beginPath();
    ctx.arc(0, r * 0.04, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws a bouncy Kenney Cube Pet character at (x, y) where (x, y) is ground contact center.
   */
  function drawBean(ctx, x, y, avatarCode, opts) {
    const o = opts || {};
    const { c, h, f } = decode(avatarCode);
    const pet = PETS[c];
    const aura = FACES[f];
    const r = o.radius || 20;
    const walk = o.walkPhase || 0;
    const moving = Boolean(o.moving);
    const state = o.state || 'idle';
    const jumpZ = o.jumpZ || 0;
    const isLeader = Boolean(o.isLeader);
    const tilt = o.tilt || 0;
    const facing = o.facing === -1 ? -1 : 1;
    const drawShadow = o.shadow !== false;

    const bob = moving
      ? Math.abs(Math.sin(walk)) * r * 0.3
      : state === 'cheer'
      ? Math.abs(Math.sin(walk * 1.5)) * r * 0.52
      : Math.sin(walk * 0.5) * r * 0.06;

    // Lively squash & stretch for bouncy toy movement
    let sx = 1;
    let sy = 1;
    if (moving) {
      const s = Math.sin(walk * 2) * 0.09;
      sx = 1 + s;
      sy = 1 - s;
    } else if (state === 'cheer') {
      const s = Math.sin(walk * 1.5) * 0.12;
      sx = 1 - s * 0.6;
      sy = 1 + s;
    } else if (state === 'panic') {
      sx = 1 + Math.sin(walk * 4) * 0.08;
      sy = 1 - Math.sin(walk * 4) * 0.08;
    }

    ctx.save();

    // Ground shadow
    if (drawShadow && state !== 'falling') {
      const shadowScale = Math.max(0.42, 1 - (jumpZ + bob) / (r * 4.5));
      ctx.fillStyle = 'rgba(24, 34, 53, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.14, r * 0.96 * shadowScale, r * 0.38 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Custom ground aura ring
    if (aura && aura.color && state !== 'falling') {
      ctx.save();
      ctx.strokeStyle = aura.color;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(2, r * 0.12);
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.14, r * 1.06, r * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Leader golden ground aura
    if (isLeader && state !== 'falling') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.95)';
      ctx.lineWidth = Math.max(2.5, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.14, r * 1.2, r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Move to sprite center
    const centerY = y - r * 0.95 - bob - jumpZ;
    ctx.translate(x, centerY);
    if (tilt) ctx.rotate(tilt);

    // Subtle waddle tilt while running
    if (moving && state !== 'falling') {
      ctx.rotate(Math.sin(walk) * 0.1);
    }

    ctx.scale(facing * sx, sy);

    const spriteSize = r * 2.45;
    const img = imageCache.get(pet.id);
    const strokeW = Math.max(1.8, r * 0.1);

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -spriteSize * 0.5, -spriteSize * 0.54, spriteSize, spriteSize);
    } else {
      // Clean fallback rounded cube while image loads
      ctx.fillStyle = pet.body;
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7, r * 0.35);
      ctx.fill();
      ctx.stroke();
    }

    // Overlay Hat / Accessory
    drawHatAccessory(ctx, h, r, strokeW);

    // Panic sweat drop
    if (state === 'panic' || state === 'falling') {
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#182235';
      ctx.lineWidth = Math.max(1.2, r * 0.06);
      ctx.beginPath();
      ctx.arc(r * 0.78, -r * 0.52, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Dizzy stars when bumped by a giant!
    if (state === 'dizzy') {
      ctx.fillStyle = '#FFD43B';
      for (let i = 0; i < 3; i++) {
        const a = walk * 2 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.72, -r * 1.05 + Math.sin(a) * r * 0.16, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Undo horizontal flip before drawing symmetric leader crown
    ctx.scale(facing, 1);
    if (isLeader) {
      drawLeaderCrown(ctx, r, walk);
    }

    ctx.restore();
  }

  function renderThumbnail(canvas, code, isLeader) {
    if (!canvas) return;
    const { c } = decode(code);
    const img = imageCache.get(c);
    if (img && (!img.complete || img.naturalWidth === 0)) {
      pendingThumbnails.push({ petId: c, canvas, code, isLeader: Boolean(isLeader) });
    }
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    drawBean(ctx, w * 0.5, h * 0.84, code, {
      radius: Math.min(w, h) * 0.28,
      walkPhase: 0,
      moving: false,
      isLeader: Boolean(isLeader),
      shadow: false
    });
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.Avatar = {
    PETS,
    COLORS,
    HATS,
    FACES,
    encode,
    decode,
    randomCode,
    drawBean,
    renderThumbnail
  };
})(window);
