/* ==========================================================================
   오늘의 말씀 한 절 (daily-verse-kr) — 앱 로직 v2
   · 100% 브라우저 내부 실행 (외부 요청 0 · 서버 저장 0 · 로그인 0)
   · 말씀 뽑기 · 부채꼴 말씀카드 덱 3D 플립 · 카드 테마 3종
   · 선물 카드 문구 · 글씨 크기 조절 · 매일 묵상 출석 도장
   · 한 줄 묵상/기도 · Canvas 말씀 카드 PNG · localStorage 감사·기도 메모
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.DAILY_VERSE_DATA || { topics: [], verses: [] };
  var CFG = window.DAILY_VERSE_KR_CONFIG || {};
  var PREFIX = CFG.storagePrefix || 'dailyverse.kr.v1';
  var JOURNAL_KEY = PREFIX + '.journal';
  var THEME_KEY = PREFIX + '.theme';
  var GIFT_KEY = PREFIX + '.gift';
  var STREAK_KEY = PREFIX + '.streak';
  var FONT_KEY = PREFIX + '.font';

  var TOPIC_MAP = {};
  DATA.topics.forEach(function (t) { TOPIC_MAP[t.id] = t; });

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------------- date helpers ---------------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseDateKey(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
    return d;
  }
  var WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var WEEKDAYS_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
  function formatFullDate(d) {
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEKDAYS[d.getDay()];
  }
  function formatShortDate(key) {
    var d = parseDateKey(key);
    if (!d) return key;
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEKDAYS_SHORT[d.getDay()] + ')';
  }
  function todayKey() { return dateKey(new Date()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function weekStart(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var off = (x.getDay() + 6) % 7; // Monday = 0
    x.setDate(x.getDate() - off);
    return x;
  }

  /* ---------------- state ---------------- */
  var state = {
    topic: 'all',
    verse: null,
    verseTag: '',
    journalDate: todayKey(),
    journalStatusTimer: null,
    toastTimer: null,
    theme: 'cream',
    gift: { recipient: '', message: '' },
    fontLarge: false,
    deckOpen: false
  };

  /* ==========================================================================
     Card themes
     ========================================================================== */
  var THEMES = {
    cream: {
      key: 'cream',
      label: '웜크림·세이지',
      bg: '#FBF5E9',
      glows: [
        { x: 0.10, y: 0.0, r: 0.62, c0: 'rgba(169,179,138,0.34)', c1: 'rgba(169,179,138,0)' },
        { x: 0.94, y: 0.12, r: 0.50, c0: 'rgba(220,228,201,0.75)', c1: 'rgba(220,228,201,0)' }
      ],
      paper: 'rgba(255,253,248,0.82)', shadow: 'rgba(74,84,58,0.16)',
      frameOuter: '#B9C4A8', frameInner: 'rgba(142,159,123,0.42)',
      ink: '#37402F', soft: '#58624E', accent: '#5F7250',
      rule: '#C9D4BC', brand: '#7E8D70', foot: '#A3AD98', gift: '#4D5B40',
      ornament: 'sprig', ornStroke: '#8E9F7B', ornFill: '#AAB585', gold: false
    },
    sky: {
      key: 'sky',
      label: '하늘·구름',
      bg: '#E8F3FC',
      glows: [
        { x: 0.12, y: 0.0, r: 0.62, c0: 'rgba(255,255,255,0.9)', c1: 'rgba(255,255,255,0)' },
        { x: 0.95, y: 0.10, r: 0.50, c0: 'rgba(186,222,247,0.8)', c1: 'rgba(186,222,247,0)' }
      ],
      clouds: [
        { x: 0.86, y: 0.085, s: 1.45, a: 0.85 },
        { x: 0.13, y: 0.93, s: 1.25, a: 0.72 },
        { x: 0.90, y: 0.74, s: 0.8, a: 0.4 }
      ],
      paper: 'rgba(255,255,255,0.80)', shadow: 'rgba(64,104,140,0.18)',
      frameOuter: '#A3C9E4', frameInner: 'rgba(118,168,206,0.45)',
      ink: '#2C425C', soft: '#4A6480', accent: '#3B77A6',
      rule: '#BBD8EC', brand: '#6390B2', foot: '#8AA6BC', gift: '#3C6A90',
      ornament: 'cloud', ornStroke: '#7FB3D6', ornFill: '#FFFFFF', gold: false
    },
    night: {
      key: 'night',
      label: '밤하늘·금박',
      bg: '#0B1530',
      glows: [
        { x: 0.10, y: 0.0, r: 0.60, c0: 'rgba(90,116,186,0.35)', c1: 'rgba(90,116,186,0)' },
        { x: 0.93, y: 0.08, r: 0.50, c0: 'rgba(212,177,92,0.22)', c1: 'rgba(212,177,92,0)' }
      ],
      paper: 'rgba(20,34,64,0.72)', shadow: 'rgba(0,0,0,0.5)',
      frameOuter: '#C9A858', frameInner: 'rgba(217,188,116,0.45)',
      ink: '#F6EFDD', soft: '#D6CDB4', accent: '#E3C57C',
      rule: 'rgba(217,188,116,0.55)', brand: '#D9BC74', foot: '#9C8F6A', gift: '#EFE3C2',
      ornament: 'star', ornStroke: '#D9BC74', ornFill: '#E8CF8F', gold: true
    }
  };
  var THEME_ORDER = ['cream', 'sky', 'night'];

  /* ---------------- verse logic ---------------- */
  function hashString(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function dailyVerse() {
    var idx = hashString('daily-verse-kr|' + todayKey()) % DATA.verses.length;
    return DATA.verses[idx];
  }

  function pickRandom(topic, excludeId) {
    var pool = DATA.verses.filter(function (v) { return topic === 'all' || v.topic === topic; });
    if (pool.length > 1 && excludeId) {
      var filtered = pool.filter(function (v) { return v.id !== excludeId; });
      if (filtered.length) pool = filtered;
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function topicLabel(id) {
    return TOPIC_MAP[id] ? TOPIC_MAP[id].label : '';
  }

  function renderVerse(v, tagText) {
    state.verse = v;
    var tag = tagText || topicLabel(v.topic) || '오늘의 말씀';
    state.verseTag = tag;
    $('#verseText').textContent = v.text;
    $('#verseRef').textContent = v.ref;
    $('#verseMeditation').textContent = v.meditation;
    $('#versePrayer').textContent = v.prayer;
    $('#verseTopicTag').textContent = tag;
    var card = $('#verseCard');
    // restart subtle entrance animation
    var textEl = $('#verseText');
    textEl.style.animation = 'none';
    void textEl.offsetWidth;
    textEl.style.animation = '';
    card.setAttribute('data-verse-id', v.id);
  }

  function drawVerse(fromTopicChange) {
    var v = pickRandom(state.topic, state.verse ? state.verse.id : null);
    var tag = fromTopicChange ? (topicLabel(state.topic) || '오늘의 추천') : (state.topic === 'all' ? '오늘의 추천' : topicLabel(state.topic));
    renderVerse(v, tag);
    refreshDeckFront();
    renderStudioPreview();
    return v;
  }

  function renderTopics() {
    var bar = $('#topicBar');
    bar.innerHTML = '';
    DATA.topics.forEach(function (t) {
      var b = el('button', 'topic-tab');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('data-topic', t.id);
      b.setAttribute('aria-selected', t.id === state.topic ? 'true' : 'false');
      b.setAttribute('title', t.hint || t.label);
      if (t.emoji) {
        var em = el('span', 'tab-emoji', t.emoji);
        em.setAttribute('aria-hidden', 'true');
        b.appendChild(em);
      }
      b.appendChild(document.createTextNode(t.label));
      b.addEventListener('click', function () {
        state.topic = t.id;
        $$('.topic-tab', bar).forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        drawVerse(true);
        markAttendance();
        b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      });
      bar.appendChild(b);
    });
  }

  /* ---------------- toast / copy ---------------- */
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  function currentGift() {
    return {
      recipient: (state.gift.recipient || '').trim(),
      message: (state.gift.message || '').trim()
    };
  }

  function verseShareText(v) {
    var g = currentGift();
    var head = g.recipient ? g.recipient + '\n\n' : '';
    var tail = g.message ? '\n\n' + g.message : '';
    return head + '“' + v.text + '”\n' + v.ref + ' (개역한글)\n\n묵상 · ' + v.meditation + '\n기도 · ' + v.prayer + tail + '\n\n— 오늘의 말씀 한 절';
  }

  function giftShareText(v) {
    var g = currentGift();
    var parts = [];
    if (g.recipient) parts.push(g.recipient);
    parts.push('“' + v.text + '”\n' + v.ref + ' (개역한글)');
    if (g.message) parts.push(g.message);
    parts.push('— 오늘의 말씀 한 절');
    return parts.join('\n\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyGiftText() {
    if (!state.verse) return;
    copyText(giftShareText(state.verse)).then(function (ok) {
      toast(ok ? '선물 문구를 복사했어요. 카톡·인스타에 붙여넣어 보세요.' : '복사가 되지 않았어요. 문구를 길게 눌러 복사해 주세요.');
    });
  }

  /* ==========================================================================
     Card canvas (1080×1920 story / 1080×1080 square) — 3 themes + gift lines
     ========================================================================== */
  var F_SERIF = "'Noto Serif KR','Noto Serif CJK KR','Nanum Myeongjo','AppleMyungjo','Batang','바탕',Georgia,serif";
  var F_SANS = "'Pretendard','Apple SD Gothic Neo','Noto Sans KR','Noto Sans CJK KR','Malgun Gothic',sans-serif";

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
        continue;
      }
      if (line) { lines.push(line); line = ''; }
      if (ctx.measureText(word).width <= maxWidth) {
        line = word;
      } else {
        // split an over-long token character by character (Korean safe)
        var chunk = '';
        for (var j = 0; j < word.length; j++) {
          var t = chunk + word[j];
          if (chunk && ctx.measureText(t).width > maxWidth) {
            lines.push(chunk);
            chunk = word[j];
          } else {
            chunk = t;
          }
        }
        line = chunk;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function spacedText(ctx, text, x, y, spacing) {
    // centered letter-spaced text (works with any canvas letterSpacing support level)
    var chars = Array.from(text);
    var widths = chars.map(function (c) { return ctx.measureText(c).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + spacing * (chars.length - 1);
    var cx = x - total / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cx, y);
      cx += widths[i] + spacing;
    }
  }

  function goldGrad(ctx, y, size) {
    var g = ctx.createLinearGradient(0, y, 0, y + size);
    g.addColorStop(0, '#F8E7B0');
    g.addColorStop(0.48, '#CFA651');
    g.addColorStop(1, '#F2D98F');
    return g;
  }
  function accentFill(ctx, T, y, size) {
    return T.gold ? goldGrad(ctx, y, size) : T.accent;
  }

  function fxRand(i) {
    var x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function drawStar4(ctx, cx, cy, r, fill) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.16, cy - r * 0.16, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.16, cy + r * 0.16, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.16, cy + r * 0.16, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.16, cy - r * 0.16, cx, cy - r);
    ctx.fill();
    ctx.restore();
  }

  function drawStarField(ctx, W, H) {
    for (var i = 0; i < 110; i++) {
      var x = fxRand(i * 3 + 1) * W;
      var y = fxRand(i * 7 + 2) * H;
      var s = 1 + fxRand(i * 11 + 5) * 2.4;
      var a = 0.25 + fxRand(i * 13 + 9) * 0.6;
      ctx.fillStyle = 'rgba(244, 231, 196, ' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
    }
    for (var j = 0; j < 9; j++) {
      var sx = fxRand(j * 17 + 31) * W;
      var sy = fxRand(j * 19 + 37) * H;
      var sr = 6 + fxRand(j * 23 + 41) * 10;
      drawStar4(ctx, sx, sy, sr, 'rgba(244, 222, 160, ' + (0.5 + fxRand(j + 3) * 0.4).toFixed(2) + ')');
    }
  }

  function drawCloudShape(ctx, cx, cy, s, fill, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx - 26 * s, cy + 4 * s, 15 * s, 0, Math.PI * 2);
    ctx.arc(cx - 4 * s, cy - 8 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(cx + 20 * s, cy + 2 * s, 14 * s, 0, Math.PI * 2);
    ctx.rect(cx - 26 * s, cy + 4 * s, 46 * s, 15 * s);
    ctx.fill();
    ctx.restore();
  }

  function drawCardBackground(ctx, T, W, H) {
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, W, H);
    (T.glows || []).forEach(function (g) {
      var gg = ctx.createRadialGradient(W * g.x, H * g.y, 10, W * g.x, H * g.y, H * g.r);
      gg.addColorStop(0, g.c0);
      gg.addColorStop(1, g.c1);
      ctx.fillStyle = gg;
      ctx.fillRect(0, 0, W, H);
    });
    if (T.key === 'night') drawStarField(ctx, W, H);
    if (T.key === 'sky') {
      (T.clouds || []).forEach(function (c) {
        drawCloudShape(ctx, W * c.x, H * c.y, c.s, '#FFFFFF', c.a);
      });
    }
  }

  function drawCardFrame(ctx, T, W, H) {
    // inner paper sheet
    ctx.save();
    ctx.shadowColor = T.shadow;
    ctx.shadowBlur = T.key === 'night' ? 46 : 40;
    ctx.shadowOffsetY = T.key === 'night' ? 16 : 14;
    roundRect(ctx, 34, 34, W - 68, H - 68, 40);
    ctx.fillStyle = T.paper;
    ctx.fill();
    ctx.restore();

    // frames
    roundRect(ctx, 34, 34, W - 68, H - 68, 40);
    ctx.strokeStyle = T.frameOuter;
    ctx.lineWidth = 3;
    ctx.stroke();
    roundRect(ctx, 56, 56, W - 112, H - 112, 28);
    ctx.strokeStyle = T.frameInner;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (T.key === 'night') {
      drawStar4(ctx, 70, 70, 13, '#E3C57C');
      drawStar4(ctx, W - 70, 70, 13, '#E3C57C');
      drawStar4(ctx, 70, H - 70, 13, '#E3C57C');
      drawStar4(ctx, W - 70, H - 70, 13, '#E3C57C');
    }
  }

  function drawSprig(ctx, cx, topY, h, T) {
    var s = h / 64;
    ctx.save();
    ctx.strokeStyle = T.ornStroke;
    ctx.lineWidth = 2.8 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, topY + h * 0.96);
    ctx.quadraticCurveTo(cx + 7 * s, topY + h * 0.52, cx, topY + h * 0.04);
    ctx.stroke();
    ctx.fillStyle = T.ornFill;
    var leaves = [
      [-1, 0.05, 0.58], [-1, 0.27, 0.52], [-1, 0.49, 0.46], [-1, 0.70, 0.40],
      [1, 0.14, -0.58], [1, 0.36, -0.52], [1, 0.58, -0.46]
    ];
    leaves.forEach(function (L) {
      var side = L[0], t = L[1], rot = L[2];
      var lx = cx + side * 7 * s, ly = topY + h * t;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side > 0 ? -rot : rot + Math.PI);
      ctx.beginPath();
      ctx.ellipse(14 * s, 0, 13 * s, 5.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawSkyOrnament(ctx, cx, topY, h, T) {
    var s = h / 64;
    // warm sun peeking behind the cloud
    ctx.save();
    ctx.fillStyle = '#F4CF87';
    ctx.beginPath();
    ctx.arc(cx + 26 * s, topY + 20 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawCloudShape(ctx, cx - 4 * s, topY + 36 * s, 1.05 * s, '#FFFFFF', 1);
    ctx.save();
    ctx.strokeStyle = T.ornStroke;
    ctx.lineWidth = 2.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 34 * s, topY + 56 * s);
    ctx.lineTo(cx + 28 * s, topY + 56 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawMoonOrnament(ctx, cx, topY, h, T) {
    var s = h / 64;
    var r = 24 * s;
    var cy = topY + 34 * s;
    var a = 1.01;
    var d = r * 0.45;
    var ri = r * 0.85;
    var phi = Math.atan2(-r * Math.sin(a), r * Math.cos(a) - d);
    ctx.save();
    ctx.fillStyle = goldGrad(ctx, cy - r, r * 2);
    ctx.beginPath();
    ctx.arc(cx - 8 * s, cy, r, a, Math.PI * 2 - a, false);
    ctx.arc(cx - 8 * s + d, cy, ri, phi, -phi, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    drawStar4(ctx, cx + 26 * s, topY + 16 * s, 11 * s, '#F1D68E');
    drawStar4(ctx, cx + 40 * s, topY + 44 * s, 6 * s, '#E3C57C');
    drawStar4(ctx, cx - 40 * s, topY + 22 * s, 5 * s, '#E3C57C');
  }

  function drawOrnament(ctx, cx, y, h, T) {
    if (T.ornament === 'cloud') drawSkyOrnament(ctx, cx, y, h, T);
    else if (T.ornament === 'star') drawMoonOrnament(ctx, cx, y, h, T);
    else drawSprig(ctx, cx, y, h, T);
  }

  function computeCardOps(ctx, v, format, scale, T, gift) {
    var story = format === 'story';
    var maxW = story ? 810 : 840;
    var ops = [];
    var y = 0;

    // 1) ornament
    var ornH = story ? 64 : 40;
    ops.push({ t: 'ornament', y: y, h: ornH });
    y += ornH + (story ? 22 : 12);

    // 2) brand label (fixed size)
    var brandSize = story ? 29 : 21;
    ops.push({ t: 'brand', text: '오늘의 말씀 한 절', y: y, size: brandSize, spacing: story ? 9 : 6 });
    y += brandSize + (story ? 30 : 18);

    // 2b) gift recipient (선물 카드)
    if (gift.recipient) {
      var toSize = Math.round((story ? 34 : 25) * Math.max(scale, 0.8));
      ctx.font = '600 ' + toSize + 'px ' + F_SERIF;
      var toLines = wrapLines(ctx, gift.recipient, maxW - 40);
      var toLH = Math.round(toSize * 1.4);
      ops.push({ t: 'recipient', lines: toLines, y: y, size: toSize, lh: toLH });
      y += toLines.length * toLH + (story ? 30 : 18);
    } else {
      y += story ? 32 : 18;
    }

    // 3) verse
    var verseSize = Math.round((story ? 72 : 50) * scale);
    ctx.font = '600 ' + verseSize + 'px ' + F_SERIF;
    var vLines = wrapLines(ctx, v.text, maxW);
    var vLH = Math.round(verseSize * 1.62);
    ops.push({ t: 'lines', lines: vLines, y: y, size: verseSize, lh: vLH, weight: 600, family: F_SERIF, color: T.ink });
    y += vLines.length * vLH + (story ? 42 : 24);

    // 4) reference
    var refSize = story ? 34 : 27;
    ops.push({ t: 'ref', text: v.ref + '  ·  개역한글', y: y, size: refSize });
    y += refSize + (story ? 32 : 20);

    // 5) rule
    ops.push({ t: 'rule', y: y });
    y += 2 + (story ? 42 : 26);

    // 6) meditation
    var noteSize = Math.round((story ? 36 : 28) * scale);
    var labelSize = story ? 26 : 21;
    ctx.font = '400 ' + noteSize + 'px ' + F_SERIF;
    var mLines = wrapLines(ctx, v.meditation, story ? 780 : 800);
    var mLH = Math.round(noteSize * 1.62);
    ops.push({ t: 'note', label: '묵상', lines: mLines, y: y, labelSize: labelSize, size: noteSize, lh: mLH });
    y += labelSize + 10 + mLines.length * mLH + (story ? 28 : 16);

    // 7) prayer
    ctx.font = '400 ' + noteSize + 'px ' + F_SERIF;
    var pLines = wrapLines(ctx, v.prayer, story ? 780 : 800);
    ops.push({ t: 'note', label: '기도', lines: pLines, y: y, labelSize: labelSize, size: noteSize, lh: mLH });
    y += labelSize + 10 + pLines.length * mLH;

    // 8) gift encouragement line (선물 카드)
    if (gift.message) {
      y += story ? 34 : 20;
      var gSize = Math.round((story ? 35 : 27) * scale);
      var gLabel = story ? 22 : 18;
      ctx.font = '600 ' + gSize + 'px ' + F_SERIF;
      var gLines = wrapLines(ctx, '“' + gift.message + '”', story ? 760 : 780);
      var gLH = Math.round(gSize * 1.58);
      ops.push({ t: 'gift', lines: gLines, y: y, size: gSize, lh: gLH, labelSize: gLabel });
      y += gLabel + 12 + gLines.length * gLH;
    }

    return { ops: ops, height: y };
  }

  function fitCardLayout(ctx, v, format, T, gift) {
    var story = format === 'story';
    var H = story ? 1920 : 1080;
    var top = story ? 118 : 56;
    var bottom = story ? 104 : 86;
    var scale = 1;
    var result = null;
    for (var i = 0; i < 16; i++) {
      result = computeCardOps(ctx, v, format, scale, T, gift);
      if (top + result.height <= H - bottom) break;
      scale -= 0.04;
      if (scale < 0.45) break;
    }
    return {
      scale: scale, height: result.height, top: top, bottom: bottom, H: H,
      fits: top + result.height <= H - bottom, ops: result.ops
    };
  }

  function renderCardCanvas(v, format, opts) {
    opts = opts || {};
    var T = THEMES[opts.theme || state.theme] || THEMES.cream;
    var gift = opts.gift || currentGift();
    var story = format === 'story';
    var W = 1080;
    var H = story ? 1920 : 1080;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    drawCardBackground(ctx, T, W, H);
    drawCardFrame(ctx, T, W, H);

    var fit = fitCardLayout(ctx, v, format, T, gift);
    var startY = fit.top + Math.max(0, (H - fit.top - fit.bottom - fit.height) / 2);
    var cx = W / 2;

    fit.ops.forEach(function (op) {
      var y = startY + op.y;
      if (op.t === 'ornament') {
        drawOrnament(ctx, cx, y, op.h, T);
      } else if (op.t === 'brand') {
        ctx.font = '700 ' + op.size + 'px ' + F_SANS;
        ctx.fillStyle = accentFill(ctx, T, y, op.size);
        spacedText(ctx, op.text, cx, y + op.size / 2, op.spacing);
      } else if (op.t === 'recipient') {
        ctx.font = '600 ' + op.size + 'px ' + F_SERIF;
        ctx.fillStyle = accentFill(ctx, T, y, op.size);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var ri = 0; ri < op.lines.length; ri++) {
          ctx.fillText(op.lines[ri], cx, y + op.lh / 2 + ri * op.lh);
        }
      } else if (op.t === 'lines') {
        ctx.font = op.weight + ' ' + op.size + 'px ' + op.family;
        ctx.fillStyle = op.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var li = 0; li < op.lines.length; li++) {
          ctx.fillText(op.lines[li], cx, y + op.lh / 2 + li * op.lh);
        }
      } else if (op.t === 'ref') {
        ctx.font = '700 ' + op.size + 'px ' + F_SERIF;
        ctx.fillStyle = accentFill(ctx, T, y, op.size);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(op.text, cx, y + op.size / 2);
      } else if (op.t === 'rule') {
        ctx.strokeStyle = T.rule;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 46, y + 1);
        ctx.lineTo(cx + 46, y + 1);
        ctx.stroke();
      } else if (op.t === 'note') {
        ctx.font = '800 ' + op.labelSize + 'px ' + F_SANS;
        ctx.fillStyle = accentFill(ctx, T, y, op.labelSize);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        spacedText(ctx, op.label, cx, y + op.labelSize / 2, 6);
        ctx.font = '400 ' + op.size + 'px ' + F_SERIF;
        ctx.fillStyle = T.soft;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var ty = y + op.labelSize + 10;
        for (var mi = 0; mi < op.lines.length; mi++) {
          ctx.fillText(op.lines[mi], cx, ty + op.lh / 2 + mi * op.lh);
        }
      } else if (op.t === 'gift') {
        ctx.font = '800 ' + op.labelSize + 'px ' + F_SANS;
        ctx.fillStyle = accentFill(ctx, T, y, op.labelSize);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        spacedText(ctx, '마음을 담아', cx, y + op.labelSize / 2, 5);
        ctx.font = '600 ' + op.size + 'px ' + F_SERIF;
        ctx.fillStyle = T.gift;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var gy = y + op.labelSize + 12;
        for (var gi = 0; gi < op.lines.length; gi++) {
          ctx.fillText(op.lines[gi], cx, gy + op.lh / 2 + gi * op.lh);
        }
      }
    });

    // tiny footer brand line (minimal watermark)
    ctx.font = '500 ' + (story ? 23 : 17) + 'px ' + F_SANS;
    ctx.fillStyle = T.foot;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('오늘의 말씀 한 절', cx, H - (story ? 76 : 68));

    return canvas;
  }

  function safeFileBase(v) {
    return '오늘의말씀-' + v.ref.replace(/\s+/g, '').replace(/[:~]/g, '-');
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  var cardDialog = null;

  function renderDialogCanvases() {
    if (!state.verse) return;
    var story = renderCardCanvas(state.verse, 'story');
    var square = renderCardCanvas(state.verse, 'square');
    ['#cardStory', '#cardSquare'].forEach(function (sel, idx) {
      var target = $(sel);
      if (!target) return;
      var src = idx === 0 ? story : square;
      var tctx = target.getContext('2d');
      target.width = src.width;
      target.height = src.height;
      tctx.clearRect(0, 0, target.width, target.height);
      tctx.drawImage(src, 0, 0);
    });
  }

  function renderStudioPreview() {
    var c = $('#studioCard');
    if (!c || !state.verse) return;
    var src = renderCardCanvas(state.verse, 'story');
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(src, 0, 0);
  }

  function refreshCards() {
    renderStudioPreview();
    if (cardDialog && cardDialog.open) renderDialogCanvases();
    refreshDeckFront();
  }

  function openCardDialog() {
    if (!state.verse) return;
    cardDialog = cardDialog || $('#cardDialog');
    renderDialogCanvases();
    if (cardDialog && cardDialog.showModal) {
      if (!cardDialog.open) cardDialog.showModal();
    } else if (cardDialog) {
      cardDialog.setAttribute('open', '');
    }
  }

  function closeCardDialog() {
    if (!cardDialog) cardDialog = $('#cardDialog');
    if (cardDialog && cardDialog.close) { if (cardDialog.open) cardDialog.close(); }
    else if (cardDialog) cardDialog.removeAttribute('open');
  }

  /* ==========================================================================
     Theme / gift / font state (localStorage only)
     ========================================================================== */
  function loadTheme() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      if (t && THEMES[t]) return t;
    } catch (e) {}
    return 'cream';
  }

  function setTheme(id) {
    if (!THEMES[id]) id = 'cream';
    state.theme = id;
    ['#heroDeck', '#cardDialog', '#studioPreview'].forEach(function (sel) {
      var n = $(sel);
      if (n) n.setAttribute('data-card-theme', id);
    });
    $$('[data-theme-choice]').forEach(function (b) {
      var on = b.getAttribute('data-theme-choice') === id;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    try { localStorage.setItem(THEME_KEY, id); } catch (e) {}
    refreshCards();
  }

  function loadGift() {
    try {
      var g = JSON.parse(localStorage.getItem(GIFT_KEY) || '{}');
      return {
        recipient: typeof g.recipient === 'string' ? g.recipient : '',
        message: typeof g.message === 'string' ? g.message : ''
      };
    } catch (e) {
      return { recipient: '', message: '' };
    }
  }
  function saveGift() {
    try { localStorage.setItem(GIFT_KEY, JSON.stringify(state.gift)); } catch (e) {}
  }
  function initGiftInputs() {
    $$('[data-gift-field]').forEach(function (input) {
      var field = input.getAttribute('data-gift-field');
      input.value = state.gift[field] || '';
      input.addEventListener('input', function () {
        state.gift[field] = input.value;
        saveGift();
        $$('[data-gift-field]').forEach(function (other) {
          if (other === input) return;
          var f = other.getAttribute('data-gift-field');
          var v = state.gift[f] || '';
          if (other.value !== v) other.value = v;
        });
        refreshCards();
      });
    });
  }

  function loadFont() {
    try { return localStorage.getItem(FONT_KEY) === 'large'; } catch (e) { return false; }
  }
  function applyFontSize() {
    var card = $('#verseCard');
    if (card) card.classList.toggle('is-large', !!state.fontLarge);
    var small = $('#fontSmallBtn');
    var large = $('#fontLargeBtn');
    if (small) small.setAttribute('aria-pressed', state.fontLarge ? 'false' : 'true');
    if (large) large.setAttribute('aria-pressed', state.fontLarge ? 'true' : 'false');
  }
  function setFontLarge(on) {
    state.fontLarge = !!on;
    try { localStorage.setItem(FONT_KEY, state.fontLarge ? 'large' : 'normal'); } catch (e) {}
    applyFontSize();
  }
  function initFontToggle() {
    var small = $('#fontSmallBtn');
    var large = $('#fontLargeBtn');
    if (small) small.addEventListener('click', function () { setFontLarge(false); });
    if (large) large.addEventListener('click', function () { setFontLarge(true); });
  }

  /* ==========================================================================
     Hero deck (fan of 3 cards + 3D flip)
     ========================================================================== */
  function prefersReducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  function fitDeckText() {
    var mid = $('#deckFrontMid');
    var textEl = $('#deckVerseText');
    if (!mid || !textEl) return;
    textEl.style.fontSize = '';
    var cs = window.getComputedStyle(textEl).fontSize;
    var size = parseFloat(cs) || 16.5;
    var min = 11;
    var guard = 0;
    while (textEl.scrollHeight > mid.clientHeight + 1 && size > min && guard < 30) {
      size -= 0.5;
      textEl.style.fontSize = size + 'px';
      guard++;
    }
  }

  function refreshDeckFront() {
    var v = state.verse;
    if (!v) return;
    var tagEl = $('#deckTopicTag');
    if (tagEl) tagEl.textContent = state.verseTag || topicLabel(v.topic) || '오늘의 말씀';
    var textEl = $('#deckVerseText');
    if (textEl) textEl.textContent = v.text;
    var refEl = $('#deckVerseRef');
    if (refEl) refEl.textContent = v.ref;
    var giftEl = $('#deckGiftTo');
    var g = currentGift();
    if (giftEl) {
      if (g.recipient) { giftEl.textContent = g.recipient; giftEl.hidden = false; }
      else { giftEl.textContent = ''; giftEl.hidden = true; }
    }
    fitDeckText();
  }

  function setDeckOpen(open) {
    var deck = $('#heroDeck');
    var main = $('#deckMain');
    if (!deck) return;
    state.deckOpen = !!open;
    deck.classList.toggle('is-open', state.deckOpen);
    if (main) main.setAttribute('aria-pressed', state.deckOpen ? 'true' : 'false');
    var hint = $('#deckHint');
    if (hint) {
      hint.textContent = state.deckOpen
        ? '카드를 다시 탭하면 새 말씀을 뽑아요'
        : '카드를 탭하거나 버튼을 누르면 오늘의 말씀이 열려요';
    }
  }

  function replayDeckFlip() {
    var deck = $('#heroDeck');
    if (!deck) return;
    deck.classList.remove('is-open');
    void deck.offsetWidth;
    var delay = prefersReducedMotion() ? 0 : 260;
    setTimeout(function () { deck.classList.add('is-open'); }, delay);
  }

  function onDeckTap() {
    if (!state.deckOpen) {
      refreshDeckFront();
      setDeckOpen(true);
      if (!markAttendance()) toast('오늘의 말씀을 열었어요');
    } else {
      drawVerse(false);
      replayDeckFlip();
      if (!markAttendance()) toast('새 말씀을 뽑았어요');
    }
  }

  function onHeroDraw() {
    if (!state.deckOpen) {
      refreshDeckFront();
      setDeckOpen(true);
      if (!markAttendance()) toast('오늘의 말씀을 열었어요');
    } else {
      drawVerse(false);
      replayDeckFlip();
      if (!markAttendance()) toast('새 말씀을 뽑았어요');
    }
  }

  /* ==========================================================================
     Daily meditation streak (localStorage only)
     ========================================================================== */
  function readStreak() {
    try {
      var raw = localStorage.getItem(STREAK_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      if (!obj || typeof obj !== 'object') return {};
      var out = {};
      Object.keys(obj).forEach(function (k) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && obj[k]) out[k] = true;
      });
      return out;
    } catch (e) { return {}; }
  }
  function writeStreak(store) {
    try {
      var keys = Object.keys(store).sort();
      if (keys.length > 500) {
        keys.slice(0, keys.length - 500).forEach(function (k) { delete store[k]; });
      }
      localStorage.setItem(STREAK_KEY, JSON.stringify(store));
      return true;
    } catch (e) { return false; }
  }
  function consecutiveDays(store, today) {
    var cur = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!store[dateKey(cur)]) cur = addDays(cur, -1);
    var n = 0;
    while (store[dateKey(cur)] && n < 4000) { n++; cur = addDays(cur, -1); }
    return n;
  }
  function streakInfo() {
    var store = readStreak();
    var today = new Date();
    var mon = weekStart(today);
    var days = [];
    var weekCount = 0;
    for (var i = 0; i < 7; i++) {
      var d = addDays(mon, i);
      var k = dateKey(d);
      var stamped = !!store[k];
      var isToday = k === dateKey(today);
      var isFuture = d.getTime() > today.getTime() && !isToday;
      if (stamped) weekCount++;
      days.push({ key: k, label: WEEKDAYS_SHORT[d.getDay()], date: d, stamped: stamped, isToday: isToday, isFuture: isFuture });
    }
    return { consecutive: consecutiveDays(store, today), weekCount: weekCount, days: days, todayKey: dateKey(today) };
  }
  function markAttendance() {
    var today = todayKey();
    var store = readStreak();
    var isNew = !store[today];
    if (isNew) {
      store[today] = true;
      writeStreak(store);
      renderStreak(true);
      toast('오늘의 묵상 출석 도장을 찍었어요 🌿');
    } else {
      renderStreak(false);
    }
    return isNew;
  }
  function renderStreak(justMarked) {
    var info = streakInfo();
    var countEl = $('#streakCount');
    if (countEl) countEl.textContent = String(info.consecutive);
    var subEl = $('#streakSub');
    if (subEl) {
      subEl.textContent = info.weekCount > 0
        ? '이번 주 ' + info.weekCount + '일째 말씀과 함께했어요'
        : '이번 주는 아직이에요 — 오늘 한 절을 뽑아 보세요';
    }
    var list = $('#streakWeek');
    if (!list) return;
    list.innerHTML = '';
    info.days.forEach(function (day) {
      var li = el('li', 'stamp-day');
      if (day.stamped) li.classList.add('is-stamped');
      if (day.isToday) li.classList.add('is-today');
      if (day.isFuture) li.classList.add('is-future');
      if (justMarked && day.isToday) li.classList.add('is-new');
      li.setAttribute('data-date', day.key);
      var label = el('span', 'stamp-label', day.label);
      label.setAttribute('aria-hidden', 'true');
      var stamp = el('span', 'stamp');
      var mark = el('span', 'stamp-mark', day.stamped ? '✓' : '');
      mark.setAttribute('aria-hidden', 'true');
      stamp.appendChild(mark);
      var dateText = (day.date.getMonth() + 1) + '월 ' + day.date.getDate() + '일 ' + WEEKDAYS[day.date.getDay()];
      li.setAttribute('aria-label', dateText + (day.stamped ? ' · 출석' : ' · 미출석'));
      li.appendChild(label);
      li.appendChild(stamp);
      if (day.isToday) {
        var t = el('span', 'stamp-today', '오늘');
        t.setAttribute('aria-hidden', 'true');
        li.appendChild(t);
      }
      list.appendChild(li);
    });
  }

  /* ==========================================================================
     Journal (localStorage only)
     ========================================================================== */
  function readJournal() {
    try {
      var raw = localStorage.getItem(JOURNAL_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function writeJournal(obj) {
    try { localStorage.setItem(JOURNAL_KEY, JSON.stringify(obj)); return true; } catch (e) { return false; }
  }

  function setJournalStatus(msg, holdMs) {
    var s = $('#journalStatus');
    if (!s) return;
    s.textContent = msg || '';
    clearTimeout(state.journalStatusTimer);
    if (msg) state.journalStatusTimer = setTimeout(function () { s.textContent = ''; }, holdMs || 1800);
  }

  function loadJournalEntry(key) {
    var store = readJournal();
    var entry = store[key] || { gratitude: '', prayer: '' };
    $('#gratitudeInput').value = entry.gratitude || '';
    $('#prayerInput').value = entry.prayer || '';
    state.journalDate = key;
    $('#journalDate').value = key;
    highlightJournalItem();
  }

  function saveJournalEntry() {
    var key = state.journalDate;
    var gratitude = $('#gratitudeInput').value;
    var prayer = $('#prayerInput').value;
    var store = readJournal();
    if (!gratitude.trim() && !prayer.trim()) {
      if (store[key]) delete store[key];
    } else {
      store[key] = { gratitude: gratitude, prayer: prayer, updatedAt: new Date().toISOString() };
    }
    var ok = writeJournal(store);
    setJournalStatus(ok ? '저장됨 ✓' : '저장할 수 없어요 (브라우저 저장소 제한)');
    if (gratitude.trim() || prayer.trim()) markAttendance();
    renderJournalList();
  }

  function renderJournalList() {
    var store = readJournal();
    var keys = Object.keys(store).filter(function (k) {
      var e = store[k];
      return e && ((e.gratitude && e.gratitude.trim()) || (e.prayer && e.prayer.trim()));
    }).sort().reverse();
    var list = $('#journalList');
    var empty = $('#journalEmpty');
    var count = $('#journalCount');
    list.innerHTML = '';
    count.textContent = String(keys.length);
    if (!keys.length) { empty.hidden = false; return; }
    empty.hidden = true;
    keys.forEach(function (key) {
      var e = store[key];
      var li = el('li', 'journal-item' + (key === state.journalDate ? ' active' : ''));
      li.setAttribute('data-date', key);
      var openBtn = el('button', 'journal-open');
      openBtn.type = 'button';
      openBtn.appendChild(el('span', 'j-date', formatShortDate(key)));
      var prevText = (e.gratitude && e.gratitude.trim()) ? e.gratitude.trim() : (e.prayer || '').trim();
      if (prevText.length > 46) prevText = prevText.slice(0, 46) + '…';
      openBtn.appendChild(el('span', 'j-preview', prevText));
      openBtn.addEventListener('click', function () {
        loadJournalEntry(key);
        $('#gratitudeInput').focus();
      });
      var delBtn = el('button', 'journal-delete', '✕');
      delBtn.type = 'button';
      delBtn.setAttribute('aria-label', formatShortDate(key) + ' 메모 삭제');
      delBtn.setAttribute('title', '메모 삭제');
      delBtn.addEventListener('click', function () {
        var st = readJournal();
        delete st[key];
        writeJournal(st);
        if (key === state.journalDate) {
          $('#gratitudeInput').value = '';
          $('#prayerInput').value = '';
        }
        setJournalStatus('메모를 삭제했어요');
        renderJournalList();
      });
      li.appendChild(openBtn);
      li.appendChild(delBtn);
      list.appendChild(li);
    });
  }

  function highlightJournalItem() {
    $$('#journalList .journal-item').forEach(function (li) {
      li.classList.toggle('active', li.getAttribute('data-date') === state.journalDate);
    });
  }

  function initJournal() {
    var dateInput = $('#journalDate');
    dateInput.value = todayKey();
    loadJournalEntry(todayKey());
    renderJournalList();

    var saveTimer = null;
    function scheduleSave() {
      clearTimeout(saveTimer);
      setJournalStatus('저장 중…', 600);
      saveTimer = setTimeout(saveJournalEntry, 260);
    }
    $('#gratitudeInput').addEventListener('input', scheduleSave);
    $('#prayerInput').addEventListener('input', scheduleSave);

    dateInput.addEventListener('change', function () {
      var key = dateInput.value;
      if (!parseDateKey(key)) { dateInput.value = state.journalDate; return; }
      loadJournalEntry(key);
    });
    $('#journalToday').addEventListener('click', function () {
      loadJournalEntry(todayKey());
      setJournalStatus('오늘 날짜로 이동');
    });
  }

  /* ==========================================================================
     Guide slots (2팀 크티 PDF 자리 — 둘 다 기본 비활성/준비 중)
     ========================================================================== */
  function renderGuide() {
    var cfg = CFG.guide || {};
    var grid = $('#guideGrid');
    var lead = $('#guideLead');
    if (!grid) return;
    if (lead && cfg.lead) lead.textContent = cfg.lead;
    var slots = cfg.slots || {};
    grid.innerHTML = '';
    Object.keys(slots).forEach(function (key) {
      var s = slots[key];
      if (!s || typeof s !== 'object') return;
      var active = !!s.enabled && !!s.url;
      if (!active && s.showPlaceholder === false) return;
      var node;
      if (active) {
        node = el('a', 'guide-card is-link');
        node.href = s.url;
        node.target = '_blank';
        node.rel = s.rel || 'noopener noreferrer';
      } else {
        node = el('div', 'guide-card is-placeholder');
        node.setAttribute('aria-disabled', 'true');
      }
      if (s.badge) node.appendChild(el('span', 'guide-badge', s.badge));
      if (s.title) node.appendChild(el('h3', 'guide-title', s.title));
      if (s.description) node.appendChild(el('p', 'guide-desc', s.description));
      var meta = el('div', 'guide-meta');
      if (active) {
        if (s.priceLabel) meta.appendChild(el('span', 'guide-price', s.priceLabel));
        if (s.note) meta.appendChild(el('span', 'guide-note', s.note));
        if (s.ctaLabel) meta.appendChild(el('span', 'guide-cta', s.ctaLabel + ' →'));
      } else {
        meta.appendChild(el('span', 'guide-placeholder-note', s.placeholderNote || '준비 중'));
      }
      node.appendChild(meta);
      grid.appendChild(node);
    });
    var section = $('#guide');
    if (section && !grid.children.length) section.hidden = true;
  }

  /* ==========================================================================
     Quiet item card (맨 아래 · 푸터 위 "손끝에 두는 말씀카드" 소품 안내 1장)
     화면을 가리는 광고 배너가 아니라, 카드 바로 아래 공식 대가성 문구와 함께
     조용히 소개하는 링크 카드입니다.
     ========================================================================== */
  function renderQuietCard() {
    var q = CFG.coupangCard || {};
    var section = $('#quietCardSection');
    if (!section) return;
    section.innerHTML = '';
    if (!q.enabled || !q.url) { section.hidden = true; return; }
    section.hidden = false;

    var wrap = el('div', 'wrap');
    var card = el('a', 'quiet-card');
    card.href = q.url;
    card.target = '_blank';
    card.rel = q.rel || 'noopener noreferrer sponsored';
    if (q.eyebrow) card.appendChild(el('span', 'quiet-eyebrow', q.eyebrow));
    if (q.title) card.appendChild(el('h2', 'quiet-title', q.title));
    if (q.description) card.appendChild(el('p', 'quiet-desc', q.description));
    if (q.product) card.appendChild(el('p', 'quiet-product', q.product));
    var meta = el('div', 'quiet-meta');
    if (q.meta) meta.appendChild(el('span', 'quiet-price', q.meta));
    if (q.ctaLabel) meta.appendChild(el('span', 'quiet-cta', q.ctaLabel + ' →'));
    card.appendChild(meta);
    wrap.appendChild(card);
    if (q.disclosure) {
      var disc = el('p', 'quiet-disclosure', q.disclosure);
      disc.id = 'quietCardDisclosure';
      wrap.appendChild(disc);
    }
    section.appendChild(wrap);
  }

  /* ==========================================================================
     Init
     ========================================================================== */
  function init() {
    $('#todayDate').textContent = formatFullDate(new Date());

    state.theme = loadTheme();
    state.gift = loadGift();
    state.fontLarge = loadFont();

    renderTopics();
    var first = dailyVerse();
    renderVerse(first, '오늘의 말씀');

    applyFontSize();
    initGiftInputs();
    initFontToggle();

    // theme choice buttons (studio + dialog)
    $$('[data-theme-choice]').forEach(function (b) {
      b.addEventListener('click', function () {
        setTheme(b.getAttribute('data-theme-choice'));
      });
    });

    // hero deck
    var mainDeck = $('#deckMain');
    if (mainDeck) mainDeck.addEventListener('click', onDeckTap);
    var heroBtn = $('#heroDrawBtn');
    if (heroBtn) heroBtn.addEventListener('click', onHeroDraw);

    // apply theme (also renders studio preview + deck front)
    setTheme(state.theme);
    renderStreak();

    $('#drawBtn').addEventListener('click', function () {
      drawVerse(false);
      markAttendance();
      var card = $('#verseCard');
      if (card && card.scrollIntoView) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });

    $('#copyBtn').addEventListener('click', function () {
      if (!state.verse) return;
      copyText(verseShareText(state.verse)).then(function (ok) {
        toast(ok ? '말씀을 복사했어요. 카톡·메시지에 붙여넣어 보세요.' : '복사가 되지 않았어요. 문구를 길게 눌러 복사해 주세요.');
      });
    });

    $('#cardBtn').addEventListener('click', openCardDialog);
    $('#studioSaveBtn').addEventListener('click', openCardDialog);
    $('#studioCopyBtn').addEventListener('click', copyGiftText);
    var copyGiftBtn = $('#copyGiftBtn');
    if (copyGiftBtn) copyGiftBtn.addEventListener('click', copyGiftText);

    $('#cardClose').addEventListener('click', closeCardDialog);
    var dlg = $('#cardDialog');
    if (dlg) {
      dlg.addEventListener('click', function (e) { if (e.target === dlg) closeCardDialog(); });
    }
    $('#saveStoryBtn').addEventListener('click', function () {
      if (!state.verse) return;
      renderCardCanvas(state.verse, 'story').toBlob(function (blob) {
        if (!blob) { toast('카드를 만들지 못했어요.'); return; }
        saveBlobWithShare(blob, safeFileBase(state.verse) + '-스토리.png');
      }, 'image/png');
    });
    $('#saveSquareBtn').addEventListener('click', function () {
      if (!state.verse) return;
      renderCardCanvas(state.verse, 'square').toBlob(function (blob) {
        if (!blob) { toast('카드를 만들지 못했어요.'); return; }
        saveBlobWithShare(blob, safeFileBase(state.verse) + '-정사각.png');
      }, 'image/png');
    });

    function saveBlobWithShare(blob, filename) {
      var isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      var file = null;
      try { file = new File([blob], filename, { type: 'image/png' }); } catch (e) { file = null; }
      if (isMobile && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: '오늘의 말씀 한 절' }).catch(function () {
          downloadBlob(blob, filename);
        });
      } else {
        downloadBlob(blob, filename);
      }
      toast('말씀 카드를 저장했어요 (' + filename + ')');
    }

    window.addEventListener('resize', function () {
      fitDeckText();
    });

    initJournal();
    renderGuide();
    renderQuietCard();

    // expose a tiny read-only hook for automated tests (no side effects)
    window.DAILY_VERSE_KR = {
      version: '2.0.0',
      count: DATA.verses.length,
      topics: DATA.topics.map(function (t) { return t.id; }),
      themes: THEME_ORDER.slice(),
      current: function () { return state.verse; },
      getState: function () {
        return {
          theme: state.theme,
          fontLarge: state.fontLarge,
          deckOpen: state.deckOpen,
          gift: currentGift(),
          verseTag: state.verseTag
        };
      },
      streak: streakInfo,
      layout: function (v, format, themeId, gift) {
        var c = document.createElement('canvas');
        c.width = 1080;
        c.height = format === 'story' ? 1920 : 1080;
        var ctx = c.getContext('2d');
        var T = THEMES[themeId || state.theme] || THEMES.cream;
        var info = fitCardLayout(ctx, v, format || 'story', T, gift || currentGift());
        return { scale: info.scale, height: info.height, fits: info.fits };
      },
      renderCard: function (v, format, opts) {
        return renderCardCanvas(v, format || 'story', opts);
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
