/* ==========================================================================
   오늘의 말씀 한 절 (daily-verse-kr) — 사이트 설정
   --------------------------------------------------------------------------
   이 파일만 고치면 사이트에 바로 반영됩니다. (빌드 없음)

   1) siteUrl — canonical·og:url 에 쓰는 절대 주소

   2) 2팀 크티 PDF 연결 자리 — guide.slots (qtJournal / kidsPrayerPdf)
      - 두 슬롯 모두 지금은 enabled: false / url: '' 상태입니다.
        비활성 상태에서는 아래 "함께 보면 좋은" 영역에 클릭되지 않는
        "준비 중" 안내 카드만 조용히 보입니다(showPlaceholder: true).
      - 상품이 준비되면 해당 슬롯의 url 에 크티(또는 크몽) 링크를 넣고
        enabled: true 로 바꾸면 카드가 링크 카드로 바뀝니다.
            url: 'https://ctee.kr/item/store/XXXXXX'
      - title / description / badge / priceLabel / ctaLabel 도 바로 교체됩니다.

   3) 이 사이트는 기독교 묵상 전용 무료 웹툴이며, 쿠팡 파트너스·사주·AI 진단기·
      일반 광고 배너는 의도적으로 하나도 넣지 않습니다. (광고 슬롯 자체가 없음)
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
        enabled: false,
        showPlaceholder: true,
        badge: '묵상 노트',
        title: '오늘의 말씀 묵상 노트',
        description: '하루 한 절을 붙이고 감사와 기도를 적는 묵상 저널 PDF가 준비 중입니다.',
        placeholderNote: '준비 중',
        priceLabel: '',
        ctaLabel: '묵상 노트 보기',
        url: '',
        rel: 'noopener noreferrer'
      },
      kidsPrayerPdf: {
        enabled: false,
        showPlaceholder: true,
        badge: '자녀 기도 노트',
        title: '아이와 함께하는 기도 노트',
        description: '아이와 함께 한 줄씩 적는 기도·축복 노트 PDF가 준비 중입니다.',
        placeholderNote: '준비 중',
        priceLabel: '',
        ctaLabel: '기도 노트 보기',
        url: '',
        rel: 'noopener noreferrer'
      }
    }
  }
};
