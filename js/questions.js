/**
 * 地板大作戰 — DIY Question Manager, Bulk Importer & Built-in Party Quiz Banks
 */
(function (global) {
  'use strict';

  const DECK_STORAGE_KEY = 'floor_battle_custom_deck_v2';

  const BULK_TEMPLATE = [
    '題目\t選項A\t選項B\t選項C\t選項D\t正確答案(A/B/C/D)',
    '以下哪一種動物天生不能跳躍？\t河馬\t大象\t樹懶\t袋鼠\tB',
    '港式茶餐廳暗號「行街」代表什麼？\t堂食\t外賣\t走冰\t轉凍飲\tB',
    '以下哪個國家沒有蚊子？\t冰島\t挪威\t瑞士\t紐西蘭\tA'
  ].join('\n');

  const PRESET_PACKS = [
    {
      id: 'sqs1-training',
      title: '📘 SQS 1 服務資料同事培訓（10 題）',
      desc: '香港國際社會服務社 SSW 實務情境題，附大螢幕答題知識解說！',
      questions: [
        {
          q: '家長到辦事處想借《SQS 手冊》回家細看，或影印幾頁帶走，同事應如何處理？',
          A: '登記資料後可外借七天',
          B: '協助影印所需頁數，不借正本',
          C: '說明只供單位內查閱，不可翻印或攜離',
          D: '告知手冊只供內部職員及社署查閱',
          answer: 'C',
          explain: '《服務資料一覽表》列明：機構年報、SQS 手冊及機構資料手冊屬「可供借閱」，只供單位內查閱，不得翻印或攜離；單張及意見表則可供索取。'
        },
        {
          q: '新同事佈置駐校社工室，牆上應該張貼哪一份組織架構圖？',
          A: '該校的「校本組織架構圖」',
          B: '全單位所有中學的總架構圖',
          C: '只需貼 SQS 告示，無需貼架構圖',
          D: '為保障職員私隱，兩份都不應張貼',
          answer: 'A',
          explain: '校本組織架構圖張貼於學校社工室；服務單位組織架構圖則張貼於學校社工辦事處。'
        },
        {
          q: '社工首次面見新轉介的學生及家長，按 SQS 1 指引應如何介紹服務？',
          A: '等家長主動查詢才作介紹',
          B: '直接交給對方整本 SQS 手冊細讀',
          C: '派發服務單張，以易懂方式簡介服務',
          D: '早會已介紹過，個別面見無需重複',
          answer: 'C',
          explain: 'SQS 1 要求資料措辭明白易懂，諮詢及首次面見時應視乎需要派發單張並簡介服務。'
        },
        {
          q: '學生輔導目標未完全達成，但主動提出想退出服務，社工應如何理解？',
          A: '必須待目標達成或畢業才可退出',
          B: '服務使用者有權申請退出服務',
          C: '老師轉介的個案須獲校方批准才可退出',
          D: '一旦退出，該學年不可再申請服務',
          answer: 'B',
          explain: '退出服務包括三種情況：目標達成、畢業／離校，以及服務使用者主動申請退出。'
        },
        {
          q: '科任老師想請教如何處理某學生的學習問題，但該生未開個案，社工應否協助？',
          A: '婉拒，須先開立個案才可提供意見',
          B: '轉介老師致電九龍灣辦事處查詢',
          C: '可提供諮詢服務，給予資料及意見',
          D: '社工只服務學生，不提供老師諮詢',
          answer: 'C',
          explain: 'SQS 1 服務內容明確包括「諮詢服務」，涵蓋學生、家長及老師，無需先開個案亦可提供資料及意見。'
        },
        {
          q: '學生出現嚴重情緒及疑似精神健康困擾，駐校社工在 SQS 1 範疇內可如何跟進？',
          A: '獨立處理全部治療，不轉介其他專業',
          B: '進行跨專業協作，並動員社區福利資源',
          C: '建議家長自行求醫後即時結案',
          D: '只可與校內老師合作，不可聯絡校外機構',
          answer: 'B',
          explain: '服務範疇包括與教育心理學家、臨床心理學家、精神科醫生顧問等跨專業協作，並動員社區福利資源。'
        },
        {
          q: '家長問「國際社會服務社」是否有宗教背景，或只幫跨境／外籍學生，應如何回應？',
          A: '確實以跨境為主，學校社工屬附屬服務',
          B: '屬社署直屬部門，故無宗教或政治背景',
          C: '國際 NGO，不受政治、種族、宗教或國籍影響',
          D: '2019 年才在港設辦事處，專責本地中學',
          answer: 'C',
          explain: 'ISS 總部設於日內瓦，1958 年在港設辦事處，不受政治、種族、宗教或國籍影響，學校社工服務對象涵蓋駐校全部學生及家庭。'
        },
        {
          q: '家長想為子女尋求駐校社工協助，但擔心必須先經班主任審批轉介。實情是？',
          A: '必須先獲班主任或訓導老師書面轉介',
          B: '須由校方評估後，再安排見社工',
          C: '學生或家長可直接聯絡駐校社工，亦接受轉介',
          D: '必須先致電九龍灣辦事處輪候登記',
          answer: 'C',
          explain: '申請服務採雙軌制——學生或家長可直接聯絡駐校社工求助，亦可經學校人員或其他人士轉介。'
        },
        {
          q: '若收件人表示不願再收到《對話 - 學生篇》，按《私隱條例》應如何辦理？',
          A: '口頭通知任何一位駐校社工即可',
          B: '在「自由講」意見欄匿名留言',
          C: '書面通知學校社工服務的服務總監',
          D: '刊物屬免費印刷品，無法辦理拒收',
          answer: 'C',
          explain: '按刊物列明的私隱安排，如不願再收到此刊物，須以書面通知本機構學校社會工作服務之服務總監。'
        },
        {
          q: '有同事覺得 SQS 1 只是「貼告示、派單張」，其實它最核心的作用是？',
          A: '應付社署突擊巡查時的佈告板評分',
          B: '保障公眾及服務使用者的知情權與選擇權',
          C: '減少社工口頭解釋，一切叫學生自己看告示',
          D: '確保只有經學校轉介的學生才能接觸服務',
          answer: 'B',
          explain: 'SQS 1 確保服務宗旨、形式、申請及退出機制透明易懂且隨時可查閱，讓服務使用者在知情下作出選擇。'
        }
      ]
    },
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
    const explain = String(item.explain || '').trim();
    if (!q || !A || !B || !C || !D || !answer) return null;
    return explain ? { q, A, B, C, D, answer, explain } : { q, A, B, C, D, answer };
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
          answer: cols[5],
          explain: cols[6] || ''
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
