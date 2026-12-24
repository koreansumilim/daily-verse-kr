# 오늘의 말씀 한 절 — 주제별 성경 구절 뽑기 (`daily-verse-kr`)

`https://koreansumilim.github.io/daily-verse-kr/`

기독교 묵상 전용 **무료 웹툴**입니다. 주제를 고르고 오늘의 성경 말씀 한 절을 뽑아 보고, 한 줄 묵상과 기도로 마음을 정리하고, 마음에 드는 말씀은 인스타 스토리·카톡 공유용 카드(PNG)로 저장하고, 감사·기도는 브라우저에만 조용히 메모할 수 있습니다. 2026-12-24 제작·배포.

> **저작권 원칙** — 성경 본문은 **개역한글(대한성서공회, 1961 · 퍼블릭 도메인)**만 사용합니다. 개역개정·새번역·공동번역 등 최신 번역본은 일절 사용하지 않았습니다. 묵상·기도 문구는 이 사이트를 위해 직접 작성한 참고용 글입니다.

## 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 히어로 · 주제 탭 6개 · 말씀 카드 · 감사·기도 메모 · 묵상 노트 자리 · FAQ 7문항 · JSON-LD(WebApplication·FAQPage) |
| `styles.css` | 웜크림·세이지·소프트올리브 파스텔, 명조/세리프 감성의 기도 노트 테마 (외부 폰트 0) |
| `app.js` | 말씀 뽑기 · 묵상/기도 · 복사 · Canvas 카드 PNG(스토리/정사각) · localStorage 메모 |
| `verses.js` | 엄선 말씀 **37절** (개역한글 검증본) + 주제 6종 + 한 줄 묵상·기도 |
| `config.js` | `siteUrl` · `storagePrefix` · 2팀 크티 PDF 슬롯 2개(`qtJournal`, `kidsPrayerPdf`) — 둘 다 `enabled:false` · 맨 아래 소품 안내 카드 `coupangCard` |
| `a2hs.js` | 「홈 화면에 추가」 공통 모듈 (`projects/shared/a2hs.js`와 바이트 동일, md5 `c6d26157…`) |
| `manifest.webmanifest` · `icons/` | PWA manifest + 192·512·apple-touch 아이콘 |
| `favicon.svg` · `favicon.png` | 올리브 책+새싹 아이콘 |
| `robots.txt` · `sitemap.xml` | 크롤링·사이트맵 (lastmod 2026-12-24) |
| `previews/og.png` | OG 이미지 1200×630 |
| `tests/verify.py` · `tests/verse_sources.json` | 로컬 Playwright 전수 검증 · 37절 원문 대조 스냅샷 |

## 기능

- **주제별 1분 말씀 뽑기** — `오늘의 추천` · `평안·위로` · `힘·용기` · `감사` · `육아·자녀 축복` · `잠들기 전`
  - 화면을 열면 오늘 날짜로 정해진 **오늘의 말씀** 한 절이 먼저 보입니다(같은 날 새로고침해도 동일).
  - 주제를 누르면 그 주제에서 한 절을 바로 뽑고, `말씀 한 절 뽑기`를 누르면 같은 주제에서 직전 절을 피해 다시 뽑습니다.
- **말씀마다 한 줄 묵상 + 한 줄 기도** — 37절 모두 개별 작성.
- **말씀 카드 저장** — 순수 Canvas API로 PNG 생성.
  - 스토리 카드 **1080×1920** (`오늘의말씀-시편23-1-스토리.png`)
  - 정사각 카드 **1080×1080** (`오늘의말씀-시편23-1-정사각.png`)
  - 카드에는 본문 · 출처(`시편 23:1 · 개역한글`) · 묵상 · 기도와 작은 브랜드 한 줄만 들어갑니다(과한 워터마크 없음).
  - 휴대폰에서는 Web Share(파일)를 지원하면 공유 시트로, 아니면 바로 다운로드됩니다.
- **문구 복사** — 본문·출처(개역한글)·묵상·기도를 한 번에 복사.
- **나의 감사·기도 메모** — 날짜별로 감사·기도를 적으면 260ms 디바운스로 자동 저장(`localStorage` 키 `dailyverse.kr.v1.journal`). 저장된 날짜 목록(미리보기·불러오기·삭제), 오늘 날짜로 돌아가기. 서버 전송 0 · 로그인 0.
- **홈 화면에 추가** — 푸터의 작은 `홈 화면에 추가` 버튼 1개(`a2hs.js`).
- **광고 배너 없음** — 화면을 가리는 광고 배너·사주·AI 진단기 슬롯은 없습니다. 페이지 맨 아래(2팀 슬롯 아래·푸터 위)에 「손끝에 두는 말씀카드」 소품 안내 카드 1장만 쿠팡 파트너스 활동의 일환으로 조용히 소개합니다(카드 바로 아래 공식 대가성 문구 노출).

## 성경 본문 정확성 검증 (2026-12-24)

- **출처**: 대한성서공회 공개 본문(holybible·bible.bskorea 교차 확인)을 수록한 `crizin/bible-db` `krv_holybible.jsonl`(개역한글 1961)을 **글자 그대로** 수집. `thiagobodruk/bible ko_krv.json`과도 대조.
- **일치 확인**: 37절 모두 원문과 표기(장:절)를 `tests/verse_sources.json`에 스냅샷으로 저장하고, `tests/verify.py`가 `verses.js`와 **글자 그대로 일치**하는지 매번 검사합니다.
- 표기 규칙: 화면 카드에 `개역한글` 배지 + 출처, Canvas 카드에 `시편 23:1 · 개역한글`, 복사 문구에 `(개역한글)`, 하단에 번역본·면책 줄.
- 금지 번역본 문구(개역개정·새번역·공동번역·NIV·ESV·NLT·NKJV 등)가 본문에 없는지 자동 검사합니다.

| 주제 | 절 수 | 예시 |
| --- | ---: | --- |
| 평안·위로 | 8 | 시편 23:1, 요한복음 14:27, 빌립보서 4:6~7, 마태복음 11:28 |
| 힘·용기 | 7 | 이사야 41:10, 여호수아 1:9, 빌립보서 4:13, 잠언 3:5~6 |
| 감사 | 7 | 데살로니가전서 5:18, 시편 100:4, 시편 118:24 |
| 육아·자녀 축복 | 8 | 시편 127:3, 잠언 22:6, 이사야 54:13, 마가복음 10:14 |
| 잠들기 전 | 7 | 시편 4:8, 시편 121:3~4, 시편 91:1~2, 시편 131:2 |
| **합계** | **37** | |

## 전자책 슬롯 — `config.js` `guide.slots` (둘 다 준비 중)

2팀(`KJI 출판`) 크티 PDF가 준비되면 **URL만 넣고 `enabled: true`** 로 바꾸면 됩니다. 지금은 둘 다 비활성이라 클릭되지 않는 `준비 중` 카드만 보입니다.

```js
guide: {
  slots: {
    qtJournal:     { enabled: false, url: '', title: '오늘의 말씀 묵상 노트', ... },
    kidsPrayerPdf: { enabled: false, url: '', title: '아이와 함께하는 기도 노트', ... }
  }
}
```

- `qtJournal` → 2팀 《오늘의 말씀 묵상 노트》 자리
- `kidsPrayerPdf` → 2팀 《아이와 함께하는 기도 노트》 자리
- `showPlaceholder: false` 로 바꾸면 해당 카드가 아예 숨겨집니다.

## 맨 아래 소품 안내 카드 — `config.js` `coupangCard` (2026-12-24 반영)

1팀(`임영업`)이 발급·302 검증한 쿠팡 파트너스 단축 링크를 페이지 맨 아래(2팀 슬롯 아래·푸터 위)에 **따뜻한 웜크림·세이지 톤의 소품 안내 카드 1장**(「손끝에 두는 말씀카드」)으로 조용히 소개합니다.

- 상품: 청현재이 캘리그라피 말씀카드 4 풍성한 은혜 세트 (혼합색상, 172개) · 19,500원 · 상품평 134개 (2026-12-24 기준)
- 링크: `https://link.coupang.com/a/jJP2HiUFVY?subid=webtool` (`target="_blank" rel="noopener noreferrer sponsored"`) — `subid=webtool` 포함 전체 URL 그대로 사용
- 카드 바로 아래 공식 대가성 문구: `이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.`
- `coupangCard.enabled` 로 켜고 끌 수 있으며, `daily-verse-en`은 건드리지 않았습니다.

## 검증

```bash
python3 tests/verify.py   # → tests/report.json (모두 통과 시 exit 0)
```

정적 검사(파일·SEO·JSON-LD FAQ 일치·37절 원문 대조·슬롯 OFF·맨 아래 소품 카드 1장·외부 리소스 0) + Playwright 흐름(주제 탭·뽑기·복사·카드 PNG 2종 실제 크기·메모 저장/복원/삭제·a2hs·FAQ·소품 카드) + 반응형(1280·390·320)을 확인합니다.

## 로컬에서 보기

```bash
python3 -m http.server 8000   # 프로젝트 루트에서 실행 후 http://localhost:8000/
```

외부 요청·외부 폰트·빌드 도구가 전혀 없습니다. 정적 파일만으로 동작합니다.

## 배포 메모

- 저장소: `koreansumilim/daily-verse-kr` (public) — GitHub Pages `main / root`
- 루트 포털(`koreansumilim/koreansumilim.github.io`) 카드·`sitemap.xml`에 `https://koreansumilim.github.io/daily-verse-kr/` 추가
- GSC URL 접두어 속성 등록(HTML 태그 자동 확인) + `sitemap.xml` 제출
