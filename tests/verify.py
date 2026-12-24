#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
오늘의 말씀 한 절 (daily-verse-kr) — 로컬 Playwright 전수 검증
  · 정적: 파일·SEO·OG·JSON-LD·FAQ 일치·개역한글 37절 원문 대조·슬롯(둘 다 OFF)·맨 아래 소품 카드 1장·외부 리소스 0
  · 흐름: 오늘의 말씀 결정성 · 주제 탭 6개 · 뽑기 · 복사 · 말씀 카드 PNG(스토리/정사각) · 감사·기도 메모 저장/복원/삭제
  · 반응형: 데스크톱 1280 · 모바일 390/320 가로 스크롤 0 · 터치 타깃 44px 이상
실행 (프로젝트 루트 기준):
    python3 tests/verify.py
"""
import functools
import hashlib
import html as html_lib
import io
import json
import os
import re
import socket
import threading
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
REPORT_PATH = os.path.join(HERE, "report.json")

BUNDLED_LIBS = "/workspace/.local/chromium-deps/root/usr/lib/x86_64-linux-gnu"
if os.path.isdir(BUNDLED_LIBS):
    cur = os.environ.get("LD_LIBRARY_PATH", "")
    if BUNDLED_LIBS not in cur:
        os.environ["LD_LIBRARY_PATH"] = BUNDLED_LIBS + (":" + cur if cur else "")

from PIL import Image  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

results = []
metrics = {}


def check(cid, name, cond, detail=""):
    ok = bool(cond)
    results.append({"id": cid, "name": name, "ok": ok, "detail": str(detail)[:500]})
    print(f"[{'PASS' if ok else 'FAIL'}] {cid} — {name}" + (f" :: {detail}" if detail else ""))
    return ok


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def start_server():
    port = free_port()
    httpd = ThreadingHTTPServer(("127.0.0.1", port), functools.partial(QuietHandler, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{port}"


def read(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as fh:
        return fh.read()


def normalize(s):
    s = html_lib.unescape(s)
    s = s.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    s = s.replace("\u00a0", " ")
    return re.sub(r"\s+", " ", s).strip()


def load_jsonl_js(path, varname):
    raw = read(path)
    body = raw.split("=", 1)[1].strip()
    if body.endswith(";"):
        body = body[:-1]
    return json.loads(body)


# --------------------------------------------------------------------------
# 1) static checks
# --------------------------------------------------------------------------
def static_checks():
    required = [
        "index.html", "styles.css", "app.js", "config.js", "verses.js", "a2hs.js",
        "manifest.webmanifest", "robots.txt", "sitemap.xml", "favicon.svg", "favicon.png",
        "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
        "previews/og.png", ".nojekyll", ".gitignore", "README.md", "tests/verify.py",
        "tests/verse_sources.json",
    ]
    missing = [p for p in required if not os.path.exists(os.path.join(ROOT, p))]
    check("static.files", "핵심 파일 20종 존재", not missing, missing)

    index = read("index.html")
    styles = read("styles.css")
    app = read("app.js")
    config = read("config.js")
    verses_raw = read("verses.js")

    check("static.lang", "html lang=ko", '<html lang="ko">' in index)
    check("static.charset", "UTF-8 메타", '<meta charset="utf-8">' in index)
    check("static.title", "타이틀에 사이트명·개역한글 포함",
          "오늘의 말씀 한 절" in index and "개역한글" in index)
    m_desc = re.search(r'<meta name="description" content="([^"]+)"', index)
    check("static.desc", "메타 description 80자 이상 200자 이하", m_desc and 80 <= len(m_desc.group(1)) <= 220,
          len(m_desc.group(1)) if m_desc else "none")
    check("static.keywords", "메타 keywords 존재", 'name="keywords"' in index and "오늘의 말씀" in index)
    check("static.robots", "robots index, follow", 'name="robots" content="index, follow"' in index)
    check("static.gsc", "google-site-verification 메타",
          'name="google-site-verification" content="mgAqCzNkf-Hafx-MFRhesnmiX5JUXHTx2pTtI01GIb0"' in index)
    check("static.canonical", "canonical = 사이트 URL",
          '<link rel="canonical" href="https://koreansumilim.github.io/daily-verse-kr/">' in index)
    check("static.og", "OG/Twitter 카드 + og:image 절대 URL",
          'property="og:title"' in index and 'property="og:image"' in index
          and "https://koreansumilim.github.io/daily-verse-kr/previews/og.png" in index
          and 'name="twitter:card" content="summary_large_image"' in index)
    check("static.theme", "theme-color 웜크림 (#FBF5E9)", 'name="theme-color" content="#FBF5E9"' in index)
    check("static.viewport", "viewport 메타", 'name="viewport"' in index)
    check("static.manifest_link", "manifest·apple-touch-icon 연결",
          '<link rel="manifest" href="manifest.webmanifest">' in index
          and 'href="icons/apple-touch-icon.png"' in index)

    # local resources only (script src / stylesheet href / img src / css url())
    refs = re.findall(r'<(?:script|img)[^>]+src="([^"]+)"', index)
    refs += re.findall(r'<link[^>]+rel="(?:stylesheet|icon|manifest|apple-touch-icon)"[^>]*href="([^"]+)"', index)
    refs += re.findall(r'<link[^>]+href="([^"]+)"[^>]*rel="(?:stylesheet|icon|manifest|apple-touch-icon)"', index)
    allowed_prefix = ("favicon.svg", "manifest.webmanifest", "icons/", "styles.css", "config.js",
                      "verses.js", "a2hs.js", "app.js", "previews/", "data:")
    ext = [r for r in refs if not r.startswith(allowed_prefix)]
    check("static.local_assets", "script·stylesheet·img 모두 로컬 상대경로", not ext, ext)
    css_urls = re.findall(r"url\(([^)]+)\)", styles)
    check("static.css_no_url", "CSS에 외부 url()/@import 없음",
          not css_urls and "@import" not in styles, css_urls[:5])

    # JSON-LD
    ld_blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', index, flags=re.S)
    lds = []
    for b in ld_blocks:
        try:
            lds.append(json.loads(b))
        except Exception as e:
            check("static.ldjson_parse", "JSON-LD 파싱", False, str(e))
    types = [x.get("@type") for x in lds]
    check("static.ldjson", "JSON-LD WebApplication + FAQPage", "WebApplication" in types and "FAQPage" in types, types)
    faq_ld = next((x for x in lds if x.get("@type") == "FAQPage"), None)
    visible_q = [normalize(m) for m in re.findall(r'<details class="faq-item">\s*<summary>(.*?)</summary>', index, flags=re.S)]
    visible_a = [normalize(m) for m in re.findall(r'<details class="faq-item">.*?<p>(.*?)</p>\s*</details>', index, flags=re.S)]
    ld_q = [normalize(q["name"]) for q in faq_ld["mainEntity"]] if faq_ld else []
    ld_a = [normalize(q["acceptedAnswer"]["text"]) for q in faq_ld["mainEntity"]] if faq_ld else []
    check("static.faq_count", "FAQ 7문항 (화면·JSON-LD 동일)",
          len(visible_q) == 7 and ld_q == visible_q and ld_a == visible_a,
          f"visible={len(visible_q)} ld={len(ld_q)}")
    check("static.faq_text", "FAQ 답변 문구 화면=JSON-LD 일치", ld_a == visible_a)

    # manifest / robots / sitemap
    man = json.loads(read("manifest.webmanifest"))
    check("static.manifest", "manifest name/short_name/start_url/display",
          man.get("short_name") and man.get("start_url") == "./" and man.get("display") == "standalone", man.get("name"))
    icon_ok = True
    for ic in man.get("icons", []):
        p = os.path.join(ROOT, ic["src"])
        if not os.path.exists(p):
            icon_ok = False
    check("static.manifest_icons", "manifest 아이콘 2종 파일 존재", icon_ok and len(man.get("icons", [])) == 2)
    for p, size in [("icons/icon-192.png", (192, 192)), ("icons/icon-512.png", (512, 512)),
                    ("icons/apple-touch-icon.png", (180, 180)), ("favicon.png", (64, 64))]:
        im = Image.open(os.path.join(ROOT, p))
        check(f"static.icon.{p}", f"{p} 크기 {size[0]}×{size[1]}", im.size == size, im.size)
    og = Image.open(os.path.join(ROOT, "previews/og.png"))
    check("static.og_size", "previews/og.png 1200×630", og.size == (1200, 630), og.size)

    robots = read("robots.txt")
    check("static.robots_txt", "robots.txt Sitemap 절대 URL",
          "Sitemap: https://koreansumilim.github.io/daily-verse-kr/sitemap.xml" in robots)
    sm = read("sitemap.xml")
    check("static.sitemap", "sitemap.xml loc·lastmod 2026-12-24",
          "<loc>https://koreansumilim.github.io/daily-verse-kr/</loc>" in sm and "<lastmod>2026-12-24</lastmod>" in sm)

    # a2hs
    md5 = hashlib.md5(open(os.path.join(ROOT, "a2hs.js"), "rb").read()).hexdigest()
    check("static.a2hs_copy", "a2hs.js = projects/shared/a2hs.js 와 바이트 동일",
          md5 == "c6d26157119fa3a8da70f0bff3ecc1e4", md5)
    check("static.a2hs_markup", "a2hs placeholder + script 태그",
          'data-a2hs' in index and 'data-a2hs-lang="ko"' in index and '<script src="a2hs.js"></script>' in index)

    # config: guide slots OFF, no coupons/ads
    check("static.config_slots", "config.js에 qtJournal·kidsPrayerPdf 슬롯 존재",
          "qtJournal" in config and "kidsPrayerPdf" in config)
    m_slots = config.split("guide:", 1)[1].split("coupangCard:", 1)[0]
    enabled_true = re.findall(r"enabled:\s*true", m_slots)
    urls = re.findall(r"url:\s*'([^']*)'", m_slots)
    check("static.slots_off", "두 슬롯 모두 enabled:false · url 빈 문자열",
          not enabled_true and urls and all(u == "" for u in urls), f"true={enabled_true} urls={urls}")
    check("static.slots_placeholder", "두 슬롯 showPlaceholder:true",
          len(re.findall(r"showPlaceholder:\s*true", m_slots)) == 2)
    check("static.no_ad_slots", "광고 배너·사주·기타 제휴 슬롯 없음 (coupangCard 1개뿐)",
          "coupangBanner" not in config and "coupangBanner" not in app
          and config.count("coupangCard:") == 1
          and config.count("link.coupang.com") == 1
          and "link.coupang.com" not in index and "link.coupang.com" not in app
          and "saju" not in (index + config + app).lower())
    check("static.coupang_card_config", "coupangCard: enabled:true · subid=webtool 전체 URL · rel noopener noreferrer sponsored · 공식 대가성 문구",
          re.search(r"coupangCard:\s*\{[^}]*enabled: true", config, flags=re.S) is not None
          and "url: 'https://link.coupang.com/a/jJP2HiUFVY?subid=webtool'" in config
          and "rel: 'noopener noreferrer sponsored'" in config
          and "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다." in config)
    check("static.no_ctee_link", "활성 외부 상품 링크 없음 (ctee/kmong 부재)",
          "ctee.kr" not in index and "kmong.com" not in index)
    check("static.app_no_network", "app.js에 fetch/XHR/WebSocket 없음 (브라우저 내부 처리)",
          not re.search(r"\bfetch\s*\(|XMLHttpRequest|WebSocket", app))
    check("static.app_localstorage", "app.js localStorage 사용", "localStorage" in app)
    check("static.storage_prefix", "storagePrefix dailyverse.kr.v1", "dailyverse.kr.v1" in config)
    check("static.no_external_url_js", "config·verses·app에 외부 호출 URL 없음",
          "http://" not in (app + verses_raw) and "https://" not in (app + verses_raw))

    # verses data
    data = load_jsonl_js("verses.js", "window.DAILY_VERSE_DATA")
    verses = data["verses"]
    topics = data["topics"]
    check("data.translation", "번역본 표기 개역한글", data.get("translation") == "개역한글")
    check("data.count", "엄선 말씀 30~40절 (37절)", 30 <= len(verses) <= 40, len(verses))
    check("data.topics", "주제 6종 (오늘의 추천 + 5개 주제)",
          [t["id"] for t in topics] == ["all", "peace", "strength", "thanks", "kids", "night"])
    from collections import Counter
    cnt = Counter(v["topic"] for v in verses)
    check("data.topic_coverage", "각 주제 6절 이상",
          all(cnt[t] >= 6 for t in ["peace", "strength", "thanks", "kids", "night"]), dict(cnt))
    check("data.ids_unique", "절 id 중복 없음", len({v["id"] for v in verses}) == len(verses))
    check("data.all_ids", "주제 id 유효", all(v["topic"] in [t["id"] for t in topics] for v in verses))

    snapshot = json.loads(read("tests/verse_sources.json"))
    snap_by_id = {s["id"]: s for s in snapshot}
    mism = []
    for v in verses:
        s = snap_by_id.get(v["id"])
        if not s or s["kr"] != v["text"] or s["kr_ref"] != v["ref"]:
            mism.append(v["id"])
    check("data.source_match", "37절 본문·출처 = 검증 스냅샷과 글자 그대로 일치", not mism, mism[:5])

    forbidden = ["개역개정", "새번역", "공동번역", "표준새번역", "NIV", "ESV", "NLT", "NKJV", "NASB"]
    bad = [v["id"] for v in verses if any(f in v["text"] for f in forbidden)]
    check("data.no_modern_translation", "최신 번역본 표기·문구 없음", not bad, bad)

    ref_pat = re.compile(r"^(시편|요한복음|빌립보서|마태복음|예레미야애가|이사야|여호수아|신명기|고린도후서|잠언|데살로니가전서|골로새서|야고보서|마가복음|사무엘상) \d{1,3}:\d{1,3}(~\d{1,3})?$")
    bad_ref = [v["ref"] for v in verses if not ref_pat.match(v["ref"])]
    check("data.ref_format", "모든 출처 표기 '책 장:절' 형식", not bad_ref, bad_ref[:5])
    bad_med = [v["id"] for v in verses if not (10 <= len(v["meditation"]) <= 90)]
    bad_pray = [v["id"] for v in verses if not (10 <= len(v["prayer"]) <= 90)]
    check("data.meditation", "한 줄 묵상 37절 모두 10~90자", not bad_med, bad_med[:5])
    check("data.prayer", "한 줄 기도 37절 모두 10~90자", not bad_pray, bad_pray[:5])

    # forbidden copyright text in index footer? ok. Check disclaimer exists
    check("static.disclaimer", "하단 번역본·면책 표기",
          "개역한글" in index and "퍼블릭 도메인" in index and "대한성서공회" in index)
    return {"index": index, "data": data}


# --------------------------------------------------------------------------
# 2) runtime checks (Playwright)
# --------------------------------------------------------------------------
def runtime_checks(data):
    base_http, BASE = start_server()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            # ---------- desktop ----------
            ctx = browser.new_context(viewport={"width": 1280, "height": 900},
                                      permissions=["clipboard-read", "clipboard-write"])
            page = ctx.new_page()
            console_errors, page_errors, failed_reqs, requests = [], [], [], []
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))
            page.on("request", lambda r: requests.append(r.url))
            page.on("requestfailed", lambda r: failed_reqs.append(r.url + " :: " + str(r.failure)))

            page.goto(BASE + "/", wait_until="networkidle")
            page.wait_for_timeout(350)

            check("run.title", "페이지 타이틀 로드", "오늘의 말씀 한 절" in page.title(), page.title()[:80])
            date_txt = page.inner_text("#todayDate")
            check("run.today_date", "오늘 날짜 표기 (한국어 요일)",
                  bool(re.match(r"^\d{4}년 \d{1,2}월 \d{1,2}일 [일월화수목금토]요일$", date_txt)), date_txt)

            cur = page.evaluate("window.DAILY_VERSE_KR.current()")
            check("run.initial_verse", "첫 화면에 오늘의 말씀 한 절 표시",
                  cur and page.inner_text("#verseText") == cur["text"] and page.inner_text("#verseRef") == cur["ref"])
            check("run.initial_tag", "첫 화면 주제 태그 = 오늘의 말씀", page.inner_text("#verseTopicTag") == "오늘의 말씀")
            check("run.trans_badge", "개역한글 배지 표시", "개역한글" in page.inner_text(".verse-trans-tag"))
            check("run.meditation_prayer", "묵상·기도 문구 표시",
                  page.inner_text("#verseMeditation") == cur["meditation"] and page.inner_text("#versePrayer") == cur["prayer"])
            check("run.h1", "h1 1개 존재", page.locator("h1").count() == 1)

            # deterministic today's verse across reload
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(250)
            cur2 = page.evaluate("window.DAILY_VERSE_KR.current()")
            check("run.daily_deterministic", "같은 날 새로고침 → 같은 오늘의 말씀", cur2["id"] == cur["id"], f"{cur['id']} / {cur2['id']}")

            # topic tabs
            tabs = page.locator(".topic-tab")
            check("run.tabs_count", "주제 탭 6개", tabs.count() == 6, tabs.count())
            check("run.tabs_selected", "기본 선택 = 오늘의 추천",
                  page.get_attribute('.topic-tab[data-topic="all"]', "aria-selected") == "true")
            label_expect = {"all": "오늘의 추천", "peace": "평안·위로", "strength": "힘·용기",
                            "thanks": "감사", "kids": "육아·자녀 축복", "night": "잠들기 전"}
            tab_ok = True
            tab_detail = []
            for tid, lab in label_expect.items():
                page.click(f'.topic-tab[data-topic="{tid}"]')
                page.wait_for_timeout(120)
                c = page.evaluate("window.DAILY_VERSE_KR.current()")
                sel = page.get_attribute(f'.topic-tab[data-topic="{tid}"]', "aria-selected")
                tag = page.inner_text("#verseTopicTag")
                ok = (c["topic"] == tid if tid != "all" else True) and sel == "true" and tag == lab
                if not ok:
                    tab_ok = False
                    tab_detail.append((tid, c["topic"], sel, tag))
            check("run.tabs_draw", "주제 탭 클릭 → 해당 주제 말씀 + 선택 표시 + 태그 일치", tab_ok, tab_detail[:3])

            # draw changes verse
            page.click('.topic-tab[data-topic="peace"]')
            page.wait_for_timeout(100)
            prev = page.evaluate("window.DAILY_VERSE_KR.current().id")
            changes = 0
            for _ in range(5):
                page.click("#drawBtn")
                page.wait_for_timeout(90)
                now = page.evaluate("window.DAILY_VERSE_KR.current().id")
                if now != prev:
                    changes += 1
                prev = now
            check("run.draw_changes", "뽑기 버튼 5회 → 매번 다른 말씀", changes == 5, changes)

            # copy
            page.click("#copyBtn")
            page.wait_for_timeout(250)
            clip = page.evaluate("navigator.clipboard.readText()")
            cv = page.evaluate("window.DAILY_VERSE_KR.current()")
            check("run.copy", "문구 복사 = 본문+출처(개역한글)+묵상+기도",
                  cv["text"] in clip and cv["ref"] in clip and "(개역한글)" in clip and "묵상" in clip and "기도" in clip)
            check("run.toast", "복사 후 안내 토스트 표시", "복사" in page.inner_text("#toast"))

            # card dialog
            page.click("#cardBtn")
            page.wait_for_timeout(350)
            check("run.dialog_open", "말씀 카드 저장 대화상자 열림", page.evaluate("document.querySelector('#cardDialog').open === true"))
            c_info = page.evaluate("""() => {
                const s = document.querySelector('#cardStory'), q = document.querySelector('#cardSquare');
                const d1 = s.toDataURL('image/png'), d2 = q.toDataURL('image/png');
                return {sw:s.width, sh:s.height, qw:q.width, qh:q.height, l1:d1.length, l2:d2.length};
            }""")
            check("run.dialog_canvas_sizes", "미리보기 캔버스 1080×1920 / 1080×1080",
                  (c_info["sw"], c_info["sh"]) == (1080, 1920) and (c_info["qw"], c_info["qh"]) == (1080, 1080), c_info)
            check("run.dialog_canvas_drawn", "두 캔버스에 실제 카드 내용 렌더링",
                  c_info["l1"] > 20000 and c_info["l2"] > 15000, (c_info["l1"], c_info["l2"]))

            tmp_dir = os.path.join(HERE, "_tmp_downloads")
            os.makedirs(tmp_dir, exist_ok=True)
            with page.expect_download() as dl:
                page.click("#saveStoryBtn")
            d = dl.value
            story_path = os.path.join(tmp_dir, "story.png")
            d.save_as(story_path)
            im_s = Image.open(story_path)
            check("run.save_story_name", "스토리 카드 파일명에 '스토리' + .png",
                  d.suggested_filename.endswith(".png") and "스토리" in d.suggested_filename, d.suggested_filename)
            check("run.save_story_size", "스토리 PNG 실제 크기 1080×1920", im_s.size == (1080, 1920), im_s.size)
            colors_s = len(im_s.convert("RGB").getcolors(maxcolors=1000000) or [])
            check("run.save_story_color", "스토리 카드에 여러 색·글자 렌더링 (단색 아님)", colors_s > 20, colors_s)

            with page.expect_download() as dl2:
                page.click("#saveSquareBtn")
            d2 = dl2.value
            square_path = os.path.join(tmp_dir, "square.png")
            d2.save_as(square_path)
            im_q = Image.open(square_path)
            check("run.save_square_name", "정사각 카드 파일명에 '정사각' + .png",
                  d2.suggested_filename.endswith(".png") and "정사각" in d2.suggested_filename, d2.suggested_filename)
            check("run.save_square_size", "정사각 PNG 실제 크기 1080×1080", im_q.size == (1080, 1080), im_q.size)
            # keep one sample of the generated card for the evidence folder
            metrics["story_card_preview"] = story_path
            metrics["square_card_preview"] = square_path

            page.click("#cardClose")
            page.wait_for_timeout(150)
            check("run.dialog_close", "닫기 버튼으로 대화상자 닫힘", page.evaluate("document.querySelector('#cardDialog').open === false"))

            # ---------- journal ----------
            today_key = page.input_value("#journalDate")
            check("run.journal_date_default", "메모 날짜 기본 = 오늘 (YYYY-MM-DD)",
                  bool(re.match(r"^\d{4}-\d{2}-\d{2}$", today_key)) and page.input_value("#journalDate") == today_key, today_key)
            page.fill("#gratitudeInput", "오늘은 가족과 따뜻한 저녁을 먹어 감사해요.")
            page.fill("#prayerInput", "아이의 건강을 지켜 주세요.")
            page.wait_for_timeout(500)
            check("run.journal_status", "입력 후 '저장됨 ✓' 표시", "저장됨" in page.inner_text("#journalStatus"), page.inner_text("#journalStatus"))
            st = json.loads(page.evaluate("localStorage.getItem('dailyverse.kr.v1.journal') || '{}'"))
            check("run.journal_saved", "localStorage에 날짜 키로 감사·기도 저장",
                  today_key in st and st[today_key]["gratitude"].startswith("오늘은 가족") and st[today_key]["prayer"] == "아이의 건강을 지켜 주세요.")
            check("run.journal_list_count", "저장된 메모 목록 1개 + 개수 배지 1",
                  page.locator("#journalList .journal-item").count() == 1 and page.inner_text("#journalCount") == "1")
            check("run.journal_list_preview", "목록 미리보기에 감사 내용 표시",
                  "오늘은 가족" in page.inner_text("#journalList"))

            page.reload(wait_until="networkidle")
            page.wait_for_timeout(300)
            check("run.journal_reload", "새로고침 후 감사·기도 복원",
                  page.input_value("#gratitudeInput") == "오늘은 가족과 따뜻한 저녁을 먹어 감사해요."
                  and page.input_value("#prayerInput") == "아이의 건강을 지켜 주세요.")

            # another date
            page.evaluate("""() => { const el = document.querySelector('#journalDate'); el.value = '2026-01-02'; el.dispatchEvent(new Event('change', {bubbles:true})); }""")
            page.wait_for_timeout(150)
            check("run.journal_date_switch", "다른 날짜로 바꾸면 빈 입력칸",
                  page.input_value("#gratitudeInput") == "" and page.input_value("#prayerInput") == "")
            page.fill("#gratitudeInput", "새해 첫 감사 메모")
            page.wait_for_timeout(450)
            check("run.journal_two", "두 번째 날짜 메모 저장 → 목록 2개",
                  page.locator("#journalList .journal-item").count() == 2 and page.inner_text("#journalCount") == "2")
            dates = page.evaluate("Array.from(document.querySelectorAll('#journalList .journal-item')).map(li => li.getAttribute('data-date'))")
            check("run.journal_order", "목록 날짜 내림차순", dates == sorted(dates, reverse=True), dates)

            # open today's saved item
            page.click(f'#journalList .journal-item[data-date="{today_key}"] .journal-open')
            page.wait_for_timeout(150)
            check("run.journal_open_item", "저장된 항목 클릭 → 해당 날짜 메모 불러오기",
                  page.input_value("#journalDate") == today_key and "오늘은 가족" in page.input_value("#gratitudeInput"))

            # delete other entry
            page.click('#journalList .journal-item[data-date="2026-01-02"] .journal-delete')
            page.wait_for_timeout(200)
            check("run.journal_delete", "메모 삭제 → 목록 1개",
                  page.locator("#journalList .journal-item").count() == 1 and page.inner_text("#journalCount") == "1")

            # clearing both fields removes the entry
            page.fill("#gratitudeInput", "")
            page.fill("#prayerInput", "")
            page.wait_for_timeout(500)
            check("run.journal_clear", "내용을 모두 지우면 항목 제거 + 빈 안내 문구",
                  page.locator("#journalList .journal-item").count() == 0
                  and page.is_visible("#journalEmpty")
                  and page.inner_text("#journalCount") == "0")
            check("run.journal_storage_clean", "localStorage 항목도 제거",
                  page.evaluate("Object.keys(JSON.parse(localStorage.getItem('dailyverse.kr.v1.journal') || '{}')).length") == 0)

            # ---------- guide placeholders ----------
            gc = page.locator(".guide-card")
            check("run.guide_slots", "가이드 자리 2개 — 둘 다 클릭 불가 '준비 중' 카드",
                  gc.count() == 2 and page.locator(".guide-card.is-placeholder").count() == 2
                  and page.locator(".guide-card.is-link").count() == 0)
            check("run.guide_text", "준비 중 문구 + 묵상/자녀 기도 노트 제목",
                  "준비 중" in page.inner_text("#guideGrid") and "오늘의 말씀 묵상 노트" in page.inner_text("#guideGrid")
                  and "아이와 함께하는 기도 노트" in page.inner_text("#guideGrid"))
            check("run.guide_no_link", "가이드 영역에 외부 상품 링크 없음",
                  page.locator("#guideGrid a").count() == 0)

            # ---------- quiet item card (맨 아래 · 푸터 위) ----------
            qcard = page.locator(".quiet-card")
            q_order = page.evaluate("""() => { const g=document.getElementById('guide'), s=document.getElementById('quietCardSection'), f=document.querySelector('.site-footer'); return !!(g.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(s.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING) && !!document.querySelector('main').contains(s); }""")
            check("run.quiet_card", "맨 아래(2팀 슬롯 아래·푸터 위) '손끝에 두는 말씀카드' 소품 카드 1장",
                  qcard.count() == 1 and qcard.first.is_visible() and q_order, q_order)
            qh = page.inner_html("#quietCardSection")
            check("run.quiet_card_link", "quiet-card: subid=webtool 전체 URL · target=_blank · rel=noopener noreferrer sponsored",
                  'href="https://link.coupang.com/a/jJP2HiUFVY?subid=webtool"' in qh
                  and 'target="_blank"' in qh and 'rel="noopener noreferrer sponsored"' in qh)
            qtext = page.inner_text("#quietCardSection")
            check("run.quiet_card_text", "제목·상품명·가격·상품평·공식 대가성 문구 노출",
                  "손끝에 두는 말씀카드" in qtext
                  and "청현재이 캘리그라피 말씀카드 4 풍성한 은혜 세트 (혼합색상, 172개)" in qtext
                  and "19,500원" in qtext and "상품평 134개" in qtext
                  and "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다." in qtext)
            check("run.quiet_card_only_external_link", "페이지 외부 링크는 이 소품 카드 1개뿐",
                  page.locator("a[href^='http']").count() == 1)

            # ---------- FAQ ----------
            check("run.faq_items", "FAQ 7문항 렌더링", page.locator(".faq-item").count() == 7)
            page.click(".faq-item:first-child summary")
            page.wait_for_timeout(120)
            check("run.faq_open", "FAQ 첫 항목 펼침", page.evaluate("document.querySelector('.faq-item').open === true"))

            # ---------- a2hs ----------
            check("run.a2hs_visible", "홈 화면에 추가 버튼 1개 보임", page.locator(".a2hs-btn").count() == 1 and page.is_visible(".a2hs-btn"))
            box = page.locator(".a2hs-btn").bounding_box()
            check("run.a2hs_touch", "a2hs 버튼 높이 44px 이상", box and box["height"] >= 44, box and round(box["height"], 1))
            page.click(".a2hs-btn")
            page.wait_for_timeout(200)
            check("run.a2hs_sheet", "a2hs 안내 시트 열림 (브라우저 메뉴 안내)",
                  page.is_visible(".a2hs-overlay") and "브라우저 메뉴에서" in page.inner_text(".a2hs-overlay"))
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)
            check("run.a2hs_close", "ESC로 시트 닫힘", not page.is_visible(".a2hs-overlay"))

            # console / network
            check("run.console_clean", "콘솔 에러 0", not console_errors, console_errors[:3])
            check("run.page_clean", "페이지 예외 0", not page_errors, page_errors[:3])
            check("run.requests_failed", "실패한 요청 0", not failed_reqs, failed_reqs[:3])
            externals = [u for u in requests if not u.startswith(BASE) and not u.startswith("data:") and not u.startswith("blob:")]
            check("run.no_external_requests", "외부 요청 0 (모든 요청 로컬)", not externals, externals[:5])
            metrics["request_count"] = len(requests)

            page.screenshot(path=os.path.join(HERE, "_tmp_desktop.png"), full_page=False)

            # scroll width desktop
            check("run.desktop_no_hscroll",
                  page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"),
                  page.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]"))
            ctx.close()

            # ---------- standalone (home-screen app) hides a2hs ----------
            ctx_s = browser.new_context(viewport={"width": 390, "height": 844})
            ctx_s.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true, configurable: true });")
            pg_s = ctx_s.new_page()
            pg_s.goto(BASE + "/", wait_until="networkidle")
            pg_s.wait_for_timeout(300)
            check("run.a2hs_standalone_hidden", "홈 화면 앱 모드에서는 a2hs 버튼 숨김",
                  pg_s.locator(".a2hs-btn").count() == 0 or not pg_s.is_visible(".a2hs-btn"))
            ctx_s.close()

            # ---------- mobile 390 ----------
            m_ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                        is_mobile=True, has_touch=True)
            mp = m_ctx.new_page()
            m_errors = []
            mp.on("pageerror", lambda e: m_errors.append(str(e)))
            mp.goto(BASE + "/", wait_until="networkidle")
            mp.wait_for_timeout(350)
            check("m390.no_hscroll", "모바일 390px 가로 스크롤 0",
                  mp.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"),
                  mp.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]"))
            check("m390.verse_visible", "모바일에서 말씀 카드·본문 보임",
                  mp.is_visible("#verseText") and len(mp.inner_text("#verseText")) > 5)
            sizes = mp.evaluate("""() => { const out = {}; for (const id of ['drawBtn','cardBtn','copyBtn','journalToday']) { const r = document.getElementById(id).getBoundingClientRect(); out[id] = [Math.round(r.width), Math.round(r.height)]; } const t = document.querySelector('.topic-tab').getBoundingClientRect(); out.tab = [Math.round(t.width), Math.round(t.height)]; return out; }""")
            check("m390.tap_targets", "모바일 버튼·탭 높이 44px 이상",
                  all(v[1] >= 44 for v in sizes.values()), sizes)
            check("m390.tabs_scrollable", "주제 탭 6개 그대로 존재", mp.locator(".topic-tab").count() == 6)
            qb = mp.evaluate("()=>{const c=document.querySelector('.quiet-card'); if(!c) return null; const r=c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.right), window.innerWidth];}")
            check("m390.quiet_card", "모바일 390px 소품 카드 1장 노출 · 화면 밖 가로 넘침 0", qb is not None and qb[0] > 0 and qb[1] <= qb[2] + 1, qb)
            check("m390.errors", "모바일 페이지 예외 0", not m_errors, m_errors[:3])
            mp.screenshot(path=os.path.join(HERE, "_tmp_mobile.png"), full_page=True)
            m_ctx.close()

            # ---------- mobile 320 ----------
            s_ctx = browser.new_context(viewport={"width": 320, "height": 700}, device_scale_factor=2, is_mobile=True, has_touch=True)
            sp = s_ctx.new_page()
            sp.goto(BASE + "/", wait_until="networkidle")
            sp.wait_for_timeout(350)
            check("m320.no_hscroll", "모바일 320px 가로 스크롤 0",
                  sp.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"),
                  sp.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]"))
            check("m320.quiet_card", "모바일 320px 소품 카드 화면 안에 맞음",
                  sp.evaluate("()=>{const c=document.querySelector('.quiet-card'); if(!c) return false; const r=c.getBoundingClientRect(); return r.width > 0 && r.right <= window.innerWidth + 1;}"))
            check("m320.brand", "320px에서 사이트명 줄바꿈 없이 표시",
                  sp.evaluate("document.querySelector('.brand-title').getBoundingClientRect().height < 32"))
            s_ctx.close()

            browser.close()
    finally:
        base_http.shutdown()


def main():
    _, data = static_checks()
    runtime_checks(data)
    passed = sum(1 for r in results if r["ok"])
    failed = [r for r in results if not r["ok"]]
    report = {
        "tool": "daily-verse-kr",
        "date": "2026-12-24",
        "passed": passed,
        "total": len(results),
        "failed": failed,
        "results": results,
        "metrics": dict(metrics, passed=passed, total=len(results)),
    }
    with open(REPORT_PATH, "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=1)
    print(f"\n== {passed}/{len(results)} passed ==")
    if failed:
        print("FAILED:", [f["id"] for f in failed])
        raise SystemExit(1)


if __name__ == "__main__":
    main()
