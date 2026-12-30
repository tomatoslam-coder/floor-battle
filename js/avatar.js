/**
 * 地板大作戰 — Lightweight Paper-Doll Bean Avatar System
 * 8 Colors × 9 Hats/Accessories × 6 Faces = 432 unique combinations!
 * Serialized over Firebase as a tiny compact code string: "color-hat-face" (e.g. "2-4-1").
 */
(function (global) {
  'use strict';

  const COLORS = [
    { id: 0, name: '蜜桃粉', body: '#FF6FA5', shade: '#D9437D', belly: '#FFD1E3' },
    { id: 1, name: '天空藍', body: '#38BDF8', shade: '#0284C7', belly: '#CFEFFF' },
    { id: 2, name: '薄荷綠', body: '#34D399', shade: '#059669', belly: '#CCFBEF' },
    { id: 3, name: '奶油黃', body: '#FBBF24', shade: '#D97706', belly: '#FEF3C7' },
    { id: 4, name: '珊瑚橘', body: '#FB7185', shade: '#E11D48', belly: '#FFE4E6' },
    { id: 5, name: '芋香紫', body: '#A78BFA', shade: '#7C3AED', belly: '#EDE9FE' },
    { id: 6, name: '焦糖棕', body: '#D97742', shade: '#9A4A1C', belly: '#FDE6D8' },
    { id: 7, name: '雪白豆', body: '#F8FAFC', shade: '#CBD5E1', belly: '#E2E8F0' }
  ];

  const HATS = [
    { id: 0, name: '光溜溜' },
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
    { id: 0, name: '開心笑' },
    { id: 1, name: '豆豆眼' },
    { id: 2, name: '星星眼' },
    { id: 3, name: '挑眉拽' },
    { id: 4, name: '吐舌頭' },
    { id: 5, name: '驚訝嘴' }
  ];

  function encode(colorIdx, hatIdx, faceIdx) {
    const c = clampInt(colorIdx, COLORS.length);
    const h = clampInt(hatIdx, HATS.length);
    const f = clampInt(faceIdx, FACES.length);
    return c + '-' + h + '-' + f;
  }

  function decode(code) {
    if (typeof code !== 'string') return { c: 0, h: 1, f: 0 };
    const parts = code.split('-').map((n) => parseInt(n, 10));
    return {
      c: clampInt(parts[0], COLORS.length),
      h: clampInt(parts[1], HATS.length),
      f: clampInt(parts[2], FACES.length)
    };
  }

  function randomCode() {
    const c = Math.floor(Math.random() * COLORS.length);
    const h = Math.floor(Math.random() * HATS.length);
    const f = Math.floor(Math.random() * FACES.length);
    return encode(c, h, f);
  }

  function clampInt(val, max) {
    if (!Number.isFinite(val) || val < 0) return 0;
    return val % max;
  }

  /**
   * Draws a cute Fall Guys-style glossy bean character at (x, y) where (x, y) is the ground contact center.
   * Options:
   * - radius: base radius in px (default 20)
   * - walkPhase: radians for running leg/arm bounce
   * - moving: boolean
   * - jumpZ: vertical lift above ground
   * - state: 'idle' | 'run' | 'panic' | 'cheer' | 'dizzy'
   * - isLeader: boolean (draws glowing floating Golden Champion Crown!)
   * - facing: -1 or 1
   * - tilt: radians rotation (for falling/tumble or knockback)
   */
  function drawBean(ctx, x, y, avatarCode, opts) {
    const o = opts || {};
    const { c, h, f } = decode(avatarCode);
    const palette = COLORS[c];
    const r = o.radius || 20;
    const walk = o.walkPhase || 0;
    const moving = Boolean(o.moving);
    const state = o.state || 'idle';
    const jumpZ = o.jumpZ || 0;
    const isLeader = Boolean(o.isLeader);
    const tilt = o.tilt || 0;
    const drawShadow = o.shadow !== false;

    const bob = moving
      ? Math.abs(Math.sin(walk)) * r * 0.22
      : state === 'cheer'
        ? Math.abs(Math.sin(walk * 1.4)) * r * 0.45
        : Math.sin(walk * 0.5) * r * 0.05;

    ctx.save();

    // Ground shadow
    if (drawShadow && state !== 'falling') {
      const shadowScale = Math.max(0.45, 1 - jumpZ / (r * 5));
      ctx.fillStyle = 'rgba(24, 34, 53, 0.24)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.14, r * 0.92 * shadowScale, r * 0.36 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Leader golden ground aura
    if (isLeader && state !== 'falling') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.85)';
      ctx.lineWidth = Math.max(2, r * 0.12);
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.14, r * 1.12, r * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Move to bean torso center
    const bodyY = y - r * 0.95 - bob - jumpZ;
    ctx.translate(x, bodyY);
    if (tilt) ctx.rotate(tilt);

    const strokeW = Math.max(1.8, r * 0.11);
    const bodyW = r * 0.92;
    const bodyH = r * 1.12;

    // Feet
    const leftLeg = moving ? Math.sin(walk) * r * 0.24 : 0;
    const rightLeg = moving ? -Math.sin(walk) * r * 0.24 : 0;
    ctx.fillStyle = palette.shade;
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = strokeW;

    // Left foot
    ctx.beginPath();
    ctx.ellipse(-bodyW * 0.36, bodyH * 0.8 + leftLeg * 0.4, r * 0.28, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Right foot
    ctx.beginPath();
    ctx.ellipse(bodyW * 0.36, bodyH * 0.8 + rightLeg * 0.4, r * 0.28, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Arms (wave frantically in panic or cheer!)
    const armWave =
      state === 'panic' || state === 'falling'
        ? -1.15 + Math.sin(walk * 2.5) * 0.55
        : state === 'cheer'
          ? -1.25 + Math.sin(walk * 1.8) * 0.3
          : moving
            ? Math.sin(walk) * 0.45
            : 0.2;

    drawArm(ctx, -bodyW * 0.9, 0, -armWave - 0.5, r, palette.body, strokeW);
    drawArm(ctx, bodyW * 0.9, 0, armWave + 0.5, r, palette.body, strokeW);

    // Plump Bean Body (capsule/egg silhouette)
    ctx.fillStyle = palette.body;
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(-bodyW, 0);
    ctx.bezierCurveTo(-bodyW, -bodyH * 1.05, bodyW, -bodyH * 1.05, bodyW, 0);
    ctx.bezierCurveTo(bodyW, bodyH * 0.95, -bodyW, bodyH * 0.95, -bodyW, 0);
    ctx.closePath();
    ctx.fill();

    // Soft bottom belly shading inside clip
    ctx.save();
    ctx.clip();
    ctx.fillStyle = palette.shade;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.ellipse(0, bodyH * 0.82, bodyW * 1.15, bodyH * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute tummy patch
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = palette.belly;
    ctx.beginPath();
    ctx.ellipse(0, bodyH * 0.32, bodyW * 0.52, bodyH * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy inflatable highlight
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-bodyW * 0.4, -bodyH * 0.48, bodyW * 0.22, bodyH * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Re-stroke outline crisply
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(-bodyW, 0);
    ctx.bezierCurveTo(-bodyW, -bodyH * 1.05, bodyW, -bodyH * 1.05, bodyW, 0);
    ctx.bezierCurveTo(bodyW, bodyH * 0.95, -bodyW, bodyH * 0.95, -bodyW, 0);
    ctx.closePath();
    ctx.stroke();

    // Face Mask Oval (Fall Guys signature cream faceplate!)
    const faceY = -bodyH * 0.16;
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = Math.max(1.2, strokeW * 0.72);
    ctx.beginPath();
    ctx.ellipse(0, faceY, bodyW * 0.66, bodyH * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Facial Expression
    drawFace(ctx, 0, faceY, r, f, state);

    // Hat / Accessory
    drawHat(ctx, h, bodyW, bodyH, faceY, r, strokeW);

    // Dizzy Stars when knocked by a giant!
    if (state === 'dizzy') {
      const starT = walk * 1.6;
      for (let i = 0; i < 3; i++) {
        const ang = starT + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * r * 0.82;
        const sy = -bodyH * 1.15 + Math.sin(ang) * r * 0.2;
        drawMiniStar(ctx, sx, sy, r * 0.2, '#FFD43B');
      }
    }

    // Floating Golden Champion Crown for ALL tied #1 leaders!
    if (isLeader) {
      drawChampionCrown(ctx, 0, -bodyH * 1.25 - Math.sin(walk * 0.8) * r * 0.08, r * 0.78, strokeW);
    }

    ctx.restore();
  }

  function drawArm(ctx, ax, ay, angle, r, color, strokeW) {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = strokeW * 0.9;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.24, r * 0.19, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawFace(ctx, cx, cy, r, faceIdx, state) {
    const eyeX = r * 0.25;
    const eyeY = cy - r * 0.05;
    ctx.fillStyle = '#182235';
    ctx.strokeStyle = '#182235';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.4, r * 0.09);

    // Panic / falling overrides expression with hilarious screaming face!
    if (state === 'panic' || state === 'falling') {
      // Wide scared eyes
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-eyeX, eyeY - r * 0.03, r * 0.14, 0, Math.PI * 2);
      ctx.arc(eyeX, eyeY - r * 0.03, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#182235';
      ctx.beginPath();
      ctx.arc(-eyeX, eyeY - r * 0.03, r * 0.055, 0, Math.PI * 2);
      ctx.arc(eyeX, eyeY - r * 0.03, r * 0.055, 0, Math.PI * 2);
      ctx.fill();
      // Giant screaming mouth
      ctx.fillStyle = '#BE123C';
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.17, r * 0.16, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (state === 'dizzy') {
      // X_X eyes
      [-eyeX, eyeX].forEach((ex) => {
        const s = r * 0.09;
        ctx.beginPath();
        ctx.moveTo(ex - s, eyeY - s);
        ctx.lineTo(ex + s, eyeY + s);
        ctx.moveTo(ex + s, eyeY - s);
        ctx.lineTo(ex - s, eyeY + s);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.16, r * 0.1, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    // Rosy cheeks
    ctx.fillStyle = 'rgba(255, 105, 145, 0.38)';
    ctx.beginPath();
    ctx.ellipse(-eyeX * 1.4, cy + r * 0.1, r * 0.11, r * 0.06, 0, 0, Math.PI * 2);
    ctx.ellipse(eyeX * 1.4, cy + r * 0.1, r * 0.11, r * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#182235';

    switch (faceIdx) {
      case 0: // 開心笑
        ctx.beginPath();
        ctx.ellipse(-eyeX, eyeY, r * 0.075, r * 0.11, 0, 0, Math.PI * 2);
        ctx.ellipse(eyeX, eyeY, r * 0.075, r * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy + r * 0.08, r * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        break;
      case 1: // 豆豆眼
        ctx.beginPath();
        ctx.arc(-eyeX, eyeY, r * 0.07, 0, Math.PI * 2);
        ctx.arc(eyeX, eyeY, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.09, cy + r * 0.15);
        ctx.lineTo(cx + r * 0.09, cy + r * 0.15);
        ctx.stroke();
        break;
      case 2: // 星星眼
        drawMiniStar(ctx, -eyeX, eyeY, r * 0.13, '#F59E0B');
        drawMiniStar(ctx, eyeX, eyeY, r * 0.13, '#F59E0B');
        ctx.beginPath();
        ctx.arc(cx, cy + r * 0.08, r * 0.14, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        break;
      case 3: // 挑眉拽
        ctx.beginPath();
        ctx.arc(-eyeX, eyeY + r * 0.02, r * 0.07, 0, Math.PI * 2);
        ctx.arc(eyeX, eyeY + r * 0.02, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-eyeX - r * 0.1, eyeY - r * 0.1);
        ctx.lineTo(-eyeX + r * 0.1, eyeY - r * 0.05);
        ctx.moveTo(eyeX - r * 0.1, eyeY - r * 0.05);
        ctx.lineTo(eyeX + r * 0.1, eyeY - r * 0.13);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.11, cy + r * 0.16);
        ctx.quadraticCurveTo(cx + r * 0.02, cy + r * 0.2, cx + r * 0.13, cy + r * 0.1);
        ctx.stroke();
        break;
      case 4: // 吐舌頭
        ctx.beginPath();
        ctx.arc(-eyeX, eyeY, r * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(eyeX - r * 0.09, eyeY - r * 0.05);
        ctx.lineTo(eyeX + r * 0.08, eyeY);
        ctx.lineTo(eyeX - r * 0.09, eyeY + r * 0.05);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.13, cy + r * 0.12);
        ctx.lineTo(cx + r * 0.13, cy + r * 0.12);
        ctx.stroke();
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(cx + r * 0.04, cy + r * 0.17, r * 0.09, 0, Math.PI);
        ctx.fill();
        ctx.stroke();
        break;
      case 5: // 驚訝嘴
        ctx.beginPath();
        ctx.arc(-eyeX, eyeY, r * 0.08, 0, Math.PI * 2);
        ctx.arc(eyeX, eyeY, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.ellipse(cx, cy + r * 0.15, r * 0.09, r * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      default:
        break;
    }
  }

  function drawHat(ctx, hatIdx, bodyW, bodyH, faceY, r, strokeW) {
    ctx.save();
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = Math.max(1.4, strokeW * 0.85);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const topY = -bodyH * 0.82;

    switch (hatIdx) {
      case 1: // 小呆毛
        ctx.beginPath();
        ctx.moveTo(0, topY + r * 0.05);
        ctx.quadraticCurveTo(r * 0.35, topY - r * 0.55, r * 0.02, topY - r * 0.42);
        ctx.quadraticCurveTo(-r * 0.25, topY - r * 0.65, -r * 0.12, topY - r * 0.18);
        ctx.stroke();
        break;

      case 2: // 可愛貓耳
        [-1, 1].forEach((dir) => {
          ctx.fillStyle = '#182235';
          ctx.beginPath();
          ctx.moveTo(dir * bodyW * 0.22, topY + r * 0.08);
          ctx.lineTo(dir * bodyW * 0.68, topY - r * 0.42);
          ctx.lineTo(dir * bodyW * 0.78, topY + r * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FF9EC2';
          ctx.beginPath();
          ctx.moveTo(dir * bodyW * 0.34, topY + r * 0.07);
          ctx.lineTo(dir * bodyW * 0.62, topY - r * 0.24);
          ctx.lineTo(dir * bodyW * 0.68, topY + r * 0.16);
          ctx.closePath();
          ctx.fill();
        });
        break;

      case 3: // 鴨舌帽
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, topY + r * 0.14, bodyW * 0.72, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Brim
        ctx.fillStyle = '#1D4ED8';
        ctx.beginPath();
        ctx.ellipse(bodyW * 0.28, topY + r * 0.14, bodyW * 0.66, r * 0.15, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;

      case 4: // 圓眼鏡
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(-r * 0.26, faceY - r * 0.04, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.26, faceY - r * 0.04, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.06, faceY - r * 0.04);
        ctx.lineTo(r * 0.06, faceY - r * 0.04);
        ctx.stroke();
        break;

      case 5: // 酷墨鏡
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.roundRect(-r * 0.52, faceY - r * 0.2, r * 0.44, r * 0.28, r * 0.08);
        ctx.roundRect(r * 0.08, faceY - r * 0.2, r * 0.44, r * 0.28, r * 0.08);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.08, faceY - r * 0.08);
        ctx.lineTo(r * 0.08, faceY - r * 0.08);
        ctx.stroke();
        // Shine
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, faceY - r * 0.13);
        ctx.lineTo(-r * 0.25, faceY - r * 0.02);
        ctx.moveTo(r * 0.18, faceY - r * 0.13);
        ctx.lineTo(r * 0.35, faceY - r * 0.02);
        ctx.stroke();
        break;

      case 6: // 迷你皇冠
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.moveTo(-r * 0.38, topY + r * 0.1);
        ctx.lineTo(-r * 0.44, topY - r * 0.28);
        ctx.lineTo(-r * 0.16, topY - r * 0.08);
        ctx.lineTo(0, topY - r * 0.36);
        ctx.lineTo(r * 0.16, topY - r * 0.08);
        ctx.lineTo(r * 0.44, topY - r * 0.28);
        ctx.lineTo(r * 0.38, topY + r * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;

      case 7: // 蝴蝶結
        ctx.fillStyle = '#FF4D8D';
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(-r * 0.42, topY - r * 0.26);
        ctx.lineTo(-r * 0.42, topY + r * 0.18);
        ctx.closePath();
        ctx.moveTo(0, topY);
        ctx.lineTo(r * 0.42, topY - r * 0.26);
        ctx.lineTo(r * 0.42, topY + r * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(0, topY - r * 0.02, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;

      case 8: // 頭頂小草
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = Math.max(2, r * 0.1);
        ctx.beginPath();
        ctx.moveTo(0, topY + r * 0.06);
        ctx.quadraticCurveTo(0, topY - r * 0.25, 0, topY - r * 0.38);
        ctx.stroke();
        ctx.fillStyle = '#4ADE80';
        ctx.strokeStyle = '#182235';
        ctx.lineWidth = Math.max(1.2, strokeW * 0.7);
        ctx.beginPath();
        ctx.ellipse(-r * 0.22, topY - r * 0.36, r * 0.22, r * 0.12, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(r * 0.22, topY - r * 0.36, r * 0.22, r * 0.12, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;

      default:
        break;
    }
    ctx.restore();
  }

  function drawChampionCrown(ctx, x, y, size, strokeW) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = 'rgba(255, 200, 0, 0.9)';
    ctx.shadowBlur = size * 0.5;
    ctx.fillStyle = '#FFD700';
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = Math.max(1.6, strokeW * 0.85);
    ctx.lineJoin = 'round';

    const w = size * 0.85;
    const h = size * 0.62;
    ctx.beginPath();
    ctx.moveTo(-w * 0.72, h * 0.35);
    ctx.lineTo(-w * 0.86, -h * 0.45);
    ctx.lineTo(-w * 0.32, -h * 0.06);
    ctx.lineTo(0, -h * 0.68);
    ctx.lineTo(w * 0.32, -h * 0.06);
    ctx.lineTo(w * 0.86, -h * 0.45);
    ctx.lineTo(w * 0.72, h * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown jewels
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FF4D8D';
    ctx.beginPath();
    ctx.arc(0, h * 0.08, size * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(-w * 0.42, h * 0.12, size * 0.08, 0, Math.PI * 2);
    ctx.arc(w * 0.42, h * 0.12, size * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMiniStar(ctx, x, y, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#182235';
    ctx.lineWidth = Math.max(1, radius * 0.25);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.45;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Renders a small static avatar thumbnail onto a canvas (for lobby chips & HUD).
   */
  function renderThumbnail(canvas, code, isLeader) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    drawBean(ctx, w * 0.5, h * 0.84, code, {
      radius: Math.min(w, h) * 0.27,
      walkPhase: 0,
      moving: false,
      isLeader: Boolean(isLeader),
      shadow: false
    });
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.Avatar = {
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
