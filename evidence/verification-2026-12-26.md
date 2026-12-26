# Fuel, EV & Commute Cost Lab — 배포 검증 기록 (2026-12-26)

- 라이브: https://come0100-jpg.github.io/fuel-ev-commute-lab/ (HTTP 200, `main` /(root) GitHub Pages)
- 저장소: https://github.com/come0100-jpg/fuel-ev-commute-lab (공개)
- 최종 자산 버전: `?v=20261226e`, Service Worker `fec-v5`
- 커밋: `6815824` 최초 배포 → `a7cdc4f` URL 단위·통화 설정 시 저장 입력값 환산·참고 단가 반올림·설정 저장·로컬 오류 수집기 (`v=20261226b`, `fec-v2`) → `01e8fc8` 인쇄 리포트 라벨 수정·1페이지 인쇄 CSS·EV 충전 요금 입력 세로 배치·환율 입력 폭·금액 3자리 반올림·예시 시나리오 이름 번역 (`v=20261226c`, `fec-v3`) → `c0abf53` 알리 제휴 용품 5종 연결 (`v=20261226d`, `fec-v4`) → `cdb218b` 한국어 최저 유지비 문구 다듬기·임시 390 미리보기 (`v=20261226e`, `fec-v5`) → `dddee12` 문서·증빙·임시 미리보기 삭제

## 배포 파일 (모두 HTTP 200)
`index.html` · `style.css` · `app.js` · `manifest.webmanifest` · `sw.js` · `icon-192.png` · `icon-512.png` · `robots.txt` · `sitemap.xml` · `privacy.html` · `terms.html` · `contact.html` · `.nojekyll` (+ `README.md` · `evidence/` · `verify_calculations.py`)

## Python 독립 검산 (`verify_calculations.py`, 113/113 통과)
- 단위: 1 mi = 1.609344 km, 1 US gal = 3.785411784 L, 1 km/L = 2.35214583 mpg, 10 km/L = 23.521 mpg, 30 mpg = 12.754 km/L, 5 L/100km = 20 km/L, 5.5 km/kWh = 3.418 mi/kWh, 3.4 mi/kWh = 5.472 km/kWh, 18 kWh/100km = 5.556 km/kWh
- 출퇴근 KR 가솔린(25 km 편도·5일·12 km/L·₩1,680/L): 하루 50 km·4.1667 L·₩7,000 / 주 ₩35,000 / 월 ₩151,666.67 / 연 ₩1,820,000 / 5년 ₩9,100,000 / 1km당 ₩140 / CO₂ 2,502.5 kg
- 통행료 ₩3,000/일: 하루 ₩10,000 / 월 ₩216,666.67 / 연 ₩2,600,000 / 1km당 ₩200
- 출퇴근 KR EV(5.5 km/kWh·가정 ₩280 80% + 공공 ₩420 20% = **₩308/kWh**): 하루 9.0909 kWh·₩2,800 / 월 ₩60,666.67 / 연 ₩728,000 / 1km당 ₩56 / CO₂ 1,063.6 kg
- 출퇴근 US 가솔린(15 mi 편도·30 mpg·$3.22/gal): 하루 $3.22 / 월 $69.77 / 연 $837.20 / 1마일당 $0.1073 / CO₂ 2,273.5 kg
- 출퇴근 경유 L/100km(20 km 편도·5 L/100km·₩1,520/L): 하루 2 L·₩3,040 / 연 ₩790,400 / CO₂ 1,393.6 kg
- 비교 KR: 가솔린 ₩2,100,000 / 하이브리드 ₩1,260,000 / 전기차 **₩840,000**, 가솔린 대비 연 ₩1,260,000 절약, 본전 EV **11.11년**(14,000,000÷1,260,000)·하이브리드 **4.17년**(3,500,000÷840,000), 5년 총비용 ₩40,500,000·₩39,800,000·₩48,200,000, CO₂ 2,887.5·1,732.5·1,227.3 kg
- 비교 US: 가솔린 $1,288 / 하이브리드 $822.13 / 전기차 **$818.82**(차이 $469.18), 본전 EV **21.31년**·하이브리드 **6.44년**, EV kWh 3,529.4/yr
- 본전 경계: 14M÷700k=20년, 차량가 저렴→`already`, 유지비 높음→`never`, 차량가 싸고 유지비 높음→`overtaken`(5,000÷100,000=0.05년), 차량가 없음→`noprice`
- 여행 KR(300 km 편도 왕복 600 km·12 km/L·₩1,680/L·통행료 ₩8,000·4명): 50 L·유류 ₩84,000·총 **₩92,000**·1인당 **₩23,000**(유류 몫 ₩21,000)·1km당 ₩153.33·CO₂ 115.5 kg·주유 0회
- 주유·충전 횟수: 1,000 km/400 km → 2회, 400 km/400 km → 0회, 300 km 편도/100 km → 2회
- 여행 EV(500 km 편도 왕복 1,000 km·5.5 km/kWh·₩420/kWh·2명): 181.82 kWh·₩76,363.64·1인당 ₩38,181.82·충전 2회·CO₂ 81.8 kg
- 여행 US(200 mi 편도 왕복 400 mi·30 mpg·$3.22/gal·$8·4명): 13.333 gal·$42.93·총 $50.93·1인당 $12.73·1마일당 $0.127
- 전체 결과 `evidence/verification-results.json`. JavaScript 문법은 `esprima 4.0.1`로 검증, HTML `data-i18n` 149개 키·JS `t()/tpl()` 키 모두 `STR`(281키)에 존재(누락 0).

## 라이브 Chrome 검증 결과 (2026-12-26, 실제 페이지 DOM·dataLayer 실측)
- **EN 기본(미국·야드법)**: 출퇴근 15 mi 편도·30 mpg·$3.22/gal → 월 **$69.8**·하루 $3.22·주 $16.1·연 $837·5년 $4,186·1마일 $0.11·월 21.7 gal·CO₂ 2.3 t — Python 기대값과 일치. 비교: $1,288/$822/$819, 최저 EV "saves $469/yr", 본전 EV 21.3년·하이브리드 6.4년, 5년 총비용 $34,440·$35,111·$42,094
- **KR(미터법·KRW)**: 출퇴근 **₩151,667/월**·₩7,000/일·₩35,000/주·₩1,820,000/년·₩9,100,000/5년·₩140/km·90.3 L/월·2.5 t — 비교 ₩2,100,000/₩1,260,000/₩840,000, EV 평균 ₩308/kWh, "전기차 유지비가 가장 낮습니다: 연 ₩840,000 — 휘발유차보다 연 ₩1,260,000 절약", 본전 EV 11.1년·하이브리드 4.2년, 5년 총비용 ₩40,500,000·₩39,800,000·₩48,200,000
- **차량 전환**: 출퇴근 가솔린→전기차 → 연비 단위 선택지 km/kWh·mi/kWh·kWh/100km로 교체, 가정 ₩280·공공 ₩420·80% → 평균 ₩308/kWh, 월 ₩60,667·연 ₩728,000·₩56/km·CO₂ 1.1 t
- **단위 토글**: 미터법→야드법 변환(25 km→15.53 mi, 5.5 km/kWh→3.42 mi/kWh) 후 연간 비용 유지(반올림 오차 0.1% 이내) → 되돌리면 25 km→24.99 km. 통화 KRW↔USD(환율 1,450): ₩280/kWh→$0.19 → 다시 ₩275로 반올림 오차가 있던 것을 금액 3자리 반올림(`roundPrice`)으로 보완(0.193↔280). URL `?unit=&cur=`도 저장된 입력값을 환산해 적용(미국 기본값→한국 URL: 15 mi→24.1 km, 30 mpg→12.8 km/L, $3.22/gal→₩1,233/L → 하루 ₩4,669=$3.22 동일)
- **여행**: 300 km 편도 왕복·가솔린·4명·통행료 ₩8,000 → 총 ₩92,000·1인당 ₩23,000·유류 몫 ₩21,000·1km당 ₩153·주유 "필요 없음" — "공유 문구 복사" 토스트 "클립보드에 복사했습니다." 확인
- **저장 시나리오**: 이름 입력 후 저장(3개, 토스트 "시나리오를 저장했습니다."), 첫 시나리오 불러오기(설정 USD·야드법으로 전환 + 요약 갱신 + 토스트), 삭제(2개, 토스트) 확인. 첫 방문 시 예시 2개 자동 생성(`nameKey`로 언어 전환 시 이름도 번역), "예시 시나리오 추가" 동작 확인
- **인쇄/PDF**: 인쇄 버튼 → **1페이지 PDF**(`evidence/print-report-sample.pdf`, 238 KB) — 출퇴근 조건·연비·단가·하루/주/월/연/5년/1km당/에너지/CO₂, 3차종 비교표(연간·5년·1km당·CO₂·5년 총비용·본전), 여행 정산표, 고지문까지 한 장. (초기 버전은 2페이지·`{dist}` 라벨 버그 → `01e8fc8`에서 수정)
- **JS 오류**: `window.__fecErrors` = `[]` (출퇴근·비교·여행·저장·인쇄·제휴 클릭 후에도 0건), `undefined`/`NaN` 텍스트 0건
- **390px 모바일**: 임시 `_preview390.html` iframe(390×844)으로 4탭(`#commute`, `#compare`, `#trip`, `#report`) 모두 `clientWidth 375 = scrollWidth 375`, 가로 넘침 0건 확인 후 임시 파일 삭제(라이브 404 예정 확인). 모바일 설정 바(단위·통화·환율·초기화)가 줄바꿈으로 정상 표시
- **PWA**: Service Worker 컨트롤 중(`navigator.serviceWorker.controller` true), 캐시 `fec-v5`, manifest 200
- **GA4 `G-DNGVSZ3SN9`** dataLayer 실측: `commute_calculate`, `compare_calculate`, `trip_calculate`, `tab_switch`, `reset_defaults`, `unit_switch`, `currency_switch`, `copy_summary`(trip·report), `scenario_save`(count 3), `scenario_load`, `scenario_delete`, `print_summary`, `lang_switch`, `theme_switch`, **`affiliate_click`**(`item: jump-starter`, `network: aliexpress`, `affiliate_tracking_id: utility-fuel-ev-gear`) 확인
- **발견·수정한 버그**: ① URL `?unit=&cur=`로 다른 단위·통화를 요청하면 저장된 입력값은 환산되지 않아 km·mpg·$ 값이 섞이던 문제 → 저장 입력을 먼저 기준 설정으로 읽고 단위·환율 환산 후 적용 ② 인쇄 리포트 첫 행 라벨이 `{dist}`로 출력 → `prInput` 키로 수정 ③ 인쇄 PDF 2페이지 → `@page` 여백·표 패딩 축소로 1페이지 ④ 설정 바 환율 입력이 100% 폭으로 늘어나던 CSS 우선순위 문제 → `.fx-input-wrap input[type="number"]` ⑤ EV 충전 요금 두 필드가 좁은 카드에서 어색하게 줄바꿈 → 세로 배치 ⑥ 금액 2자리 반올림으로 USD↔KRW 왕복 시 $0.19→₩275 드리프트 → `roundPrice`(10 미만 3자리) ⑦ 예시 시나리오 이름이 저장 당시 언어로 고정 → `nameKey` ⑧ 한국어 "전기차이(가) 가장 저렴" → "전기차 유지비가 가장 낮습니다"

## 알리익스프레스 제휴 (`utility-fuel-ev-gear`, Link Generator Ship to Korea + United States 경고 없음, `rel="sponsored nofollow noopener"` + EN/KR 고지문)
| # | 상품 | item | 제휴 링크 | KR/US 배송 확인 |
|---|---|---|---|---|
| 1 | BUTURE 5500A Car Jump Starter BC02 (150PSI 에어펌프 겸 점프스타터) | 1005010195544796 | https://s.click.aliexpress.com/e/_c3d26eHy | 경고 없음 · 라이브 클릭 → ko.aliexpress.com/item/1005010195544796.html?aff_fsk=_c3d26eHy (4.8★ 500+ sold, ₩68,953, Jan 06–15 도착 예정) |
| 2 | 150PSI 무선 타이어 인플레이터 (자동 정지·LED) | 1005013578683572 | https://s.click.aliexpress.com/e/_c4aznQII | 경고 없음 |
| 3 | 마그네틱 차량용 휴대폰 거치대 (범용) | 1005012577847276 | https://s.click.aliexpress.com/e/_c3459rsW | 경고 없음 (후보 1005007125140751 무선충전 거치대는 "미국 판매·홍보 불가"로 제외) |
| 4 | 성에 제거 스크레이퍼 겸 눈 브러시 (분리형) | 1005008090014690 | https://s.click.aliexpress.com/e/_c4bq4iSI | 경고 없음 |
| 5 | 840D 전기차 충전 케이블 보관 가방 | 1005012325935985 | https://s.click.aliexpress.com/e/_c3nBykM2 | 경고 없음 |

- 5개 모두 curl 302 → 해당 `item/<ID>`·`aff_fsk`·`sk` 일치 확인. Ad Center "Promote now"에서 트래킹 ID `utility-fuel-ev-gear`를 선택해 만든 링크.
- 라이브 `#gear-1` 클릭 → 새 탭에서 알리 상품 페이지 열림(aff_fsk=_c3d26eHy) 확인, `affiliate_click` 이벤트 전송 확인.

## Search Console (come0100@gmail.com)
- 속성 `https://come0100-jpg.github.io/fuel-ev-commute-lab/` 추가 → **소유권 자동 확인**(HTML 태그, Google 애널리틱스)
- `sitemap.xml` 제출 — 첫 수집 상태 "가져올 수 없음"(0페이지), 기존 13곳처럼 다음 날 "성공" 전환 재확인 필요
- URL 검사 → 홈 URL **색인 생성 요청 완료**("URL이 우선순위 크롤링 대기열에 추가되었습니다")
- 증빙: `evidence/search-console-verified.png`·`search-console-sitemap.png`·`search-console-index-requested.png`

## 상호 링크 (기존 13곳 푸터에 14호 링크 추가·재배포, 라이브 반영 확인)
`everyday-smart-tools` `53caf80` · `creator-text-tools` `6d9938f` · `quick-file-converter` `f772f5d` · `marathon-pace-lab` `c164016` · `qr-share-kit` `5765806` · `global-size-unit-converter` `7f64360` · `runlog-shoe-mileage` `b33d7d8` · `global-trip-cost-planner` `3b9e407` · `kr-benefit-calculator` `2dc1b7b` · `pay-loan-lab` `d61226f` · `calorie-fasting-lab` `a3f6ac7` · `subscription-audit-lab` `fbb5c38` · `timezone-business-day-lab` `7473970`
- 새 사이트 푸터에는 기존 13곳 + 네이버·영문 블로그 + Gumroad 5종·스토어 링크

## 스크린샷·증빙 파일
- `evidence/desktop-commute-ko.png` (한국어 데스크톱 출퇴근 계산·결과) · `evidence/desktop-compare-en.png` (영문 데스크톱 비교 카드·본전 요약)
- `evidence/dark-compare-en.png` · `evidence/dark-compare-ko.png` (다크 모드)
- `evidence/mobile-390-commute.png` · `mobile-390-commute-result.png` · `mobile-390-compare.png` (390px iframe 미리보기, 395×848 캡처)
- `evidence/print-report-sample.pdf` (1페이지) · `evidence/verification-results.json`
- `downloads/fuel-ev-commute-lab-desktop.png` · `fuel-ev-commute-lab-desktop-kr.png` · `fuel-ev-commute-lab-mobile.png` · `fuel-ev-commute-lab-print-report.pdf`

## 미확인 / 후속
- Search Console 사이트맵 "가져올 수 없음" → "성공" 전환은 다음 날 재확인 필요
- GitHub Pages CDN `max-age=600`으로 배포 직후 최대 10분간 이전 자산이 보일 수 있음
- 유류 단가·전기요금·차량 가격은 2026년 12월 기준 참고 기본값(화면·약관·FAQ 안내), 실시간 시세 연동 없음
- 저장소 생성과 Pages 활성화는 GitHub App 토큰 403으로 브라우저 `@come0100-jpg` 세션에서 수행(기존 방식과 동일)
- 브라우저 세션은 `browser_close`로 종료
