# Fuel, EV & Commute Cost Lab — 유류비·전기차 충전비·출퇴근 비용 계산기 (유틸리티 14호)

출퇴근 유류비·전기차 충전비를 하루·주·월·연·5년으로 계산하고, 휘발유차·하이브리드·전기차의 연간/5년 유지비·근사 CO₂·본전 연수를 비교하며, 장거리 드라이브의 유류비·통행료·충전비를 동승자와 N빵(1인당 분담)하고, 시나리오 저장·복사·1페이지 인쇄 리포트까지 제공하는 무료 정적 웹앱(PWA)입니다. 모든 계산은 브라우저 안에서만 이루어지며 입력한 값은 어디에도 전송되지 않습니다.

- 라이브: https://come0100-jpg.github.io/fuel-ev-commute-lab/
- 저장소: https://github.com/come0100-jpg/fuel-ev-commute-lab (공개, `main` 브랜치 `/(root)` GitHub Pages)
- 최종 자산 버전 `?v=20261226e`, Service Worker `fec-v5` — 상세 검증 기록은 `evidence/verification-2026-12-26.md`
- Python 교차 검산 스크립트: `verify_calculations.py` (113개 검사 113개 통과), 결과 JSON: `evidence/verification-results.json`

## 탭 구성

| # | 탭 | 해시 | 내용 |
|---|---|---|---|
| 01 | 출퇴근 비용 | `#commute` | 편도/왕복 입력, 거리(km/mi), 주당 출근일(연 52주), 차량 종류(가솔린·디젤·LPG·하이브리드·전기차), 연비(km/L·L/100km·mpg·km/kWh·mi/kWh·kWh/100km), 유류 단가 또는 전기차 가정/공공 급속 충전 요금 + 가정충전 비중 슬라이더 → 하루·주·월·연·5년 합계, 1km(마일)당 비용, 월 유류·충전비·통행료/주차비, 월 에너지 사용량, 연간 CO₂(근사) |
| 02 | 유류차·하이브리드·전기차 비교 | `#compare` | 같은 연간 주행거리로 가솔린·하이브리드·전기차의 연간·5년 유류·충전비, 1km(마일)당 비용, 연간 에너지, 근사 CO₂, 차량 가격(선택) 포함 5년 총비용, 휘발유차 대비 본전 연수를 나란히 비교. 전기차 가정/공공 충전 비중 슬라이더. "출퇴근 거리로 채우기" 버튼 |
| 03 | 장거리 유류비·N빵 | `#trip` | 편도 거리 + 왕복(×2) 토글, 차량 종류·연비·유류/충전 단가, 1회 주유·충전 주행거리 → 주유·충전 횟수 `ceil(총거리 ÷ 주행거리) − 1`, 통행료·주차비, 인원 → 총비용·1인당 금액·1인당 유류·충전비·필요 에너지·1km당 비용과 **공유용 정산 문구**(복사 버튼) |
| 04 | 저장 시나리오·리포트 | `#report` | 현재 3개 탭 입력값 + 단위·통화 설정을 이름 붙인 시나리오로 `localStorage`에 저장·불러오기·복사·삭제(첫 방문 시 예시 2개 자동 생성), 합쳐진 요약 텍스트 복사, 1페이지 인쇄/PDF 리포트(`@media print`), Gumroad 가계부 키트 카드 |

해시 딥링크 `#commute`, `#compare`, `#trip`, `#report`, `?lang=ko` / `?lang=en`(URL 파라미터가 `localStorage` 저장값보다 우선, **기본 EN**), `?tab=...`을 지원합니다.
단위·통화 URL 파라미터 `?unit=metric|imperial&cur=krw|usd&fx=1450`은 저장된 입력값을 실제 환산(단위 변환·환율 변환)해 적용합니다.
입력 딥링크 파라미터: `?d=&rt=0|1&wd=&vt=gasoline|diesel|lpg|hybrid|ev&eff=&effu=kml|l100|mpg|kmkwh|mikwh|kwh100&price=&home=&pub=&share=&extra=`(출퇴근),
`?cd=&cgaseff=&chybeff=&ceveff=&cgasprice=&cevhome=&cevpub=&cshare=&cgveh=&chveh=&ceveh=`(비교),
`?td=&trt=0|1&tvt=&teff=&teffu=&tprice=&trange=&textras=&tpass=`(여행).

## 계산 기준 (참고 기본값 — 2026년 12월, 모두 화면에서 수정 가능, 실시간 시세 아님)

| 항목 | 한국(KRW·미터법) 기본값 | 미국(USD·야드법) 기본값 |
|---|---|---|
| 유류 단가 | 가솔린 ₩1,680/L · 경유 ₩1,520/L · LPG ₩1,050/L | 가솔린 $3.22/gal · 경유 $3.90/gal · LPG $3.29/gal (기준 $0.85·$1.03·$0.87/L × 3.785411784) |
| 전기차 충전 | 가정 ₩280/kWh · 공공 급속 ₩420/kWh (가정충전 80% → 평균 ₩308/kWh) | 가정 $0.17/kWh · 공공 급속 $0.48/kWh (80% → $0.232/kWh) |
| 연비 | 가솔린 12 · 경유 15 · LPG 9 · 하이브리드 20 km/L · 전기차 5.5 km/kWh | 가솔린 30 · 경유 34 · LPG 21 · 하이브리드 47 mpg · 전기차 3.4 mi/kWh |
| 1회 주행거리(여행) | 700 / 800 / 450 / 900 / 400 km | 430 / 500 / 280 / 560 / 250 mi |
| 차량 가격(비교, 선택) | ₩30,000,000 / ₩33,500,000 / ₩44,000,000 | $28,000 / $31,000 / $38,000 |
| 기본 거리 | 출퇴근 25 km · 연간 15,000 km · 여행 300 km | 출퇴근 15 mi · 연간 12,000 mi · 여행 200 mi |
| 환율 기본값 | 1 USD = ₩1,450 (수정 가능, 통화 전환 시 사용) | — |

- **단위 변환 상수**: 1 mi = 1.609344 km, 1 US gal = 3.785411784 L, 1 km/L = 2.35214583 mpg, L/100km = 100 ÷ (km/L), mi/kWh = (km/kWh) ÷ 1.609344, kWh/100km = 100 ÷ (km/kWh).
- **출퇴근**: 편도 입력이면 하루 거리 = 편도 × 2. 연간 일수 = 주당 출근일 × 52. 하루 유류·충전비 = (하루 거리 ÷ 연비) × 단가(전기차는 가정·공공 충전 비중 가중 평균) + 하루 통행료·주차비. 주 = 하루 × 출근일, 연 = 하루 × 연간 일수, 월 = 연 ÷ 12, 5년 = 연 × 5 (물가·정비·감가 제외).
- **전기차 평균 충전 단가** = (가정 요금 × 가정충전 % + 공공 급속 요금 × (100 − %)) ÷ 100.
- **본전 연수** = (하이브리드·전기차 차량 가격 − 가솔린 차량 가격) ÷ (가솔린 연간 유류비 − 해당 차량 연간 유류·충전비). 유지비가 낮지 않으면 "유류비만으로는 불가", 차량 가격이 더 싸거나 같으면 "처음부터 더 저렴", 차량 가격은 싸지만 유지비가 더 높으면 "N년 뒤 가솔린이 역전", 차량 가격을 비우면 "본전 계산은 세 차량 차량가 입력 필요".
- **CO₂ 근사치**: 가솔린 2.31 kg/L, 경유 2.68 kg/L, LPG 1.51 kg/L, 하이브리드 2.31 kg/L(가솔린), 전기 0.45 kg/kWh(전력망 평균 근사).
- **여행**: 총거리 = 편도 × (왕복이면 2). 필요 에너지 = 총거리 ÷ 연비. 유류·충전비 = 필요 에너지 × 단가(전기차는 공공 급속 요금 기본). 주유·충전 횟수 = `max(0, ceil(총거리 ÷ 1회 주행거리) − 1)`(출발 시 만충 가정). 1인당 = (유류·충전비 + 통행료·주차비) ÷ 인원.
- 단위·통화 토글은 입력값을 실제로 환산하므로 결과(물리적 비용)가 유지됩니다. "기준값 초기화"는 현재 단위·통화의 참고 기본값으로 되돌립니다.

### Python 교차 검산 요약 (`verify_calculations.py`, 113/113 통과 — JS와 독립 구현)

- **출퇴근 KR 가솔린**: 25 km 편도·주 5일·12 km/L·₩1,680/L → 하루 50 km·4.1667 L·**₩7,000**, 주 ₩35,000, 월 **₩151,666.67**, 연 **₩1,820,000**, 5년 ₩9,100,000, 1km당 ₩140, 연간 CO₂ 2,502.5 kg
- **통행료 포함**: 하루 ₩3,000 추가 → 하루 ₩10,000, 월 ₩216,666.67, 연 ₩2,600,000, 1km당 ₩200
- **출퇴근 KR 전기차**: 25 km 편도·5.5 km/kWh·가정 ₩280(80%)+공공 ₩420(20%) → 평균 **₩308/kWh**, 하루 9.0909 kWh·₩2,800, 월 **₩60,666.67**, 연 ₩728,000, 1km당 ₩56, CO₂ 1,063.6 kg/년
- **출퇴근 US 야드법**: 15 mi 편도·30 mpg·$3.22/gal → 하루 30 mi·1 gal·**$3.22**, 연 **$837.20**, 월 $69.77, 1마일당 $0.1073, CO₂ 2,273.5 kg/년
- **경유 L/100km**: 20 km 편도·5 L/100km·₩1,520/L → 하루 2 L·₩3,040, 연 ₩790,400, CO₂ 1,393.6 kg
- **단위 전환 등가성**: 25 km↔15.534 mi, 12 km/L↔28.226 mpg, ₩1,680/L↔₩6,359.49/gal로 바꿔도 연간 비용 동일
- **비교 KR**: 15,000 km·가솔린 12 km/L(₩2,100,000)·하이브리드 20 km/L(₩1,260,000)·전기차 5.5 km/kWh·₩308/kWh(**₩840,000**) → 최저 전기차, 가솔린 대비 연 ₩1,260,000 절약. 본전: 전기차 ₩14,000,000 ÷ ₩1,260,000 = **11.11년**, 하이브리드 ₩3,500,000 ÷ ₩840,000 = **4.17년**. 5년 총비용(차량가 포함) ₩40,500,000 / ₩39,800,000 / ₩48,200,000. CO₂ 2,887.5 / 1,732.5 / 1,227.3 kg
- **비교 US**: 12,000 mi·30 mpg($1,288)·47 mpg($822.13)·3.4 mi/kWh·$0.232/kWh(₩환산 없음, **$818.82**) → 전기차 최저(차이 $469). 본전 전기차 **21.31년**, 하이브리드 **6.44년**
- **본전 경계**: 14M ÷ 700k = 20년(FAQ 예시), 차량가가 더 싸면 "처음부터 더 저렴", 유지비가 더 높으면 "불가", 차량가는 싸고 유지비가 비싸면 "역전(예: 5,000 ÷ 100,000 = 0.05년)", 차량 가격 비우면 `noprice`·5년 총비용 `null`
- **여행 KR**: 300 km 편도 왕복(600 km)·12 km/L·₩1,680/L·통행료 ₩8,000·4명 → 50 L·₩84,000, 총 **₩92,000**, 1인당 **₩23,000**(유류 몫 ₩21,000), 1km당 ₩153.33, CO₂ 115.5 kg, 주유 0회(1회 700 km)
- **주유 횟수**: 1,000 km·1회 400 km → 2회, 딱 배수(400 km/400 km) → 0회, 300 km 편도·1회 100 km → 2회
- **여행 전기차**: 500 km 편도 왕복(1,000 km)·5.5 km/kWh·₩420/kWh·2명 → 181.82 kWh·₩76,363.64, 1인당 ₩38,181.82, 2회 충전, CO₂ 81.8 kg
- **여행 US**: 200 mi 편도 왕복(400 mi)·30 mpg·$3.22/gal·통행료 $8·4명 → 13.333 gal·$42.93, 총 $50.93, 1인당 $12.73, 1마일당 $0.127
- **환율**: ₩1,680/L ÷ 1,450 = $1.1586/L, $3.22/gal × 1,450 = ₩4,669/gal

## 주요 기능

- English(기본) / 한국어 전환(모든 라벨·요약·리포트·용품 카드·푸터), 다크 모드(대비 보정), 390px 모바일 반응형(4탭 가로 넘침 0건)
- 공통 설정 바: 단위(미터법/야드법)·통화(KRW/USD)·환율 입력·기준값 초기화(항상 표시)
- 결과 복사(출퇴근·비교·여행·리포트·시나리오), 공유용 N빵 문구, 1페이지 인쇄용 리포트(`#print-summary`, A4 1장)
- PWA: `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `apple-touch-icon`, `sw.js`(`fec-v5`, same-origin network-first + 오프라인 캐시 fallback, 외부 요청 비캐시)
- GA4(`G-DNGVSZ3SN9`): `commute_calculate`, `compare_calculate`, `trip_calculate`, `tab_switch`, `example_click`, `reset_defaults`, `copy_summary`, `print_summary`, `scenario_save`, `scenario_load`, `scenario_delete`, `unit_switch`, `currency_switch`, `lang_switch`, `theme_switch`, `affiliate_click`(파라미터 `affiliate_tracking_id: utility-fuel-ev-gear`), `gumroad_click`
- 로컬 JS 오류 수집기 `window.__fecErrors`(전송 없음, 검증용) — 라이브 검증에서 오류 0건
- SEO: 메타 인증 태그(`7sjiQkniqBEq8O-aoL6-lUir7AMXsJ01keIUMbL_LYg`), Open Graph·Twitter, JSON-LD `WebApplication`, `sitemap.xml`, `robots.txt`, `privacy.html`, `terms.html`, `contact.html`(KR/EN)
- 푸터: Gumroad(`https://comealive8.gumroad.com`) 상품 5종 + 스토어, 네이버·영문 블로그, 기존 유틸리티 13곳 상호 링크
- 리포트 탭의 Gumroad 상품: `2027 Minimalist Budget & Expense Tracker Kit`(`https://comealive8.gumroad.com/l/2027-budget-expense-tracker-kit`, $5.99)

## 제휴 상품 (알리익스프레스, 트래킹 ID `utility-fuel-ev-gear`)

모든 카드에 `rel="sponsored nofollow noopener"` + EN/KR 고지문. 알리익스프레스 포털 Link Generator(**Ship to Korea + United States**)에서 배송 제한 경고가 없는 상품만 실었습니다(무선 차량용 무선충전 거치대 1005007125140751은 "미국 판매·홍보 불가" 경고로 교체).

| # | 상품 | item | 제휴 링크 |
|---|---|---|---|
| 1 | BUTURE 5500A Car Jump Starter BC02 (150PSI 에어펌프 겸 점프스타터) | 1005010195544796 | https://s.click.aliexpress.com/e/_c3d26eHy |
| 2 | 150PSI 무선 타이어 인플레이터 (자동 정지·LED) | 1005013578683572 | https://s.click.aliexpress.com/e/_c4aznQII |
| 3 | 마그네틱 차량용 휴대폰 거치대 (범용) | 1005012577847276 | https://s.click.aliexpress.com/e/_c3459rsW |
| 4 | 성에 제거 스크레이퍼 겸 눈 브러시 (분리형) | 1005008090014690 | https://s.click.aliexpress.com/e/_c4bq4iSI |
| 5 | 840D 전기차 충전 케이블 보관 가방 | 1005012325935985 | https://s.click.aliexpress.com/e/_c3nBykM2 |

## 상호 링크 (기존 13곳 푸터에 14호 링크 추가·재배포)

`everyday-smart-tools` `53caf80` · `creator-text-tools` `6d9938f` · `quick-file-converter` `f772f5d` · `marathon-pace-lab` `c164016` · `qr-share-kit` `5765806` · `global-size-unit-converter` `7f64360` · `runlog-shoe-mileage` `b33d7d8` · `global-trip-cost-planner` `3b9e407` · `kr-benefit-calculator` `2dc1b7b` · `pay-loan-lab` `d61226f` · `calorie-fasting-lab` `a3f6ac7` · `subscription-audit-lab` `fbb5c38` · `timezone-business-day-lab` `7473970`

## Search Console (come0100@gmail.com)

- 속성 `https://come0100-jpg.github.io/fuel-ev-commute-lab/` 추가 → **소유권 자동 확인**(HTML 태그, Google 애널리틱스)
- `sitemap.xml` 제출 — 첫 수집 상태 "가져올 수 없음"(0페이지), 기존 사이트들처럼 다음 날 "성공" 전환 재확인 필요
- URL 검사 → 홈 URL **색인 생성 요청 완료**("URL이 우선순위 크롤링 대기열에 추가되었습니다")
- 증빙: `evidence/search-console-verified.png` · `search-console-sitemap.png` · `search-console-index-requested.png`

## 스크린샷·증빙 (`evidence/`)

- `desktop-commute-ko.png` (한국어 데스크톱 출퇴근 계산 결과) · `desktop-compare-en.png` (영문 데스크톱 비교 카드·본전)
- `dark-compare-en.png` · `dark-compare-ko.png` (다크 모드)
- `mobile-390-commute.png` · `mobile-390-commute-result.png` · `mobile-390-compare.png` (390px iframe 미리보기)
- `print-report-sample.pdf` (1페이지 인쇄 리포트) · `verification-results.json`
- 작업 기록 사본: `유틸리티사이트-연료전기차출퇴근/` (스크린샷·작업 기록·메모리 토픽 제안)

## 미확인 / 후속

- Search Console 사이트맵 "가져올 수 없음" → "성공" 전환은 다음 날 재확인 필요
- GitHub Pages CDN `max-age=600`으로 배포 직후 최대 10분간 이전 자산이 보일 수 있음
- 유류 단가·전기요금·차량 가격은 2026년 12월 기준 참고 기본값이며 실시간 시세 연동 없음(화면·약관·FAQ 안내)
- 저장소 생성·GitHub Pages 활성화는 GitHub App 토큰 403으로 브라우저 `@come0100-jpg` 세션에서 수행
