/* ==========================================================================
   오늘의 말씀 한 절 (daily-verse-kr) — 앱 로직
   · 100% 브라우저 내부 실행 (외부 요청 0 · 서버 저장 0 · 로그인 0)
   · 말씀 뽑기 · 한 줄 묵상/기도 · Canvas 말씀 카드 PNG · localStorage 감사·기도 메모
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.DAILY_VERSE_DATA || { topics: [], verses: [] };
  var CFG = window.DAILY_VERSE_KR_CONFIG || {};
  var PREFIX = CFG.storagePrefix || 'dailyverse.kr.v1';
  var JOURNAL_KEY = PREFIX + '.journal';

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

  /* ---------------- state ---------------- */
  var state = {
    topic: 'all',
    verse: null,
    journalDate: todayKey(),
    journalStatusTimer: null,
    toastTimer: null
  };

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
    $('#verseText').textContent = v.text;
    $('#verseRef').textContent = v.ref;
    $('#verseMeditation').textContent = v.meditation;
    $('#versePrayer').textContent = v.prayer;
    $('#verseTopicTag').textContent = tagText || topicLabel(v.topic);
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

  function verseShareText(v) {
    return '“' + v.text + '”\n' + v.ref + ' (개역한글)\n\n묵상 · ' + v.meditation + '\n기도 · ' + v.prayer + '\n\n— 오늘의 말씀 한 절';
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

  /* ==========================================================================
     Verse card canvas (1080×1920 story / 1080×1080 square)
     ========================================================================== */
  var C = {
    bg: '#FBF5E9', bg2: '#F3ECDC', ink: '#37402F', soft: '#58624E',
    sage: '#5F7250', olive: '#8E9F7B', oliveLight: '#AAB585', oliveSoft: '#DCE4C9',
    rule: '#C9D4BC', muted: '#8B937D', brand: '#7E8D70', foot: '#A3AD98'
  };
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

  function drawSprig(ctx, cx, topY, h) {
    var s = h / 64;
    ctx.save();
    ctx.strokeStyle = C.olive;
    ctx.lineWidth = 2.8 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, topY + h * 0.96);
    ctx.quadraticCurveTo(cx + 7 * s, topY + h * 0.52, cx, topY + h * 0.04);
    ctx.stroke();
    ctx.fillStyle = C.oliveLight;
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

  function computeCardOps(ctx, v, format, scale) {
    var story = format === 'story';
    var maxW = story ? 810 : 840;
    var ops = [];
    var y = 0;

    // 1) sprig ornament
    var sprigH = story ? 64 : 40;
    ops.push({ t: 'sprig', y: y, h: sprigH });
    y += sprigH + (story ? 24 : 14);

    // 2) brand label (fixed size)
    var brandSize = story ? 29 : 21;
    ops.push({ t: 'brand', text: '오늘의 말씀 한 절', y: y, size: brandSize, spacing: story ? 9 : 6 });
    y += brandSize + (story ? 62 : 36);

    // 3) verse
    var verseSize = Math.round((story ? 72 : 50) * scale);
    ctx.font = '600 ' + verseSize + 'px ' + F_SERIF;
    var vLines = wrapLines(ctx, v.text, maxW);
    var vLH = Math.round(verseSize * 1.62);
    ops.push({ t: 'lines', lines: vLines, y: y, size: verseSize, lh: vLH, weight: 600, family: F_SERIF, color: C.ink });
    y += vLines.length * vLH + (story ? 44 : 26);

    // 4) reference
    var refSize = story ? 34 : 27;
    ops.push({ t: 'ref', text: v.ref + '  ·  개역한글', y: y, size: refSize });
    y += refSize + (story ? 34 : 22);

    // 5) rule
    ops.push({ t: 'rule', y: y });
    y += 2 + (story ? 46 : 28);

    // 6) meditation
    var noteSize = Math.round((story ? 36 : 28) * scale);
    var labelSize = story ? 26 : 21;
    ctx.font = '400 ' + noteSize + 'px ' + F_SERIF;
    var mLines = wrapLines(ctx, v.meditation, story ? 780 : 800);
    var mLH = Math.round(noteSize * 1.62);
    ops.push({ t: 'note', label: '묵상', lines: mLines, y: y, labelSize: labelSize, size: noteSize, lh: mLH });
    y += labelSize + 10 + mLines.length * mLH + (story ? 30 : 18);

    // 7) prayer
    ctx.font = '400 ' + noteSize + 'px ' + F_SERIF;
    var pLines = wrapLines(ctx, v.prayer, story ? 780 : 800);
    ops.push({ t: 'note', label: '기도', lines: pLines, y: y, labelSize: labelSize, size: noteSize, lh: mLH });
    y += labelSize + 10 + pLines.length * mLH;

    return { ops: ops, height: y };
  }

  function renderCardCanvas(v, format) {
    var story = format === 'story';
    var W = 1080;
    var H = story ? 1920 : 1080;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    // background
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    var g1 = ctx.createRadialGradient(W * 0.1, 0, 10, W * 0.1, 0, H * 0.62);
    g1.addColorStop(0, 'rgba(169,179,138,0.34)');
    g1.addColorStop(1, 'rgba(169,179,138,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);
    var g2 = ctx.createRadialGradient(W * 0.94, H * 0.12, 10, W * 0.94, H * 0.12, H * 0.5);
    g2.addColorStop(0, 'rgba(220,228,201,0.75)');
    g2.addColorStop(1, 'rgba(220,228,201,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // inner paper sheet
    ctx.save();
    ctx.shadowColor = 'rgba(74,84,58,0.16)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
    roundRect(ctx, 34, 34, W - 68, H - 68, 40);
    ctx.fillStyle = 'rgba(255,253,248,0.82)';
    ctx.fill();
    ctx.restore();

    // frames
    roundRect(ctx, 34, 34, W - 68, H - 68, 40);
    ctx.strokeStyle = '#B9C4A8';
    ctx.lineWidth = 3;
    ctx.stroke();
    roundRect(ctx, 56, 56, W - 112, H - 112, 28);
    ctx.strokeStyle = 'rgba(142,159,123,0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // layout with fit loop (centered vertically)
    var maxW = story ? 810 : 840;
    var top = story ? 118 : 56;
    var bottom = story ? 104 : 40;
    var scale = 1;
    var result = null;
    for (var i = 0; i < 16; i++) {
      result = computeCardOps(ctx, v, format, scale);
      if (top + result.height <= H - bottom) break;
      scale -= 0.04;
      if (scale < 0.45) break;
    }
    var startY = top + Math.max(0, (H - top - bottom - result.height) / 2);
    var cx = W / 2;

    result.ops.forEach(function (op) {
      var y = startY + op.y;
      if (op.t === 'sprig') {
        drawSprig(ctx, cx, y, op.h);
      } else if (op.t === 'brand') {
        ctx.font = '700 ' + op.size + 'px ' + F_SANS;
        ctx.fillStyle = C.brand;
        spacedText(ctx, op.text, cx, y + op.size / 2, op.spacing);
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
        ctx.fillStyle = C.sage;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(op.text, cx, y + op.size / 2);
      } else if (op.t === 'rule') {
        ctx.strokeStyle = C.rule;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 46, y + 1);
        ctx.lineTo(cx + 46, y + 1);
        ctx.stroke();
      } else if (op.t === 'note') {
        ctx.font = '800 ' + op.labelSize + 'px ' + F_SANS;
        ctx.fillStyle = C.brand;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        spacedText(ctx, op.label, cx, y + op.labelSize / 2, 6);
        ctx.font = '400 ' + op.size + 'px ' + F_SERIF;
        ctx.fillStyle = C.soft;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var ty = y + op.labelSize + 10;
        for (var mi = 0; mi < op.lines.length; mi++) {
          ctx.fillText(op.lines[mi], cx, ty + op.lh / 2 + mi * op.lh);
        }
      }
    });

    // tiny footer brand line (minimal watermark)
    ctx.font = '500 ' + (story ? 23 : 18) + 'px ' + F_SANS;
    ctx.fillStyle = C.foot;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('오늘의 말씀 한 절', cx, H - (story ? 76 : 28));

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

  function openCardDialog() {
    if (!state.verse) return;
    var v = state.verse;
    var story = renderCardCanvas(v, 'story');
    var square = renderCardCanvas(v, 'square');
    ['#cardStory', '#cardSquare'].forEach(function (sel, idx) {
      var target = $(sel);
      var src = idx === 0 ? story : square;
      var tctx = target.getContext('2d');
      target.width = src.width;
      target.height = src.height;
      tctx.clearRect(0, 0, target.width, target.height);
      tctx.drawImage(src, 0, 0);
    });
    cardDialog = cardDialog || $('#cardDialog');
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

    renderTopics();
    var first = dailyVerse();
    renderVerse(first, '오늘의 말씀');

    $('#drawBtn').addEventListener('click', function () {
      drawVerse(false);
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

    initJournal();
    renderGuide();
    renderQuietCard();

    // expose a tiny read-only hook for automated tests (no side effects)
    window.DAILY_VERSE_KR = {
      version: '1.0.0',
      count: DATA.verses.length,
      topics: DATA.topics.map(function (t) { return t.id; }),
      current: function () { return state.verse; },
      renderCard: renderCardCanvas
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
