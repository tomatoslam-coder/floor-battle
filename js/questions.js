/**
 * 地板大作戰 — DIY Question Manager, Bulk Importer & Built-in Party Quiz Banks
 */
(function (global) {
  'use strict';

  const DECK_STORAGE_KEY = 'floor_battle_custom_deck_v1';

  const BULK_TEMPLATE = [
    '題目\t選項A\t選項B\t選項C\t選項D\t正確答案(A/B/C/D)',
    '以下哪一種動物天生不能跳躍？\t河馬\t大象\t樹懶\t袋鼠\tB',
    '港式茶餐廳暗號「行街」代表什麼？\t堂食\t外賣\t走冰\t轉凍飲\tB',
    '以下哪個國家沒有蚊子？\t冰島\t挪威\t瑞士\t紐西蘭\tA'
  ].join('\n');

  const PRESET_PACKS = [
    {
      id: 'party-mix',
      title: '🎉 綜合爆笑派對題庫',
      desc: '適合公司 Gathering、聚會破冰，冷知識與搞笑常識兼備！',
      questions: [
        {
          q: '以下哪一種動物天生完全「不會跳躍」？',
          A: '河馬',
          B: '大象',
          C: '烏龜',
          D: '企鵝',
          answer: 'B'
        },
        {
          q: '章魚一共有幾顆心臟？',
          A: '1 顆',
          B: '2 顆',
          C: '3 顆',
          D: '8 顆',
          answer: 'C'
        },
        {
          q: '茶餐廳暗號「細蓉」是指以下哪一道菜？',
          A: '細碗雲吞麵',
          B: '細碟乾炒牛河',
          C: '細杯鴛鴦走甜',
          D: '迷你菠蘿油',
          answer: 'A'
        },
        {
          q: '以下哪一種水果其實在植物學上屬於「漿果」（Berry）？',
          A: '士多啤梨',
          B: '香蕉',
          C: '覆盆子',
          D: '車厘子',
          answer: 'B'
        },
        {
          q: '全世界唯一沒有蚊子棲息的國家是？',
          A: '芬蘭',
          B: '冰島',
          C: '瑞士',
          D: '蒙古',
          answer: 'B'
        },
        {
          q: '人類打噴嚏時，飛沫噴出的最高速度大約可達每小時幾公里？',
          A: '20 公里',
          B: '60 公里',
          C: '160 公里',
          D: '350 公里',
          answer: 'C'
        },
        {
          q: '經典遊戲《食鬼》(Pac-Man) 最初的設計靈感來自什麼食物？',
          A: '缺了一角的薄餅',
          B: '切開一半的檸檬',
          C: '煎蛋',
          D: '芝士蛋糕',
          answer: 'A'
        },
        {
          q: '長頸鹿的舌頭是什麼顏色的？',
          A: '粉紅色',
          B: '鮮紅色',
          C: '藍紫色',
          D: '淡黃色',
          answer: 'C'
        },
        {
          q: '太空人在無重力太空站內，最難做到以下哪件事？',
          A: '打嗝',
          B: '眨眼',
          C: '吞口水',
          D: '拍手',
          answer: 'A'
        },
        {
          q: '蜂蜜放了三千年之後會變成什麼？',
          A: '劇毒物質',
          B: '依然可以食用',
          C: '酒精',
          D: '透明清水',
          answer: 'B'
        }
      ]
    },
    {
      id: 'office-survival',
      title: '💼 辦公室與港台生活冷知識',
      desc: '打工仔最有共鳴！茶餐廳、飲食、科技與職場趣味題。',
      questions: [
        {
          q: '茶餐廳落單叫「靚仔」，夥計會端上什麼？',
          A: '白飯',
          B: '白粥',
          C: '凍奶茶',
          D: '蛋撻',
          answer: 'A'
        },
        {
          q: '電腦鍵盤上「QWERTY」的排列方式，當初發明的主要原因是？',
          A: '讓打字速度最快',
          B: '防止打字機字鍵卡住',
          C: '方便單手打字',
          D: '按英文字母頻率排序',
          answer: 'B'
        },
        {
          q: '以下哪一款飲品的「單杯咖啡因含量」通常最高？',
          A: '港式絲襪奶茶',
          B: '罐裝可樂',
          C: '無糖綠茶',
          D: '熱朱古力',
          answer: 'A'
        },
        {
          q: 'Excel 一張工作表（新版 .xlsx）最多有幾多列（Rows）？',
          A: '65,536 列',
          B: '500,000 列',
          C: '1,048,576 列',
          D: '無限列',
          answer: 'C'
        },
        {
          q: '我們平時說的「HTTP 404」錯誤代碼代表什麼意思？',
          A: '伺服器當機',
          B: '找不到網頁資源',
          C: '沒有登入權限',
          D: '網路速度太慢',
          answer: 'B'
        },
        {
          q: '香港海拔最高的山峰是哪一座？',
          A: '太平山',
          B: '獅子山',
          C: '鳳凰山',
          D: '大帽山',
          answer: 'D'
        },
        {
          q: '以下哪個 Emoji 曾獲《牛津字典》選為「年度代表字」？',
          A: '❤️ 愛心',
          B: '😂 笑到喊',
          C: '🔥 火焰',
          D: '👍 讚好',
          answer: 'B'
        },
        {
          q: '世界第一封垃圾電郵 (Spam) 的名稱原本來自什麼？',
          A: '午餐肉罐頭',
          B: '信箱品牌',
          C: '海盜船名',
          D: '郵遞員姓氏',
          answer: 'A'
        }
      ]
    },
    {
      id: 'brain-teasers',
      title: '🤯 腦筋急轉彎 & 反直覺陷阱',
      desc: '睇清楚先好踩！最易引導全場一齊跟風跌落街嘅伏題！',
      questions: [
        {
          q: '太陽系中，哪一顆行星的「一天」比它的「一年」還要長？',
          A: '水星',
          B: '金星',
          C: '火星',
          D: '海王星',
          answer: 'B'
        },
        {
          q: '北極熊的皮膚（剃掉毛之後）其實是什麼顏色？',
          A: '雪白色',
          B: '粉紅色',
          C: '黑色',
          D: '淺棕色',
          answer: 'C'
        },
        {
          q: '把一塊冰放進滿滿一杯水裡（冰浮在水面），冰完全融化後水位會？',
          A: '滿出來',
          B: '維持不變',
          C: '下降一點',
          D: '先升後降',
          answer: 'B'
        },
        {
          q: '以下哪一個歷史時間發生得「最早」？',
          A: '牛津大學開始授課',
          B: '阿茲特克帝國建立',
          C: '馬丘比丘建成',
          D: '明朝建立',
          answer: 'A'
        },
        {
          q: '一公斤的鐵和一公斤的棉花，在真空中同時從高處掉下，哪個先著地？',
          A: '一公斤的鐵',
          B: '一公斤的棉花',
          C: '同時著地',
          D: '棉花會浮起來',
          answer: 'C'
        },
        {
          q: '胡蘿蔔（紅蘿蔔）在 17 世紀以前，最常見的顏色其實是？',
          A: '鮮紅色',
          B: '紫色與黃色',
          C: '翠綠色',
          D: '純白色',
          answer: 'B'
        },
        {
          q: '鯊魚比以下哪一種地球上的事物「更早出現」？',
          A: '樹木',
          B: '海洋',
          C: '氧氣',
          D: '岩石',
          answer: 'A'
        },
        {
          q: '以下哪個器官在人的一生中消耗了約 20% 的身體總能量？',
          A: '心臟',
          B: '肝臟',
          C: '大腦',
          D: '胃部',
          answer: 'C'
        }
      ]
    }
  ];

  function normalizeAnswer(raw) {
    if (!raw) return null;
    const cleaned = String(raw).trim().toUpperCase();
    const match = cleaned.match(/[ABCD]/);
    if (match) return match[0];
    if (cleaned === '1') return 'A';
    if (cleaned === '2') return 'B';
    if (cleaned === '3') return 'C';
    if (cleaned === '4') return 'D';
    return null;
  }

  function sanitizeQuestion(item) {
    if (!item) return null;
    const q = String(item.q || '').trim();
    const A = String(item.A || '').trim();
    const B = String(item.B || '').trim();
    const C = String(item.C || '').trim();
    const D = String(item.D || '').trim();
    const answer = normalizeAnswer(item.answer);
    if (!q || !A || !B || !C || !D || !answer) return null;
    return { q, A, B, C, D, answer };
  }

  /**
   * Smart Bulk Parser:
   * Supports:
   * 1) Excel / Google Sheets Tab-separated rows (6 columns: Q, A, B, C, D, Ans)
   * 2) Pipe-separated rows (`Q | A | B | C | D | Ans`)
   * 3) Comma-separated rows (`Q, A, B, C, D, Ans`)
   * 4) Multi-line Word / Notepad quiz blocks:
   *      1. Question text
   *      A. Option A
   *      B. Option B
   *      C. Option C
   *      D. Option D
   *      答案：B
   */
  function parseBulkText(rawText) {
    if (!rawText || !rawText.trim()) return [];
    const lines = rawText
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const parsed = [];

    // First pass: single-line delimited formats (TSV / Pipe / CSV)
    let matchedSingleLine = 0;
    for (const line of lines) {
      let cols = null;
      if (line.includes('\t')) {
        cols = line.split('\t').map((s) => s.trim());
      } else if (line.includes('|')) {
        cols = line.split('|').map((s) => s.trim());
      } else if (line.includes('｜')) {
        cols = line.split('｜').map((s) => s.trim());
      } else if ((line.match(/,/g) || []).length >= 5) {
        cols = line.split(',').map((s) => s.trim());
      }

      if (cols && cols.length >= 6) {
        // Skip header rows such as "題目\t選項A\t選項B\t選項C\t選項D\t正確答案(A/B/C/D)"
        if (/^(?:題目|問題|question)$/i.test(cols[0]) || /正確答案|答案|answer/i.test(cols[5])) {
          continue;
        }
        const item = sanitizeQuestion({
          q: cols[0],
          A: cols[1].replace(/^[AＡ][.、:：\s]+/, ''),
          B: cols[2].replace(/^[BＢ][.、:：\s]+/, ''),
          C: cols[3].replace(/^[CＣ][.、:：\s]+/, ''),
          D: cols[4].replace(/^[DＤ][.、:：\s]+/, ''),
          answer: cols[5]
        });
        if (item) {
          parsed.push(item);
          matchedSingleLine++;
        }
      }
    }

    if (matchedSingleLine > 0) return parsed;

    // Second pass: multi-line Word / Notepad blocks
    let cur = null;
    for (const line of lines) {
      const optMatch = line.match(/^([ABCDＡＢＣＤ])[.、:：)\s]+(.+)$/i);
      const ansMatch = line.match(/^(?:答案|正確答案|解答|ans|answer)[：:\s]*([ABCD1-4])/i);

      if (ansMatch && cur) {
        cur.answer = ansMatch[1];
        const valid = sanitizeQuestion(cur);
        if (valid) parsed.push(valid);
        cur = null;
      } else if (optMatch && cur) {
        const key = optMatch[1]
          .replace('Ａ', 'A')
          .replace('Ｂ', 'B')
          .replace('Ｃ', 'C')
          .replace('Ｄ', 'D')
          .toUpperCase();
        cur[key] = optMatch[2].trim();
      } else {
        if (cur) {
          const valid = sanitizeQuestion(cur);
          if (valid) parsed.push(valid);
        }
        cur = {
          q: line.replace(/^\d+[.、)）\s]+/, '').trim(),
          A: '',
          B: '',
          C: '',
          D: '',
          answer: ''
        };
      }
    }
    if (cur) {
      const valid = sanitizeQuestion(cur);
      if (valid) parsed.push(valid);
    }

    return parsed;
  }

  function loadDeck() {
    try {
      const raw = localStorage.getItem(DECK_STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length > 0) {
          const clean = arr.map(sanitizeQuestion).filter(Boolean);
          if (clean.length > 0) return clean;
        }
      }
    } catch (_) {
      // ignore
    }
    return PRESET_PACKS[0].questions.map((q) => Object.assign({}, q));
  }

  function saveDeck(deck) {
    try {
      localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify(deck));
    } catch (_) {
      // ignore
    }
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.Questions = {
    BULK_TEMPLATE,
    PRESET_PACKS,
    sanitizeQuestion,
    parseBulkText,
    loadDeck,
    saveDeck
  };
})(window);
