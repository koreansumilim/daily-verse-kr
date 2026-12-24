/* ==========================================================================
   오늘의 말씀 한 절 (daily-verse-kr) — 사이트 설정
   --------------------------------------------------------------------------
   이 파일만 고치면 사이트에 바로 반영됩니다. (빌드 없음)

   1) siteUrl — canonical·og:url 에 쓰는 절대 주소

   2) 2팀(KJI 출판) 크티 기독교 2종 연결 — guide.slots (qtJournal / kidsPrayerPdf)
      - 두 슬롯 모두 enabled: true / showPlaceholder: false 로 연결되어 있습니다.
        · qtJournal     → 2027 매일 QT · 감사 & 기도 노트 (크티 138279 · 4,900원)
        · kidsPrayerPdf → 아이를 위한 30일 축복 기도문 (크티 138282 · 4,900원)
      - 잠시 내리고 싶으면 해당 슬롯의 enabled 를 false 로 바꾸면 됩니다
        (showPlaceholder: true 로 두면 클릭되지 않는 "준비 중" 안내 카드로 표시됩니다).
      - url / title / description / badge / priceLabel / ctaLabel 도 바로 교체됩니다.

   3) 이 사이트는 기독교 묵상 전용 무료 웹툴이며, 사주·AI 진단기·일반 광고 배너는
      의도적으로 하나도 넣지 않습니다. 화면을 가리는 광고 배너는 없고, 페이지 맨 아래
      (2팀 슬롯 아래·푸터 위)에 "손끝에 두는 말씀카드" 소품 안내 카드 1장만
      쿠팡 파트너스 활동의 일환으로 조용히 안내합니다. (coupangCard.enabled 로 켜고 끔)
   ========================================================================== */

window.DAILY_VERSE_KR_CONFIG = {
  siteName: '오늘의 말씀 한 절',
  siteTagline: '주제별 성경 구절 뽑기 · 말씀 카드 · 감사·기도 메모',
  siteUrl: 'https://koreansumilim.github.io/daily-verse-kr/',
  storagePrefix: 'dailyverse.kr.v1',

  guide: {
    heading: '함께 보면 좋은 묵상 노트',
    lead: '말씀을 조금 더 오래 곁에 두고 싶은 날에 어울리는 노트입니다.',
    slots: {
      qtJournal: {
        enabled: true,
        showPlaceholder: false,
        badge: '묵상 노트',
        title: '2027 매일 QT · 감사 & 기도 노트',
        description: '개역한글(1961) 말씀과 함께 하루 한 줄 감사와 기도를 적는 묵상 저널 PDF입니다.',
        placeholderNote: '',
        priceLabel: '4,900원',
        ctaLabel: '크티에서 보기',
        url: 'https://ctee.kr/item/store/138279',
        rel: 'noopener noreferrer'
      },
      kidsPrayerPdf: {
        enabled: true,
        showPlaceholder: false,
        badge: '자녀 기도 노트',
        title: '아이를 위한 30일 축복 기도문',
        description: '아이와 함께 30일 동안 한 줄씩 기도하고 축복을 적는 PDF입니다. (개역한글 1961)',
        placeholderNote: '',
        priceLabel: '4,900원',
        ctaLabel: '크티에서 보기',
        url: 'https://ctee.kr/item/store/138282',
        rel: 'noopener noreferrer'
      }
    }
  },

  /* 맨 아래(2팀 슬롯 아래·푸터 위) 소품 안내 카드 1장 — 1팀(임영업) 발급·302 검증 링크
     (2026-12-24 · subid=webtool 전체 URL 그대로 유지 · 공식 대가성 문구는 카드 바로 아래 노출) */
  coupangCard: {
    enabled: true,
    eyebrow: '말씀을 곁에 두는 작은 소품',
    title: '손끝에 두는 말씀카드',
    description: '책상이나 식탁 한쪽에 두고, 마음이 쉬고 싶은 순간 꺼내 보기 좋은 캘리그라피 말씀카드예요.',
    product: '청현재이 캘리그라피 말씀카드 4 풍성한 은혜 세트 (혼합색상, 172개)',
    meta: '19,500원 · 상품평 134개 · 로켓배송',
    ctaLabel: '쿠팡에서 보기',
    url: 'https://link.coupang.com/a/jJP2HiUFVY?subid=webtool',
    rel: 'noopener noreferrer sponsored',
    disclosure: '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.'
  }
};
