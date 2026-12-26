/* Fuel, EV & Commute Cost Lab — app.js
 * Static, client-side calculators (no backend, no login):
 *   #commute   Commute fuel / EV charging cost (daily → 5-year, per km, CO₂)
 *   #compare   Gasoline vs hybrid vs EV — annual & 5-year cost, CO₂, break-even
 *   #trip      Road trip fuel / charging cost, stops, tolls, per-person split
 *   #report    Saved scenarios (localStorage), combined summary, copy & print
 * Inputs stay only in this browser (localStorage). No data leaves the page.
 */
(function () {
  'use strict';

  var TAB_IDS = ['commute', 'compare', 'trip', 'report'];
  var DEFAULT_LANG = 'en';
  var STORE_LANG = 'fec-lang';
  var STORE_THEME = 'fec-theme';
  var STORE_SETTINGS = 'fec-settings';
  var STORE_COMMUTE = 'fec-commute';
  var STORE_COMPARE = 'fec-compare';
  var STORE_TRIP = 'fec-trip';
  var STORE_SCENARIOS = 'fec-scenarios';
  var AFFILIATE_TRACKING_ID = 'utility-fuel-ev-gear';
  var PAGE_URL = 'https://come0100-jpg.github.io/fuel-ev-commute-lab/';

  /* =====================================================================
   * 1. Units, reference defaults (editable, dated December 2026)
   * ===================================================================== */

  var KM_PER_MI = 1.609344;
  var L_PER_GAL = 3.785411784;
  var KML_PER_MPG = 2.35214583;          /* 1 km/L = 2.35214583 US mpg */
  var WEEKS_PER_YEAR = 52;
  var CO2_PER_L = { gasoline: 2.31, diesel: 2.68, lpg: 1.51, hybrid: 2.31 };  /* kg CO₂ per litre burned */
  var CO2_PER_KWH = 0.45;                /* kg CO₂ per kWh (grid average, approximate) */
  var VEH_IDS = ['gasoline', 'diesel', 'lpg', 'hybrid', 'ev'];

  /* Reference prices — editable starting values, dated December 2026 (not live prices).
   * Fuel prices are per litre in the base currency; shown per gallon when units = imperial.
   * EV charging rates are per kWh in both unit systems. */
  var REF = {
    krw: {
      prices: { gasoline: 1680, diesel: 1520, lpg: 1050, hybrid: 1680 },
      evHome: 280, evPublic: 420, tripExtras: 8000,
      veh: { gas: 30000000, hyb: 33500000, ev: 44000000 }
    },
    usd: {
      prices: { gasoline: 0.85, diesel: 1.03, lpg: 0.87, hybrid: 0.85 },
      evHome: 0.17, evPublic: 0.48, tripExtras: 8,
      veh: { gas: 28000, hyb: 31000, ev: 38000 }
    }
  };
  /* Reference efficiency: km/L (fuel) and km/kWh (EV) in metric; mpg and mi/kWh in imperial. */
  var REF_EFF = {
    metric: { gasoline: 12, diesel: 15, lpg: 9, hybrid: 20, ev: 5.5 },
    imperial: { gasoline: 30, diesel: 34, lpg: 21, hybrid: 47, ev: 3.4 }
  };
  /* Reference range per full tank / charge (km / mi). */
  var REF_RANGE = {
    metric: { gasoline: 700, diesel: 800, lpg: 450, hybrid: 900, ev: 400 },
    imperial: { gasoline: 430, diesel: 500, lpg: 280, hybrid: 560, ev: 250 }
  };
  var REF_DIST = {
    commute: { metric: 25, imperial: 15 },
    trip: { metric: 300, imperial: 200 },
    compare: { metric: 15000, imperial: 12000 }
  };

  /* Efficiency units. f(v) → km/L or km/kWh (canonical); back(x) → value in this unit. */
  var EFF_UNITS = {
    kml:    { kind: 'fuel', label: 'km/L',    f: function (v) { return v; },                        back: function (x) { return x; } },
    l100:   { kind: 'fuel', label: 'L/100km', f: function (v) { return v > 0 ? 100 / v : 0; },       back: function (x) { return x > 0 ? 100 / x : 0; } },
    mpg:    { kind: 'fuel', label: 'mpg',     f: function (v) { return v / KML_PER_MPG; },          back: function (x) { return x * KML_PER_MPG; } },
    kmkwh:  { kind: 'ev',   label: 'km/kWh',  f: function (v) { return v; },                        back: function (x) { return x; } },
    mikwh:  { kind: 'ev',   label: 'mi/kWh',  f: function (v) { return v * KM_PER_MI; },             back: function (x) { return x / KM_PER_MI; } },
    kwh100: { kind: 'ev',   label: 'kWh/100km', f: function (v) { return v > 0 ? 100 / v : 0; },     back: function (x) { return x > 0 ? 100 / x : 0; } }
  };
  var FUEL_EFF_OPTIONS = ['kml', 'l100', 'mpg'];
  var EV_EFF_OPTIONS = ['kmkwh', 'mikwh', 'kwh100'];

  /* =====================================================================
   * 2. Strings (English / Korean)
   * ===================================================================== */

  var STR = {
    skipLink: ['Skip to content', '본문으로 건너뛰기'],
    brand: ['Fuel, EV & Commute Cost Lab', '연료·전기차·출퇴근 비용 랩'],
    brandTag: ['Fuel · EV charging · Commute · Road trip', '유류비 · 전기차 충전비 · 출퇴근 · 장거리'],
    themeDark: ['Dark', '다크'],
    themeLight: ['Light', '라이트'],
    heroKicker: ['Commute & fuel reference · Dec 2026', '출퇴근·유류비 기준 정보 · 2026년 12월'],
    heroTitle: ['What does your commute really cost — gas, hybrid or EV?', '내 출퇴근 비용, 휘발유·하이브리드·전기차 중 뭐가 더 쌀까?'],
    heroSub: ["Work out your commute fuel or charging cost by day, month, year and 5 years, compare gasoline, hybrid and EV running costs with a break-even calculation, and split a road trip's fuel, tolls and charging bill between everyone in the car.", '출퇴근 유류비·충전비를 하루·월·연·5년 단위로 계산하고, 휘발유차·하이브리드·전기차 유지비와 본전 시점을 비교하며, 장거리 드라이브의 유류비·통행료·충전비를 동승자와 N빵해 보세요.'],
    heroChip1: ['Commute cost by day & month', '하루·월 출퇴근 비용'],
    heroChip2: ['Gas vs hybrid vs EV · break-even', '유류차·하이브리드·전기차 · 본전 계산'],
    heroChip3: ['Road trip fuel split (N빵)', '장거리 유류비 N빵'],
    heroChip4: ['Saved scenarios & PDF report', '시나리오 저장 · PDF 리포트'],
    heroNotice: ['Fuel prices, electricity rates, vehicle prices and CO₂ factors are editable reference defaults dated December 2026 — they are not live prices. Real costs vary with driving style, weather, traffic, charging mix and local tariffs.', '유류비·전기요금·차량 가격·CO₂ 계수는 2026년 12월 기준으로 잡아 둔 참고 기본값이며 직접 수정할 수 있습니다. 실시간 시세가 아니며 실제 비용은 운전 습관·날씨·교통·충전 비율·지역 요금에 따라 달라집니다.'],
    tabCommute: ['Commute cost', '출퇴근 비용'],
    tabCommuteSub: ['Gas · diesel · LPG · hybrid · EV', '휘발유·경유·LPG·하이브리드·EV'],
    tabCompare: ['Gas vs hybrid vs EV', '유류차·하이브리드·전기차 비교'],
    tabCompareSub: ['Annual · 5-year · break-even', '연간·5년·본전'],
    tabTrip: ['Road trip & split', '장거리 유류비·N빵'],
    tabTripSub: ['Stops · tolls · per person', '주유 횟수·통행료·1인당'],
    tabReport: ['Saved report', '저장 시나리오·리포트'],
    tabReportSub: ['Save · copy · print', '저장·복사·인쇄'],
    setUnits: ['Units', '단위'],
    unitMetric: ['Metric (km · L)', '미터법 (km · L)'],
    unitImperial: ['Imperial (mi · gal)', '야드 (mi · gal)'],
    unitShortMetric: ['Metric', '미터법'],
    unitShortImperial: ['Imperial', '야드'],
    setCurrency: ['Currency', '통화'],
    setFx: ['Exchange rate 1 USD =', '환율 1 USD ='],
    resetDefaults: ['Reset reference defaults', '기준값 초기화'],
    resetToast: ['Reference defaults restored.', '기준값을 불러왔습니다.'],
    exampleLoaded: ['Example loaded.', '예시를 불러왔습니다.'],
    copiedMsg: ['Copied to clipboard.', '클립보드에 복사했습니다.'],
    copyFailMsg: ['Copy failed — select and copy manually.', '복사에 실패했습니다. 직접 선택해 복사해 주세요.'],

    /* Commute tab */
    cmTitle: ['Commute cost calculator — fuel or charging', '출퇴근 유류비·충전비 계산기'],
    cmLead: ['Enter your one-way or round-trip distance, workdays and a vehicle type. You get daily, weekly, monthly, yearly and 5-year running costs, cost per km or mile, energy use and an approximate CO₂ figure.', '편도 또는 왕복 거리, 주당 출근일, 차량 종류를 입력하면 하루·주·월·연·5년 비용과 1km(마일)당 비용, 에너지 사용량, 근사 CO₂ 배출량을 보여 줍니다.'],
    cmInputTitle: ['Your commute', '내 출퇴근'],
    cmTripMode: ['Distance entry', '거리 입력 방식'],
    cmModeOneway: ['One-way (I drive back too)', '편도 거리 (왕복 운전)'],
    cmModeRoundtrip: ['Round-trip total per day', '하루 왕복 거리'],
    cmDist: ['Distance', '거리'],
    cmDays: ['Workdays per week', '주당 출근일'],
    cmDaysHint: ['Annual driving days = workdays per week × 52 weeks.', '연간 운전 일수 = 주당 출근일 × 52주.'],
    cmVehicle: ['Vehicle type', '차량 종류'],
    vehGasoline: ['Gasoline', '가솔린'],
    vehDiesel: ['Diesel', '디젤'],
    vehLpg: ['LPG', 'LPG'],
    vehHybrid: ['Hybrid', '하이브리드'],
    vehEv: ['EV', '전기차'],
    cmEff: ['Efficiency', '연비'],
    cmEffUnit: ['Efficiency unit', '연비 단위'],
    cmFuelPrice: ['Fuel price', '유류 단가'],
    cmEvTitle: ['Charging rates', '충전 요금'],
    cmEvHome: ['Home charging rate', '가정충전 요금'],
    cmEvPublic: ['Public fast-charging rate', '공공 급속충전 요금'],
    cmEvShare: ['Share of charging done at home', '가정충전 비중'],
    cmEvEffective: ['Effective charging rate', '평균 충전 단가'],
    cmExtra: ['Tolls & parking per commute day (optional)', '출근 1일 통행료·주차비 (선택)'],
    cmExample: ['Load example', '예시 불러오기'],
    resultBadge: ['RESULT', '결과'],
    cmResultTitle: ['Monthly commute cost', '월 출퇴근 비용'],
    cmTotalLabel: ['Total per month — fuel or charging + tolls & parking', '월 합계 — 유류·충전비 + 통행료·주차비'],
    cmMetricDaily: ['Per day', '하루'],
    cmMetricWeekly: ['Per week', '일주일'],
    cmMetricYearly: ['Per year', '1년'],
    cmMetric5yr: ['5-year total', '5년 합계'],
    cmFiveSub: ["today's prices", '현재 가격 기준'],
    cmHlFuel: ['Fuel / charging per month', '월 유류·충전비'],
    cmHlExtra: ['Tolls & parking per month', '월 통행료·주차비'],
    cmHlEnergy: ['Energy per month', '월 에너지 사용량'],
    cmHlCo2: ['CO₂ per year (approx.)', '연간 CO₂ (근사치)'],
    copySummary: ['Copy summary', '요약 복사'],
    cmToCompare: ['Compare gas vs hybrid vs EV →', '유류차·하이브리드·전기차 비교 →'],
    cmNote: ["Uses the prices you enter today, with no inflation, maintenance or depreciation. CO₂ is approximate: gasoline 2.31, diesel 2.68, LPG 1.51 kg per litre; electricity 0.45 kg per kWh.", '오늘 입력한 단가 기준이며 물가 상승·정비비·감가는 제외했습니다. CO₂는 근사치입니다: 가솔린 2.31, 경유 2.68, LPG 1.51 kg/L, 전기 0.45 kg/kWh.'],
    cmDistOnewayTxt: ['{one} one-way → {rt} round trip per day', '{one} 편도 → 하루 왕복 {rt}'],
    cmDistRoundTxt: ['{rt} round trip per day', '하루 왕복 {rt}'],
    cmEvStatus: ['EV · {share}% home charging ({rate})', '전기차 · 가정충전 {share}% ({rate})'],
    cmPerKm: ['Cost per km', '1km당 비용'],
    cmPerMi: ['Cost per mile', '1마일당 비용'],
    cmPerKmSub: ['total ÷ distance', '총비용 ÷ 거리'],
    cmDayDistSub: ['{rt} per day', '하루 {rt}'],
    cmWeekSub: ['{days} days', '주 {days}일'],
    cmYearSub: ['{days} days / yr', '연 {days}일'],

    /* Compare tab */
    cpTitle: ['Gasoline vs hybrid vs EV — annual cost & break-even', '유류차·하이브리드·전기차 — 연간 비용과 본전 계산'],
    cpLead: ["Compare three cars over the same annual distance. Enter each car's efficiency, fuel or charging price and (optionally) purchase price to see yearly and 5-year running costs, approximate CO₂, and how many years it takes for a more expensive car to pay back its price premium.", '같은 연간 주행거리로 세 차량을 비교합니다. 차량별 연비, 유류·충전 단가, (선택) 차량 가격을 입력하면 연간·5년 유지비, 근사 CO₂, 차량 가격 차이를 회수하는 본전 연수를 보여 줍니다.'],
    cpInputTitle: ['Distance, efficiency & prices', '주행거리·연비·단가'],
    cpDist: ['Annual driving distance', '연간 주행거리'],
    cpUseCommute: ['Use my commute distance', '출퇴근 거리로 채우기'],
    cpFuelPrice: ['Fuel price', '유류 단가'],
    cpVehPrice: ['Purchase price (optional)', '차량 가격 (선택)'],
    cpVehHint: ['Purchase prices are optional and editable example prices for a similar new car; leave a field empty to skip the break-even and 5-year total for that car.', '차량 가격은 같은 급 신차의 참고 예시 가격이며 비워 둘 수 있습니다. 비우면 그 차량의 본전·5년 총비용 계산은 건너뜁니다.'],
    cpBestBadge: ['Cheapest to run', '최저 유지비'],
    cpAnnualLabel: ['Annual energy cost', '연간 유류·충전비'],
    cp5yr: ['5-year energy cost', '5년 유류·충전비'],
    cpCo2: ['CO₂ per year (est.)', '연간 CO₂ (추정)'],
    cpEnergy: ['Energy per year', '연간 에너지'],
    cpTotal5: ['5-year total incl. purchase', '5년 총비용 (차량가 포함)'],
    cpPayback: ['Break-even vs gasoline', '휘발유차 대비 본전'],
    cpSummaryTitle: ['Break-even & 5-year summary', '본전·5년 비용 요약'],
    cpHlEvPayback: ['EV break-even', '전기차 본전'],
    cpHlHybPayback: ['Hybrid break-even', '하이브리드 본전'],
    cpHlFive: ['5-year total incl. purchase', '5년 총비용 (차량가 포함)'],
    cpNote: ["CO₂ is an approximate tailpipe or energy estimate: gasoline 2.31, diesel 2.68, LPG 1.51 kg per litre, grid electricity 0.45 kg per kWh. Running costs use today's entered prices and leave out maintenance, insurance, depreciation, inflation and resale value.", 'CO₂는 배기·에너지 기준 근사치입니다: 가솔린 2.31, 경유 2.68, LPG 1.51 kg/L, 전력 0.45 kg/kWh. 유지비는 오늘 입력한 단가 기준이며 정비·보험·감가·물가 상승·잔존가치는 제외했습니다.'],
    cpPerKm: ['Per km', '1km당'],
    cpPerMi: ['Per mile', '1마일당'],
    cpEvRateNote: ['EV effective rate {rate}/kWh — {home}% home ({homeRate}/kWh) + {pub}% public fast ({pubRate}/kWh) · annual distance {dist}', '전기차 평균 충전 단가 {rate}/kWh — 가정충전 {home}% ({homeRate}/kWh) + 공공급속 {pub}% ({pubRate}/kWh) · 연간 주행거리 {dist}'],
    cpBestLine: ['{name} is cheapest to run: {cost} a year — {save} less than gasoline.', '{name} 유지비가 가장 낮습니다: 연 {cost} — 휘발유차보다 연 {save} 절약.'],
    cpBestSame: ['Gasoline is cheapest to run at {cost} a year.', '휘발유차가 연 {cost}으로 가장 저렴합니다.'],
    cpPaybackYears: ['{y} years', '{y}년'],
    cpPaybackAlready: ['Cheaper from day one', '처음부터 더 저렴'],
    cpPaybackNever: ['Not on fuel alone', '유류비만으로는 불가'],
    cpPaybackOvertaken: ['Gasoline cheaper after {y} yr', '{y}년 뒤 가솔린이 역전'],
    cpPaybackBaseline: ['Baseline', '기준'],
    cpPaybackLine: ['{name}: {prem} premium ÷ {save}/yr saved → payback in {y} years', '{name}: 차량가 차이 {prem} ÷ 연 {save} 절약 → 본전까지 {y}년'],
    cpPaybackLineAlready: ['{name}: no more expensive to buy and cheaper to run — cheaper from day one', '{name}: 차량가가 더 비싸지 않고 유지비도 낮아 처음부터 저렴'],
    cpPaybackLineNever: ['{name}: running cost is not lower than gasoline, so it never pays back on fuel alone', '{name}: 유지비가 휘발유차보다 낮지 않아 유류비만으로는 본전을 찾을 수 없습니다'],
    cpPaybackLineOvertaken: ['{name}: cheaper to buy but costs more to run — gasoline saves the difference back after {y} years', '{name}: 차량가는 싸지만 유지비가 높아 {y}년 뒤에는 가솔린이 더 유리'],
    cpPaybackLineNoPrice: ['{name}: enter purchase prices for all three cars to see break-even', '{name}: 본전 계산은 세 차량의 차량가를 모두 입력해야 합니다'],
    cpFiveSubFmt: ['Gasoline {g} · Hybrid {h} · EV {e}', '가솔린 {g} · 하이브리드 {h} · 전기차 {e}'],
    cpFiveNone: ['Enter purchase prices for all three cars to compare 5-year totals', '5년 총비용 비교는 세 차량의 차량가를 모두 입력해야 합니다'],
    cpFromCommuteToast: ['Annual distance set from your commute.', '출퇴근 거리로 연간 주행거리를 채웠습니다.'],
    cpFromCommuteWarn: ['Enter your commute distance first.', '먼저 출퇴근 거리를 입력해 주세요.'],

    /* Trip tab */
    trTitle: ['Road trip fuel, charging & split bill', '장거리 드라이브 유류비·충전비·N빵'],
    trLead: ["Enter the trip distance, your car and how many people are riding along. You get the total fuel or charging cost, how many refuels or charging stops to plan, tolls and parking, and each person's share with a copyable summary for the group chat.", '이동 거리, 차량, 함께 타는 인원을 입력하면 총 유류·충전비, 주유·충전 횟수, 통행료·주차비, 1인당 부담액과 단체 대화방에 붙여 넣을 정산 문구를 만들어 줍니다.'],
    trInputTitle: ['Trip details', '여행 정보'],
    trDist: ['Trip distance (one-way)', '이동 거리 (편도)'],
    trPassengers: ['People sharing (incl. driver)', '나눠 낼 인원 (운전자 포함)'],
    trRoundTrip: ['Round trip — count the return journey too (×2)', '왕복 — 돌아오는 길도 포함 (×2)'],
    trPrice: ['Fuel price / charging rate', '유류 단가 / 충전 요금'],
    trRange: ['Range per tank / charge', '1회 주유·충전 주행거리'],
    trExtras: ['Tolls & parking for the whole trip (optional)', '여행 전체 통행료·주차비 (선택)'],
    trExample: ['Load example', '예시 불러오기'],
    trPriceHint: ['For an EV, the charging rate defaults to the public fast-charging rate — the field is editable, so lower it for a home-charged start or free destination charging.', '전기차는 공공 급속충전 요금을 기본값으로 씁니다. 출발 전 가정충전이나 무료 목적지 충전을 반영하려면 단가를 낮춰 수정하세요.'],
    trResultTitle: ['Total trip cost', '여행 총비용'],
    trTotalLabel: ['Fuel or charging + tolls & parking', '유류·충전비 + 통행료·주차비'],
    trHlPerPerson: ['Per person', '1인당 금액'],
    trHlFuelPP: ['Fuel / charging per person', '1인당 유류·충전비'],
    trHlFuel: ['Fuel / charging cost', '유류·충전비'],
    trHlExtras: ['Tolls & parking', '통행료·주차비'],
    trHlEnergy: ['Energy needed', '필요 에너지'],
    trHlStops: ['Refuels / charging stops', '주유·충전 횟수'],
    trShareTitle: ['Shareable split summary', '공유용 정산 문구'],
    trCopyBtn: ['Copy share text', '공유 문구 복사'],
    trNote: ['Assumes a full tank or battery at departure and no charging time on the way. Actual consumption rises with speed, hills, heating or air-conditioning and load.', '출발 시 만충(만탱크)이고 가는 길 충전 대기 시간은 없다고 가정합니다. 실제 소모량은 속도·오르막·난방·에어컨·적재에 따라 늘어납니다.'],
    trStatusRound: ['{total} round trip · {veh} · {pax} people', '왕복 {total} · {veh} · {pax}명'],
    trStatusOneway: ['{total} one-way · {veh} · {pax} people', '편도 {total} · {veh} · {pax}명'],
    trStopsNoneShort: ['None needed', '필요 없음'],
    trStopsShort: ['{n} stops', '{n}회'],
    trStopsNone: ['none — one tank/charge covers the trip', '없음 — 1회 주유·충전으로 충분'],
    trStopsFmt: ['{n} stops (range {r} per tank/charge)', '{n}회 (1회 주행거리 {r})'],
    trShareTitleTxt: ['Road trip fuel split', '장거리 유류비 정산'],
    trSumDist: ['Distance: {total} · {mode} · {veh}', '주행 거리: {total} · {mode} · {veh}'],
    trSumRound: ['round trip, one way {oneway}', '왕복, 편도 {oneway}'],
    trSumOneway: ['one-way', '편도'],
    trSumEnergy: ['Energy needed: {energy} · {stops}', '필요 에너지: {energy} · {stops}'],
    trSumStopsNone: ['no refuel/charge stop needed', '주유·충전 없이 도착'],
    trSumStopsFmt: ['{n} refuel/charge stops', '{n}회 주유·충전'],
    trSumCost: ['Fuel/charging {fuel} + tolls & parking {extras} = {total}', '유류·충전비 {fuel} + 통행료·주차 {extras} = 총 {total}'],
    trSumSplit: ['÷ {pax} people = {pp} per person (fuel/charging share {fpp})', '÷ {pax}명 = 1인당 {pp} (유류·충전비 몫 {fpp})'],
    trSumCo2: ['CO₂ approx. {co2}', 'CO₂ 약 {co2}'],
    trSumFine: ['Estimate at the prices entered.', '입력한 단가 기준 예상 금액입니다.'],

    /* Report tab */
    rpTitle: ['Saved scenarios & summary report', '저장된 시나리오와 요약 리포트'],
    rpLead: ['Save the current Commute, Compare and Trip settings as named scenarios, reload or delete them later, copy the combined summary as text, or print a one-page report / save it as PDF.', '현재 출퇴근·비교·여행 설정을 이름 붙인 시나리오로 저장하고 다시 불러오거나 삭제할 수 있습니다. 합쳐진 요약을 텍스트로 복사하거나 한 장짜리 리포트로 인쇄·PDF 저장하세요.'],
    rpSaveTitle: ['Save this scenario', '현재 시나리오 저장'],
    rpName: ['Scenario name', '시나리오 이름'],
    rpNamePh: ['e.g. Seoul commute — EV', '예: 서울 출퇴근 — 전기차'],
    rpSaveBtn: ['Save current scenario', '현재 시나리오 저장'],
    rpExample: ['Add example scenarios', '예시 시나리오 추가'],
    rpSaveHint: ['Stores the inputs of the Commute, Compare and Trip tabs plus your unit and currency settings in this browser only (localStorage). No account, and nothing is sent anywhere.', '출퇴근·비교·여행 탭의 입력값과 단위·통화 설정을 이 브라우저(localStorage)에만 저장합니다. 계정이 없고 어디에도 전송하지 않습니다.'],
    rpListTitle: ['Saved scenarios', '저장된 시나리오'],
    rpEmpty: ['No saved scenarios yet. Set up a commute or comparison and press “Save current scenario”.', '저장된 시나리오가 없습니다. 출퇴근·비교 값을 입력한 뒤 “현재 시나리오 저장”을 눌러 보세요.'],
    rpReportTitle: ['Summary report', '요약 리포트'],
    rpCopy: ['Copy summary', '요약 복사'],
    rpPrint: ['Print / Save as PDF', '인쇄 / PDF 저장'],
    rpDisclaimer: ['This report is a cost estimate based on the prices you entered. Fuel prices, electricity rates, CO₂ factors and vehicle prices are reference values that change — check official or live sources before making a decision.', '이 리포트는 입력한 단가를 바탕으로 한 비용 예상치입니다. 유류비·전기요금·CO₂ 계수·차량 가격은 변하는 참고값이므로 결정 전 공식·실시간 정보를 확인하세요.'],
    grKicker: ['DIGITAL DOWNLOAD', '디지털 상품'],
    grTitle: ['2027 Minimalist Budget & Expense Tracker Kit', '2027 미니멀 가계부·지출 트래커 키트'],
    grDesc: ['Track fuel, charging and everyday spending in one printable and editable budget kit.', '유류비·충전비·생활 지출을 한 장부로 기록하는 인쇄·편집형 가계부 키트입니다.'],
    grCta: ['View on Gumroad ↗', 'Gumroad에서 보기 ↗'],
    rpSecCommute: ['① Commute', '① 출퇴근 비용'],
    rpSecCompare: ['② Gasoline vs hybrid vs EV', '② 유류차·하이브리드·전기차 비교'],
    rpSecTrip: ['③ Road trip & split', '③ 장거리 유류비·N빵'],
    rpMetaFmt: ['{date} · {units} · {currency}', '{date} · {units} · {currency}'],
    rpSavedToast: ['Scenario saved.', '시나리오를 저장했습니다.'],
    rpLoadToast: ['Scenario loaded.', '시나리오를 불러왔습니다.'],
    rpDeleteToast: ['Scenario deleted.', '시나리오를 삭제했습니다.'],
    rpNameDefault: ['Scenario {n}', '시나리오 {n}'],
    rpLoad: ['Load', '불러오기'],
    rpCopyOne: ['Copy', '복사'],
    rpDelete: ['Delete', '삭제'],
    rpSavedMeta: ['{date} · {cur} · {unit}', '{date} 저장 · {cur} · {unit}'],
    rpExampleToast: ['Example scenarios added.', '예시 시나리오를 추가했습니다.'],
    rpExample1Name: ['Commute — Gasoline, 5 days a week', '출퇴근 — 가솔린, 주 5일'],
    rpExample2Name: ['EV commute + weekend EV road trip', '전기차 출퇴근 + 주말 전기차 나들이'],
    rpListCommuteK: ['Commute', '출퇴근'],
    rpListCompareK: ['Gas vs hybrid vs EV', '유류차·하이브리드·전기차'],
    rpListTripK: ['Road trip', '장거리 유류비'],
    rpListCommuteV: ['{veh} · {monthly}/mo · {yearly}/yr', '{veh} · 월 {monthly} · 연 {yearly}'],
    rpListCompareV: ['{name} cheapest · {cost}/yr', '{name} 최저 · 연 {cost}'],
    rpListCompareSave: ['{save}/yr less than gasoline', '가솔린보다 연 {save} 절약'],
    rpListTripV: ['{total} total · {pp}/person ({pax} people)', '총 {total} · 1인당 {pp} ({pax}명)'],
    rpFineNote: ['Estimates only — prices, CO₂ factors and vehicle prices are editable reference defaults (Dec 2026).', '모두 예상치입니다 — 단가·CO₂ 계수·차량 가격은 2026년 12월 기준 참고 기본값이며 수정할 수 있습니다.'],

    /* Summary texts */
    sumCommuteLine1: ['{dist} · {days} days/week · {veh}', '{dist} · 주 {days}일 · {veh}'],
    sumCommuteLine2: ['{eff} {effUnit} · {price}', '{eff} {effUnit} · {price}'],
    sumCommuteEvLine2: ['{eff} {effUnit} · {rate}/kWh ({share}% home)', '{eff} {effUnit} · {rate}/kWh (가정충전 {share}%)'],
    sumCommuteLine3: ['Per day {daily} · Per week {weekly} · Per month {monthly} · Per year {yearly}', '하루 {daily} · 주 {weekly} · 월 {monthly} · 연 {yearly}'],
    sumCommuteLine4: ['5-year total {five} · Cost per {du} {per} · CO₂ approx. {co2}/yr', '5년 합계 {five} · 1{du}당 {per} · 연간 CO₂ 약 {co2}'],
    sumCompareTitle: ['Gasoline vs hybrid vs EV — running cost comparison', '유류차·하이브리드·전기차 — 유지비 비교'],
    sumCompareHead: ['Annual distance {dist} · Fuel {gasPrice} · EV rate {rate}/kWh ({share}% home)', '연간 주행 {dist} · 유류 {gasPrice} · 전기차 {rate}/kWh (가정충전 {share}%)'],
    sumCompareRow: ['{veh}: {annual}/yr · 5-yr {five} · {per} per {du} · CO₂ {co2}/yr', '{veh}: 연 {annual} · 5년 {five} · 1{du}당 {per} · 연간 CO₂ {co2}'],
    sumComparePayback: ['Break-even vs gasoline: EV {ev} · Hybrid {hyb}', '휘발유차 대비 본전: 전기차 {ev} · 하이브리드 {hyb}'],
    sumCompareFive: ['5-year total incl. purchase — Gasoline {g} · Hybrid {h} · EV {e}', '5년 총비용(차량가 포함) — 가솔린 {g} · 하이브리드 {h} · 전기차 {e}'],

    /* Print sheet */
    prTitle: ['Fuel, EV & Commute Cost Lab — Summary report', '연료·전기차·출퇴근 비용 랩 — 요약 리포트'],
    prMeta: ['Generated {date} · {units} · {currency} · Reference prices are editable defaults (Dec 2026)', '{date} 생성 · {units} · {currency} · 단가는 수정 가능한 참고 기본값 (2026-12)'],
    prH1: ['1. Commute cost', '1. 출퇴근 비용'],
    prH2: ['2. Gasoline vs hybrid vs EV', '2. 유류차·하이브리드·전기차 비교'],
    prH3: ['3. Road trip & split', '3. 장거리 유류비·N빵'],
    prInput: ['Commute input', '출퇴근 조건'],
    prCommuteInput: ['{dist} · {days} days/week · {veh}', '{dist} · 주 {days}일 · {veh}'],
    prEffPrice: ['Efficiency & price', '연비·단가'],
    prMonthEnergy: ['Energy per month', '월 에너지 사용량'],
    prDailyEnergy: ['Energy per day', '하루 에너지 사용량'],
    prTripInput: ['{dist} · {mode} · {veh} · {pax} people', '{dist} · {mode} · {veh} · {pax}명'],
    prTotal: ['Total', '총액'],
    prFine: ['This report is a cost estimate based on entered prices. Fuel prices, electricity rates, CO₂ factors and vehicle prices are reference values — check official or live sources before deciding.', '이 리포트는 입력 단가에 기반한 비용 예상치입니다. 유류비·전기요금·CO₂ 계수·차량 가격은 참고값이므로 결정 전 공식·실시간 정보를 확인하세요.'],

    /* FAQ */
    faqTitle: ['Frequently asked questions', '자주 묻는 질문'],
    faq1Q: ['How is the commute cost calculated?', '출퇴근 비용은 어떻게 계산하나요?'],
    faq1A: ['Per day, distance is doubled when you enter a one-way distance (you drive there and back), then divided by your efficiency to get litres (or kWh for an EV), and multiplied by the fuel price (or the blended home/public charging rate). Multiply by workdays per week for the weekly figure, by 52 weeks for the year, and divide the year by 12 for the month. Tolls and parking are added per commute day. The 5-year figure is simply the yearly total × 5 at today\'s prices, without inflation, maintenance, insurance or depreciation.', '편도 거리를 입력하면 하루 거리를 2배(왕복)로 잡고, 연비로 나누어 리터(전기차는 kWh)를 구한 뒤 유류 단가(전기차는 가정·공공 충전 비율로 가중 평균한 단가)를 곱합니다. 주당 출근일을 곱하면 주간, 52주를 곱하면 연간, 12로 나누면 월간 금액입니다. 통행료·주차비는 출근일마다 더합니다. 5년 합계는 현재 가격 기준 연간 비용 × 5이며 물가 상승·정비·보험·감가는 제외했습니다.'],
    faq2Q: ['What do the efficiency units mean — km/L, L/100km, mpg, km/kWh?', '연비 단위(km/L, L/100km, mpg, km/kWh)는 무슨 뜻인가요?'],
    faq2A: ['km/L is distance per litre (higher is better). L/100km is litres needed for 100 km (lower is better) and is converted as 100 ÷ value. mpg is US miles per gallon, where 1 km/L = 2.35214583 mpg. For electric cars, km/kWh or mi/kWh is distance per kilowatt-hour charged, and kWh/100km is energy per 100 km. All of them are converted to the same internal unit before calculating, so switching the unit toggle keeps your result the same.', 'km/L은 1리터로 가는 거리(높을수록 좋음)입니다. L/100km는 100km에 필요한 리터(낮을수록 좋음)이며 100 ÷ 값으로 환산합니다. mpg는 미국식 마일/갤런이며 1 km/L = 2.35214583 mpg입니다. 전기차의 km/kWh, mi/kWh는 충전 1kWh로 가는 거리, kWh/100km는 100km당 전력량입니다. 단위를 바꿔도 결과가 같도록 내부에서 하나의 단위로 환산해 계산합니다.'],
    faq3Q: ['Where do the fuel prices, charging rates and vehicle prices come from?', '유류 단가·충전 요금·차량 가격은 어디서 온 값인가요?'],
    faq3A: ["They are editable reference defaults dated December 2026 (for example gasoline ₩1,680/L and EV home charging ₩280/kWh in Korea, or gasoline about $3.20/gal and home charging $0.17/kWh in the US), kept with the calculator so you can see a result immediately. They are not live prices and no oil-price feed is connected — enter today's prices from your local station, electricity bill or charging app for an accurate figure. Vehicle purchase prices are illustrative new-car prices for a similar class of car.", '2026년 12월 기준으로 잡아 둔 수정 가능한 참고 기본값입니다(예: 한국 가솔린 ₩1,680/L, 전기차 가정충전 ₩280/kWh · 미국 가솔린 약 $3.20/gal, 가정충전 $0.17/kWh). 바로 결과를 볼 수 있도록 계산기에 넣어 둔 값이며 실시간 시세나 유가 연동은 없습니다. 정확한 계산에는 지역 주유소·전기요금 고지서·충전 앱의 오늘 단가를 입력하세요. 차량 가격은 같은 급 신차의 참고 예시 가격입니다.'],
    faq4Q: ['How does the break-even calculation work?', '본전 계산은 어떻게 하나요?'],
    faq4A: ["Break-even years = (purchase price of the hybrid or EV − gasoline purchase price) ÷ (gasoline annual energy cost − that car's annual energy cost). For example, if an EV costs ₩14,000,000 more to buy and saves ₩700,000 a year in fuel, it takes 20 years of fuel savings to pay back the difference. If the car's running cost is not lower than gasoline, the calculator says it never pays back on fuel alone. If it costs no more to buy and less to run, it is cheaper from day one. Maintenance, insurance, resale value and incentives are not included.", '본전 연수 = (하이브리드·전기차 차량 가격 − 가솔린차 차량 가격) ÷ (가솔린차 연간 유류비 − 해당 차량 연간 유류·충전비)입니다. 예를 들어 전기차가 ₩14,000,000 더 비싸고 연간 유류비를 ₩700,000 아낀다면 그 차액을 회수하는 데 20년이 걸립니다. 유지비가 가솔린차보다 낮지 않으면 유류비만으로는 본전을 찾을 수 없다고 표시하고, 차량 가격이 더 비싸지 않으면서 유지비가 낮으면 처음부터 더 저렴하다고 표시합니다. 정비·보험·잔존가치·보조금은 제외했습니다.'],
    faq5Q: ['How are CO₂ estimates, stops and the road-trip split worked out?', 'CO₂ 추정, 주유·충전 횟수, N빵은 어떻게 계산하나요?'],
    faq5A: ["CO₂ is an approximate estimate: gasoline 2.31 kg, diesel 2.68 kg and LPG 1.51 kg per litre burned, and 0.45 kg per kWh of grid electricity for an EV (your grid's real factor varies). On the Trip tab, refuels or charging stops = whole trips you can complete on one tank, minus one: ceil(total distance ÷ range) − 1, assuming a full tank or battery at departure. The total cost is fuel or charging + tolls and parking, split evenly by the number of people, so per person = total ÷ people.", 'CO₂는 근사치입니다: 가솔린 2.31 kg, 경유 2.68 kg, LPG 1.51 kg/L, 전기차는 전력 1kWh당 0.45 kg(지역 전력망에 따라 다름)을 적용합니다. 여행 탭의 주유·충전 횟수는 한 번 가득 채워 갈 수 있는 구간 수에서 1을 뺀 값, 즉 ceil(총 거리 ÷ 1회 주행거리) − 1이며 출발 시 만충을 가정합니다. 총비용은 유류·충전비 + 통행료·주차비를 인원수로 똑같이 나눈 값입니다(1인당 = 총액 ÷ 인원).'],
    faq6Q: ['Is my data saved anywhere?', '입력한 정보는 어디에 저장되나요?'],
    faq6A: ["No. All calculations run inside your browser, and your inputs, settings and saved scenarios stay only in this device's localStorage — you can delete them in the Saved report tab or by clearing site data. Only anonymous page views and button-click statistics are collected by Google Analytics (G-DNGVSZ3SN9); the distances, prices and scenario names you enter are never sent.", '아니요. 모든 계산은 브라우저 안에서만 이루어지며 입력값·설정·저장한 시나리오는 이 기기의 localStorage에만 남습니다. 저장 시나리오 탭에서 삭제하거나 브라우저 사이트 데이터를 지우면 사라집니다. Google Analytics(G-DNGVSZ3SN9)에는 익명 페이지 조회·버튼 클릭 통계만 전송되며 입력한 거리·단가·시나리오 이름은 전송되지 않습니다.'],

    /* Footer */
    /* Affiliate gear */
    gearNo: ['GEAR', '추천 용품'],
    gearTitle: ['Car & EV gear picked for the road', '출퇴근·드라이브에 쓸 차량·전기차 용품'],
    gearSub: ['Optional picks from AliExpress that pair with this calculator — a jump starter with air pump, a cordless tire inflator, a magnetic phone mount, a winter ice scraper and an EV charging cable bag.', '이 계산기와 함께 쓰기 좋은 알리익스프레스 용품입니다 — 에어펌프 겸 점프스타터, 무선 타이어 인플레이터, 마그네틱 휴대폰 거치대, 겨울 성에 제거 스크레이퍼, 전기차 충전 케이블 보관 가방.'],
    gear1Cat: ['Jump starter', '점프스타터'],
    gear1Name: ['Portable Car Jump Starter with 150PSI Air Pump — BUTURE 5500A BC02', '에어펌프 겸 휴대용 카 점프스타터 — BUTURE 5500A BC02'],
    gear1Desc: ['Jump-starts a dead 12V battery and inflates tires as a 150PSI air pump; doubles as a power bank for winter morning emergencies.', '방전된 12V 배터리를 시동하고 150PSI 에어펌프로 타이어를 채우는 보조배터리 겸 점프스타터. 겨울 아침 비상용입니다.'],
    gear2Cat: ['Tire inflator', '타이어 인플레이터'],
    gear2Name: ['150PSI Cordless Tire Inflator — Portable Air Compressor with Auto Shut-off & LED', '150PSI 무선 타이어 인플레이터 — 자동 정지·LED 램프 휴대용 에어컴프레서'],
    gear2Desc: ['Cordless battery-powered pump that tops up a car tire in about a minute — handy for monthly pressure checks and long drives.', '약 1분이면 타이어 공기압을 채우는 무선 배터리 에어펌프. 월 1회 공기압 점검과 장거리 운전 전에 쓰기 좋습니다.'],
    gear3Cat: ['Phone mount', '휴대폰 거치대'],
    gear3Name: ['Magnetic Car Phone Holder — Universal Vent / Dashboard Mount', '마그네틱 차량용 휴대폰 거치대 — 송풍구·대시보드 범용 마운트'],
    gear3Desc: ['A compact magnetic mount that holds a phone in view for commute navigation and hands-free calls.', '출퇴근 내비게이션과 통화용으로 휴대폰을 한눈에 볼 수 있게 잡아 주는 작은 마그네틱 거치대입니다.'],
    gear4Cat: ['Winter scraper', '겨울 스크레이퍼'],
    gear4Name: ['Ice Scraper & Snow Brush — Detachable Windshield Deicing Shovel', '성에 제거 스크레이퍼 겸 눈 브러시 — 분리형 유리 제빙 삽'],
    gear4Desc: ['Scrapes frost and brushes snow off the windshield on cold mornings; the head detaches for compact storage.', '추운 아침 앞유리의 성에를 긁고 눈을 쓸어 내리는 제빙 스크레이퍼·브러시. 헤드가 분리돼 보관이 간편합니다.'],
    gear5Cat: ['EV cable bag', '전기차 케이블 가방'],
    gear5Name: ['840D EV Charging Cable Storage Bag — Scratch-resistant Carrying Case', '840D 전기차 충전 케이블 보관 가방 — 스크래치 방지 케이스'],
    gear5Desc: ['A padded 840D bag that keeps the charging cable, plug and adapters tidy in the trunk.', '충전 케이블과 플러그, 어댑터를 트렁크에 깔끔하게 정리해 주는 840D 패딩 가방입니다.'],
    gearCta: ['View on AliExpress ↗', 'AliExpress에서 보기 ↗'],
    disclosure: ['Disclosure: As an AliExpress Affiliate, we earn from qualifying purchases at no extra cost to you. 고지: 이 사이트는 알리익스프레스 제휴 프로그램에 참여하고 있으며, 자격 있는 구매가 발생하면 추가 비용 없이 수수료를 받습니다.', 'Disclosure: As an AliExpress Affiliate, we earn from qualifying purchases at no extra cost to you. 고지: 이 사이트는 알리익스프레스 제휴 프로그램에 참여하고 있으며, 자격 있는 구매가 발생하면 추가 비용 없이 수수료를 받습니다.'],
    footerText1: ['Fuel, EV & Commute Cost Lab — a free calculator by Everyday Smart Living', '연료·전기차·출퇴근 비용 랩 — Everyday Smart Living이 만든 무료 계산기'],
    legalPrivacy: ['Privacy Policy', '개인정보처리방침'],
    legalTerms: ['Terms of Use', '이용약관'],
    legalContact: ['Contact', '문의하기'],
    footerShop: ['Digital downloads & templates', '디지털 상품·템플릿'],
    footerShopNote: ['Printable planners, budget trackers, 4K wallpapers and video loops made by the same studio.', '같은 스튜디오가 만든 인쇄용 플래너·가계부 트래커·4K 배경화면·영상 루프입니다.'],
    browseStore: ['Browse the whole store', '전체 스토어 보기'],
    footerAlso: ['Also from Everyday Smart Living', 'Everyday Smart Living의 다른 도구'],
    footerNote: ['All calculations run inside your browser and the values you enter are never sent anywhere. Store links go to Gumroad and product links may be AliExpress affiliate links; your inputs are not shared with them. Only anonymous page-view and interaction statistics are collected by Google Analytics (G-DNGVSZ3SN9). Cost and CO₂ results are general estimates, not advice.', '모든 계산은 브라우저 안에서만 이루어지며 입력한 값은 어디에도 전송되지 않습니다. 스토어 링크는 Gumroad로, 추천 상품 링크는 알리익스프레스 제휴 링크로 연결되며 입력값은 공유되지 않습니다. Google Analytics(G-DNGVSZ3SN9)에는 익명 페이지 조회·상호작용 통계만 수집됩니다. 비용·CO₂ 결과는 일반적인 참고용 추정치입니다.'],
    footerTagline: ['Know your cost per km — then compare and split.', '1km당 비용을 알고, 비교하고, 나눠 내세요.']
  };

  var I18N = { en: {}, ko: {} };
  (function () {
    for (var k in STR) {
      if (Object.prototype.hasOwnProperty.call(STR, k)) {
        I18N.en[k] = STR[k][0];
        I18N.ko[k] = STR[k][1];
      }
    }
  })();

  var META_TEXT = {
    en: {
      title: 'Fuel, EV & Commute Cost Lab — Commute Fuel Cost, Gas vs Hybrid vs EV & Road Trip Split Calculator',
      desc: 'Calculate your commute fuel or EV charging cost by day, month and year, compare gasoline, hybrid and EV running costs with break-even years, and split road-trip fuel, tolls and charging costs between passengers. Works in your browser.'
    },
    ko: {
      title: '유류비·전기차 충전비·출퇴근 비용 계산기 — Fuel, EV & Commute Cost Lab',
      desc: '출퇴근 유류비·전기차 충전비를 하루·월·연·5년으로 계산하고, 휘발유차·하이브리드·전기차 유지비와 본전 시점을 비교하며, 장거리 드라이브 유류비·통행료를 동승자와 N빵해 주는 계산기입니다. 브라우저 안에서만 계산됩니다.'
    }
  };

  /* =====================================================================
   * 3. State & helpers
   * ===================================================================== */

  var state = {
    lang: 'en',
    theme: 'light',
    unit: 'metric',
    cur: 'krw',
    fx: 1450,
    tab: 'commute',
    initialized: false,
    scenarios: [],
    timers: {}
  };

  function $(id) { return document.getElementById(id); }
  function qs(sel) { return document.querySelector(sel); }
  function qsa(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function radioVal(name, fallback) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : fallback;
  }
  function setRadio(name, value) {
    var el = document.querySelector('input[name="' + name + '"][value="' + value + '"]');
    if (el) { el.checked = true; }
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function t(key) {
    var v = I18N[state.lang] && I18N[state.lang][key];
    if (v === undefined) { v = I18N.en[key]; }
    return v === undefined ? key : v;
  }
  function tpl(key, vars) {
    var s = t(key);
    return s.replace(/\{(\w+)\}/g, function (m, name) {
      return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m;
    });
  }
  function num(id) { var v = parseFloat($(id).value); return isFinite(v) ? v : 0; }
  function numOrNull(id) {
    var raw = String($(id).value).trim();
    if (raw === '') { return null; }
    var v = parseFloat(raw);
    return isFinite(v) ? Math.max(0, v) : null;
  }
  function round2(v) { return Math.round(v * 100) / 100; }
  function roundInput(v) {
    var a = Math.abs(v);
    if (a >= 1000) { return Math.round(v); }
    return Math.round(v * 100) / 100;
  }
  function roundPrice(v) {
    var a = Math.abs(v);
    if (a >= 1000) { return Math.round(v); }
    if (a >= 10) { return Math.round(v * 100) / 100; }
    return Math.round(v * 1000) / 1000;
  }
  function assign(target, over) {
    if (!over) { return target; }
    for (var k in over) { if (Object.prototype.hasOwnProperty.call(over, k)) { target[k] = over[k]; } }
    return target;
  }
  function vehLabel(id) {
    var key = 'veh' + id.charAt(0).toUpperCase() + id.slice(1);
    return t(key);
  }
  function cmpName(key) { return key === 'hyb' ? t('vehHybrid') : (key === 'ev' ? t('vehEv') : t('vehGasoline')); }
  function curSymbol() { return state.cur === 'usd' ? '$' : '₩'; }
  function distUnit() { return state.unit === 'imperial' ? 'mi' : 'km'; }
  function volUnit() { return state.unit === 'imperial' ? 'gal' : 'L'; }
  function defaultEffUnit(isEv) { return isEv ? (state.unit === 'imperial' ? 'mikwh' : 'kmkwh') : (state.unit === 'imperial' ? 'mpg' : 'kml'); }
  function refPriceDisplay(vehicle) {
    var p = REF[state.cur].prices[vehicle];
    return roundInput(state.unit === 'imperial' ? p * L_PER_GAL : p);
  }
  function isEvEffUnit(u) { return u === 'kmkwh' || u === 'mikwh' || u === 'kwh100'; }

  function todayStr() {
    var d = new Date();
    var mm = d.getMonth() + 1; var dd = d.getDate();
    return d.getFullYear() + '-' + (mm < 10 ? '0' : '') + mm + '-' + (dd < 10 ? '0' : '') + dd;
  }
  function fmtSavedAt(iso) {
    if (!iso) { return ''; }
    return String(iso).replace('T', ' ').slice(0, 16);
  }

  /* Formatting */
  function fmtNum(n, dec) {
    if (!isFinite(n)) { n = 0; }
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function fmtMoney(v) {
    if (!isFinite(v)) { v = 0; }
    var neg = v < 0; var a = Math.abs(v); var s;
    if (state.cur === 'usd') {
      if (a >= 100) { s = '$' + Math.round(a).toLocaleString('en-US'); }
      else if (a >= 10) { s = '$' + a.toFixed(1); }
      else { s = '$' + a.toFixed(2); }
    } else {
      if (a >= 10) { s = '₩' + Math.round(a).toLocaleString('en-US'); }
      else { s = '₩' + (Math.round(a * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 }); }
    }
    return (neg ? '-' : '') + s;
  }
  function fmtPrice(v) {
    if (!isFinite(v)) { v = 0; }
    if (state.cur === 'usd') { return '$' + (Math.round(v * 100) / 100).toFixed(2); }
    return '₩' + Math.round(v).toLocaleString('en-US');
  }
  function fmtQty(v) {
    if (!isFinite(v)) { v = 0; }
    var a = Math.abs(v);
    if (a >= 1000) { return Math.round(v).toLocaleString('en-US'); }
    if (a >= 10) { return String(Math.round(v * 10) / 10); }
    return String(Math.round(v * 100) / 100);
  }
  function fmtDist(km) {
    var v = state.unit === 'imperial' ? km / KM_PER_MI : km;
    return fmtQty(v) + ' ' + distUnit();
  }
  function fmtFuelVolume(litres, dec) {
    var v = state.unit === 'imperial' ? litres / L_PER_GAL : litres;
    return fmtNum(v, dec === undefined ? 1 : dec) + ' ' + volUnit();
  }
  function fmtFuelVolumeSmart(litres) {
    var v = state.unit === 'imperial' ? litres / L_PER_GAL : litres;
    return fmtNum(v, Math.abs(v) >= 100 ? 0 : 1) + ' ' + volUnit();
  }
  function fmtCo2(kg) {
    if (!isFinite(kg)) { kg = 0; }
    if (kg >= 1000) { return fmtNum(kg / 1000, 1) + ' t'; }
    return Math.round(kg).toLocaleString('en-US') + ' kg';
  }
  function fmtYears(y) {
    if (!isFinite(y)) { return '—'; }
    if (y >= 100) { return fmtNum(y, 0); }
    return fmtNum(y, 1);
  }
  function fmtEnergy(kwh) { return fmtNum(kwh, kwh >= 100 ? 0 : 1) + ' kWh'; }

  /* Efficiency conversion */
  function effToKmPerUnit(value, effUnit) {
    if (!(value > 0)) { return 0; }
    var u = EFF_UNITS[effUnit];
    if (!u) { return 0; }
    return u.f(value);
  }
  function effUnitSwitch(unitId, fromSys, toSys) {
    if (fromSys === toSys) { return unitId; }
    if (fromSys === 'metric' && toSys === 'imperial') {
      if (unitId === 'kml') { return 'mpg'; }
      if (unitId === 'kmkwh') { return 'mikwh'; }
    } else if (fromSys === 'imperial' && toSys === 'metric') {
      if (unitId === 'mpg') { return 'kml'; }
      if (unitId === 'mikwh') { return 'kmkwh'; }
    }
    return unitId;
  }
  function effSwitchValue(value, unitId, fromSys, toSys) {
    var canonical = effToKmPerUnit(value, unitId);
    var newUnit = effUnitSwitch(unitId, fromSys, toSys);
    var u = EFF_UNITS[newUnit];
    if (!u) { return value; }
    return u.back(canonical);
  }

  /* GA4 event wrapper */
  function track(name, params) {
    try {
      if (typeof window.gtag === 'function') { window.gtag('event', name, params || {}); }
    } catch (e) { /* ignore */ }
  }
  function debounce(key, fn, ms) {
    if (state.timers[key]) { clearTimeout(state.timers[key]); }
    state.timers[key] = setTimeout(function () {
      state.timers[key] = null;
      fn();
    }, ms);
  }

  /* =====================================================================
   * 4. Toast & clipboard
   * ===================================================================== */

  var toastTimer = null;
  function showToast(msg) {
    var el = $('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }
  function copyText(text, toastMsg) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(ok ? (toastMsg || t('copiedMsg')) : t('copyFailMsg'));
      } catch (e) { showToast(t('copyFailMsg')); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(toastMsg || t('copiedMsg'));
      }, fallback);
    } else { fallback(); }
  }

  /* =====================================================================
   * 5. Reading & writing inputs
   * ===================================================================== */

  function readCommute() {
    return {
      mode: radioVal('cm-mode', 'oneway'),
      dist: Math.max(0, num('cm-dist')),
      days: clamp(Math.round(num('cm-days')) || 1, 1, 7),
      vehicle: radioVal('cm-vehicle', 'gasoline'),
      eff: Math.max(0, num('cm-eff')),
      effUnit: $('cm-eff-unit').value || 'kml',
      price: Math.max(0, num('cm-price')),
      home: Math.max(0, num('cm-home')),
      pub: Math.max(0, num('cm-pub')),
      share: clamp(Math.round(parseFloat($('cm-share').value) || 0), 0, 100),
      extra: Math.max(0, num('cm-extra'))
    };
  }
  function readCompare() {
    return {
      dist: Math.max(0, num('cp-dist')),
      gasEff: Math.max(0, num('cp-gas-eff')),
      gasPrice: Math.max(0, num('cp-gas-price')),
      gasVeh: numOrNull('cp-gas-veh'),
      hybEff: Math.max(0, num('cp-hyb-eff')),
      hybPrice: Math.max(0, num('cp-hyb-price')),
      hybVeh: numOrNull('cp-hyb-veh'),
      evEff: Math.max(0, num('cp-ev-eff')),
      evHome: Math.max(0, num('cp-ev-home')),
      evPub: Math.max(0, num('cp-ev-pub')),
      evShare: clamp(Math.round(parseFloat($('cp-ev-share').value) || 0), 0, 100),
      evVeh: numOrNull('cp-ev-veh')
    };
  }
  function readTrip() {
    return {
      dist: Math.max(0, num('tr-dist')),
      roundtrip: $('tr-roundtrip').checked,
      vehicle: radioVal('tr-vehicle', 'gasoline'),
      eff: Math.max(0, num('tr-eff')),
      effUnit: $('tr-eff-unit').value || 'kml',
      price: Math.max(0, num('tr-price')),
      range: Math.max(1, num('tr-range')),
      extras: Math.max(0, num('tr-extras')),
      passengers: clamp(Math.round(num('tr-passengers')) || 1, 1, 20)
    };
  }

  function buildEffOptions(sel, selected) {
    if (!sel) { return; }
    var isEv = isEvEffUnit(selected);
    var opts = isEv ? EV_EFF_OPTIONS : FUEL_EFF_OPTIONS;
    var html = '';
    for (var i = 0; i < opts.length; i++) {
      html += '<option value="' + opts[i] + '">' + EFF_UNITS[opts[i]].label + '</option>';
    }
    sel.innerHTML = html;
    sel.value = selected;
    if (sel.value !== selected) { sel.value = opts[0]; }
  }
  function toggleCommuteEvFields(isEv) {
    var f = $('cm-fuel-fields'); var e = $('cm-ev-fields');
    if (f) { f.hidden = isEv; }
    if (e) { e.hidden = !isEv; }
  }

  function writeCommute(c) {
    setRadio('cm-mode', c.mode === 'roundtrip' ? 'roundtrip' : 'oneway');
    $('cm-dist').value = round2(c.dist);
    $('cm-days').value = c.days;
    setRadio('cm-vehicle', VEH_IDS.indexOf(c.vehicle) !== -1 ? c.vehicle : 'gasoline');
    buildEffOptions($('cm-eff-unit'), EFF_UNITS[c.effUnit] ? c.effUnit : defaultEffUnit(c.vehicle === 'ev'));
    $('cm-eff').value = round2(c.eff);
    $('cm-price').value = roundPrice(c.price);
    $('cm-home').value = roundPrice(c.home);
    $('cm-pub').value = roundPrice(c.pub);
    $('cm-share').value = String(c.share);
    $('cm-extra').value = roundPrice(c.extra);
    toggleCommuteEvFields(c.vehicle === 'ev');
  }
  function writeCompare(c) {
    $('cp-dist').value = round2(c.dist);
    $('cp-gas-eff').value = round2(c.gasEff);
    $('cp-gas-price').value = roundPrice(c.gasPrice);
    $('cp-gas-veh').value = c.gasVeh === null || c.gasVeh === undefined ? '' : roundPrice(c.gasVeh);
    $('cp-hyb-eff').value = round2(c.hybEff);
    $('cp-hyb-price').value = roundPrice(c.hybPrice);
    $('cp-hyb-veh').value = c.hybVeh === null || c.hybVeh === undefined ? '' : roundPrice(c.hybVeh);
    $('cp-ev-eff').value = round2(c.evEff);
    $('cp-ev-home').value = roundPrice(c.evHome);
    $('cp-ev-pub').value = roundPrice(c.evPub);
    $('cp-ev-share').value = String(c.evShare);
    $('cp-ev-veh').value = c.evVeh === null || c.evVeh === undefined ? '' : roundPrice(c.evVeh);
  }
  function writeTrip(c) {
    $('tr-dist').value = round2(c.dist);
    $('tr-roundtrip').checked = !!c.roundtrip;
    setRadio('tr-vehicle', VEH_IDS.indexOf(c.vehicle) !== -1 ? c.vehicle : 'gasoline');
    buildEffOptions($('tr-eff-unit'), EFF_UNITS[c.effUnit] ? c.effUnit : defaultEffUnit(c.vehicle === 'ev'));
    $('tr-eff').value = round2(c.eff);
    $('tr-price').value = roundPrice(c.price);
    $('tr-range').value = round2(c.range);
    $('tr-extras').value = roundPrice(c.extras);
    $('tr-passengers').value = c.passengers;
  }

  /* Reference defaults for the current unit & currency */
  function defaultCommuteFor(vehicle, over) {
    var u = state.unit; var cur = state.cur; var isEv = vehicle === 'ev';
    var d = {
      mode: 'oneway', dist: REF_DIST.commute[u], days: 5, vehicle: vehicle,
      eff: REF_EFF[u][vehicle], effUnit: defaultEffUnit(isEv),
      price: isEv ? REF[cur].evPublic : refPriceDisplay(vehicle),
      home: REF[cur].evHome, pub: REF[cur].evPublic, share: 80, extra: 0
    };
    return assign(d, over);
  }
  function defaultCompare(over) {
    var u = state.unit; var cur = state.cur;
    var d = {
      dist: REF_DIST.compare[u],
      gasEff: REF_EFF[u].gasoline, gasPrice: refPriceDisplay('gasoline'), gasVeh: REF[cur].veh.gas,
      hybEff: REF_EFF[u].hybrid, hybPrice: refPriceDisplay('gasoline'), hybVeh: REF[cur].veh.hyb,
      evEff: REF_EFF[u].ev, evHome: REF[cur].evHome, evPub: REF[cur].evPublic, evShare: 80, evVeh: REF[cur].veh.ev
    };
    return assign(d, over);
  }
  function defaultTripFor(vehicle, over) {
    var u = state.unit; var cur = state.cur; var isEv = vehicle === 'ev';
    var d = {
      dist: REF_DIST.trip[u], roundtrip: true, vehicle: vehicle,
      eff: REF_EFF[u][vehicle], effUnit: defaultEffUnit(isEv),
      price: isEv ? REF[cur].evPublic : refPriceDisplay(vehicle),
      range: REF_RANGE[u][vehicle], extras: 0, passengers: 2
    };
    return assign(d, over);
  }

  /* Normalisers for stored data */
  function normalizeCommute(o) {
    var d = defaultCommuteFor('gasoline');
    if (!o || typeof o !== 'object') { return d; }
    if (o.mode === 'oneway' || o.mode === 'roundtrip') { d.mode = o.mode; }
    if (isFinite(o.dist)) { d.dist = Math.max(0, o.dist); }
    if (isFinite(o.days)) { d.days = clamp(Math.round(o.days), 1, 7); }
    if (VEH_IDS.indexOf(o.vehicle) !== -1) { d.vehicle = o.vehicle; }
    var isEv = d.vehicle === 'ev';
    d.effUnit = (EFF_UNITS[o.effUnit] && isEvEffUnit(o.effUnit) === isEv) ? o.effUnit : defaultEffUnit(isEv);
    if (isFinite(o.eff)) { d.eff = Math.max(0, o.eff); }
    else { d.eff = REF_EFF[state.unit][d.vehicle]; }
    if (!isFinite(o.eff) || (EFF_UNITS[o.effUnit] && isEvEffUnit(o.effUnit) !== isEv)) {
      /* vehicle kind changed without matching efficiency: fall back to reference efficiency for that vehicle */
      if (EFF_UNITS[o.effUnit] && isEvEffUnit(o.effUnit) !== isEv) { d.eff = REF_EFF[state.unit][d.vehicle]; }
    }
    if (isFinite(o.price)) { d.price = Math.max(0, o.price); }
    if (isFinite(o.home)) { d.home = Math.max(0, o.home); }
    if (isFinite(o.pub)) { d.pub = Math.max(0, o.pub); }
    if (isFinite(o.share)) { d.share = clamp(Math.round(o.share), 0, 100); }
    if (isFinite(o.extra)) { d.extra = Math.max(0, o.extra); }
    return d;
  }
  function normalizeCompare(o) {
    var d = defaultCompare();
    if (!o || typeof o !== 'object') { return d; }
    ['dist', 'gasEff', 'gasPrice', 'hybEff', 'hybPrice', 'evEff', 'evHome', 'evPub'].forEach(function (k) {
      if (isFinite(o[k])) { d[k] = Math.max(0, o[k]); }
    });
    if (isFinite(o.evShare)) { d.evShare = clamp(Math.round(o.evShare), 0, 100); }
    ['gasVeh', 'hybVeh', 'evVeh'].forEach(function (k) {
      if (o[k] === null) { d[k] = null; }
      else if (isFinite(o[k])) { d[k] = Math.max(0, o[k]); }
    });
    return d;
  }
  function normalizeTrip(o) {
    var d = defaultTripFor('gasoline');
    if (!o || typeof o !== 'object') { return d; }
    if (isFinite(o.dist)) { d.dist = Math.max(0, o.dist); }
    if (typeof o.roundtrip === 'boolean') { d.roundtrip = o.roundtrip; }
    if (VEH_IDS.indexOf(o.vehicle) !== -1) { d.vehicle = o.vehicle; }
    var isEv = d.vehicle === 'ev';
    d.effUnit = (EFF_UNITS[o.effUnit] && isEvEffUnit(o.effUnit) === isEv) ? o.effUnit : defaultEffUnit(isEv);
    if (isFinite(o.eff)) { d.eff = Math.max(0, o.eff); } else { d.eff = REF_EFF[state.unit][d.vehicle]; }
    if (EFF_UNITS[o.effUnit] && isEvEffUnit(o.effUnit) !== isEv) { d.eff = REF_EFF[state.unit][d.vehicle]; }
    if (isFinite(o.price)) { d.price = Math.max(0, o.price); }
    if (isFinite(o.range)) { d.range = Math.max(1, o.range); }
    if (isFinite(o.extras)) { d.extras = Math.max(0, o.extras); }
    if (isFinite(o.passengers)) { d.passengers = clamp(Math.round(o.passengers), 1, 20); }
    return d;
  }

  /* =====================================================================
   * 6. Core math (pure functions)
   * ===================================================================== */

  function computeCommute(c) {
    var fam = state.unit === 'imperial' ? KM_PER_MI : 1;
    var distInputKm = c.dist * fam;
    var dailyKm = c.mode === 'oneway' ? distInputKm * 2 : distInputKm;
    var annualDays = c.days * WEEKS_PER_YEAR;
    var isEv = c.vehicle === 'ev';
    var evRate = (c.home * c.share + c.pub * (100 - c.share)) / 100;
    var kmPerUnit = effToKmPerUnit(c.eff, c.effUnit);
    var pricePerL = state.unit === 'imperial' ? c.price / L_PER_GAL : c.price;
    var unitPrice = isEv ? evRate : pricePerL;
    var energyDaily = kmPerUnit > 0 ? dailyKm / kmPerUnit : 0;      /* litres (fuel) or kWh (EV) */
    var fuelDaily = energyDaily * unitPrice;
    var daily = fuelDaily + c.extra;
    var annual = daily * annualDays;
    var energyYearly = energyDaily * annualDays;
    var co2Annual = isEv ? energyYearly * CO2_PER_KWH : energyYearly * (CO2_PER_L[c.vehicle] || 0);
    return {
      isEv: isEv, dailyKm: dailyKm, annualDays: annualDays, annualKm: dailyKm * annualDays,
      evRate: evRate, kmPerUnit: kmPerUnit, unitPrice: unitPrice,
      energyDaily: energyDaily, energyMonthly: energyYearly / 12, energyYearly: energyYearly,
      fuelDaily: fuelDaily, fuelMonthly: fuelDaily * annualDays / 12, fuelYearly: fuelDaily * annualDays,
      extraDaily: c.extra, extraMonthly: c.extra * annualDays / 12, extraYearly: c.extra * annualDays,
      daily: daily, weekly: daily * c.days, monthly: annual / 12, yearly: annual, fiveYear: annual * 5,
      perKm: dailyKm > 0 ? daily / dailyKm : 0,
      co2Annual: co2Annual
    };
  }

  function paybackCalc(priceX, priceGas, annualSave) {
    if (priceX === null || priceX === undefined || priceGas === null || priceGas === undefined) {
      return { status: 'noprice', years: null };
    }
    var prem = priceX - priceGas;
    if (annualSave > 0) {
      if (prem <= 0) { return { status: 'already', years: 0, premium: prem, save: annualSave }; }
      return { status: 'ok', years: prem / annualSave, premium: prem, save: annualSave };
    }
    if (annualSave < 0) {
      if (prem < 0) { return { status: 'overtaken', years: (-prem) / (-annualSave), premium: prem, save: annualSave }; }
      return { status: 'never', years: null, premium: prem, save: annualSave };
    }
    return prem <= 0 ? { status: 'already', years: 0, premium: prem, save: 0 } : { status: 'never', years: null, premium: prem, save: 0 };
  }

  function computeCompare(c) {
    var fam = state.unit === 'imperial' ? KM_PER_MI : 1;
    var distKm = c.dist * fam;
    var gasKmPerL = state.unit === 'imperial' ? c.gasEff / KML_PER_MPG : c.gasEff;
    var hybKmPerL = state.unit === 'imperial' ? c.hybEff / KML_PER_MPG : c.hybEff;
    var evKmPerKwh = state.unit === 'imperial' ? c.evEff * KM_PER_MI : c.evEff;
    var gasPricePerL = state.unit === 'imperial' ? c.gasPrice / L_PER_GAL : c.gasPrice;
    var hybPricePerL = state.unit === 'imperial' ? c.hybPrice / L_PER_GAL : c.hybPrice;
    var evRate = (c.evHome * c.evShare + c.evPub * (100 - c.evShare)) / 100;

    function fuelCar(kmPerL, pricePerL, co2PerL) {
      var litres = kmPerL > 0 ? distKm / kmPerL : 0;
      var annual = litres * pricePerL;
      return { energyLitres: litres, annual: annual, fiveYear: annual * 5, perKm: distKm > 0 ? annual / distKm : 0, co2: litres * co2PerL };
    }
    var evKwh = evKmPerKwh > 0 ? distKm / evKmPerKwh : 0;
    var evAnnual = evKwh * evRate;
    var gas = fuelCar(gasKmPerL, gasPricePerL, CO2_PER_L.gasoline);
    var hyb = fuelCar(hybKmPerL, hybPricePerL, CO2_PER_L.hybrid);
    var ev = { energyKwh: evKwh, annual: evAnnual, fiveYear: evAnnual * 5, perKm: distKm > 0 ? evAnnual / distKm : 0, co2: evKwh * CO2_PER_KWH };

    var best = 'gas';
    if (hyb.annual < gas.annual) { best = 'hyb'; }
    if (ev.annual < (best === 'hyb' ? hyb.annual : gas.annual)) { best = 'ev'; }

    var payEv = paybackCalc(c.evVeh, c.gasVeh, gas.annual - ev.annual);
    var payHyb = paybackCalc(c.hybVeh, c.gasVeh, gas.annual - hyb.annual);

    return {
      distKm: distKm, gas: gas, hyb: hyb, ev: ev, evRate: evRate,
      payEv: payEv, payHyb: payHyb, best: best,
      total5: {
        gas: (c.gasVeh === null || c.gasVeh === undefined) ? null : c.gasVeh + gas.annual * 5,
        hyb: (c.hybVeh === null || c.hybVeh === undefined) ? null : c.hybVeh + hyb.annual * 5,
        ev: (c.evVeh === null || c.evVeh === undefined) ? null : c.evVeh + ev.annual * 5
      }
    };
  }

  function computeTrip(c) {
    var fam = state.unit === 'imperial' ? KM_PER_MI : 1;
    var oneWayKm = c.dist * fam;
    var totalKm = c.roundtrip ? oneWayKm * 2 : oneWayKm;
    var isEv = c.vehicle === 'ev';
    var kmPerUnit = effToKmPerUnit(c.eff, c.effUnit);
    var unitPrice = isEv ? c.price : (state.unit === 'imperial' ? c.price / L_PER_GAL : c.price);
    var energy = kmPerUnit > 0 ? totalKm / kmPerUnit : 0;
    var fuelCost = energy * unitPrice;
    var total = fuelCost + c.extras;
    var rangeKm = c.range * fam;
    var stops = 0;
    if (totalKm > 0 && rangeKm > 0) { stops = Math.max(0, Math.ceil(totalKm / rangeKm - 1e-9) - 1); }
    var co2 = isEv ? energy * CO2_PER_KWH : energy * (CO2_PER_L[c.vehicle] || 0);
    return {
      isEv: isEv, oneWayKm: oneWayKm, totalKm: totalKm, energy: energy,
      fuelCost: fuelCost, extras: c.extras, total: total,
      perPerson: total / c.passengers, fuelPerPerson: fuelCost / c.passengers,
      perKm: totalKm > 0 ? total / totalKm : 0,
      rangeKm: rangeKm, stops: stops, co2: co2
    };
  }

  /* =====================================================================
   * 7. Text builders (summary, share text, print sheet)
   * ===================================================================== */

  function commuteDistText(c) {
    var du = distUnit();
    if (c.mode === 'oneway') {
      return tpl('cmDistOnewayTxt', { one: fmtQty(c.dist) + ' ' + du, rt: fmtQty(c.dist * 2) + ' ' + du });
    }
    return tpl('cmDistRoundTxt', { rt: fmtQty(c.dist) + ' ' + du });
  }

  function buildCommuteSummary(c, r) {
    var lines = [];
    var du = distUnit();
    var effLabel = EFF_UNITS[c.effUnit] ? EFF_UNITS[c.effUnit].label : '';
    lines.push('⛽ ' + t('cmResultTitle'));
    lines.push(tpl('sumCommuteLine1', { dist: commuteDistText(c), days: c.days, veh: vehLabel(c.vehicle) }));
    if (r.isEv) {
      lines.push(tpl('sumCommuteEvLine2', { eff: fmtQty(c.eff), effUnit: effLabel, rate: fmtPrice(r.evRate), share: c.share }));
    } else {
      lines.push(tpl('sumCommuteLine2', { eff: fmtQty(c.eff), effUnit: effLabel, price: fmtPrice(c.price) + '/' + volUnit() }));
    }
    lines.push(tpl('sumCommuteLine3', { daily: fmtMoney(r.daily), weekly: fmtMoney(r.weekly), monthly: fmtMoney(r.monthly), yearly: fmtMoney(r.yearly) }));
    lines.push(tpl('sumCommuteLine4', {
      five: fmtMoney(r.fiveYear), du: du,
      per: fmtMoney(r.perKm * (state.unit === 'imperial' ? KM_PER_MI : 1)),
      co2: fmtCo2(r.co2Annual)
    }));
    return lines.join('\n');
  }

  function paybackShort(pb) {
    if (!pb) { return '—'; }
    if (pb.status === 'ok') { return tpl('cpPaybackYears', { y: fmtYears(pb.years) }); }
    if (pb.status === 'already') { return t('cpPaybackAlready'); }
    if (pb.status === 'never') { return t('cpPaybackNever'); }
    if (pb.status === 'overtaken') { return tpl('cpPaybackOvertaken', { y: fmtYears(pb.years) }); }
    return '—';
  }

  function buildCompareSummary(c, r) {
    var du = distUnit();
    var per = state.unit === 'imperial' ? KM_PER_MI : 1;
    var lines = [];
    lines.push('⚖️ ' + t('sumCompareTitle'));
    lines.push(tpl('sumCompareHead', { dist: fmtDist(r.distKm), gasPrice: fmtPrice(c.gasPrice) + '/' + volUnit(), rate: fmtPrice(r.evRate), share: c.evShare }));
    ['gas', 'hyb', 'ev'].forEach(function (k) {
      var d = r[k];
      lines.push(tpl('sumCompareRow', {
        veh: cmpName(k), annual: fmtMoney(d.annual), five: fmtMoney(d.fiveYear),
        du: du, per: fmtMoney(d.perKm * per), co2: fmtCo2(d.co2)
      }));
    });
    lines.push(tpl('sumComparePayback', { ev: paybackShort(r.payEv), hyb: paybackShort(r.payHyb) }));
    if (r.total5.gas !== null || r.total5.hyb !== null || r.total5.ev !== null) {
      lines.push(tpl('sumCompareFive', {
        g: r.total5.gas === null ? '—' : fmtMoney(r.total5.gas),
        h: r.total5.hyb === null ? '—' : fmtMoney(r.total5.hyb),
        e: r.total5.ev === null ? '—' : fmtMoney(r.total5.ev)
      }));
    }
    return lines.join('\n');
  }

  function tripStopsText(r) {
    if (r.stops === 0) { return t('trStopsNone'); }
    return tpl('trStopsFmt', { n: r.stops, r: fmtDist(r.rangeKm) });
  }

  function buildTripSummary(r, c) {
    var veh = vehLabel(c.vehicle);
    var energyTxt = r.isEv ? fmtNum(r.energy, 1) + ' kWh' : fmtFuelVolume(r.energy, 1);
    var stopsTxt = r.stops === 0 ? t('trSumStopsNone') : tpl('trSumStopsFmt', { n: r.stops });
    var modeTxt = c.roundtrip ? tpl('trSumRound', { oneway: fmtDist(r.oneWayKm) }) : t('trSumOneway');
    var lines = [];
    lines.push('🚗 ' + t('trShareTitleTxt'));
    lines.push(tpl('trSumDist', { total: fmtDist(r.totalKm), mode: modeTxt, veh: veh }));
    lines.push(tpl('trSumEnergy', { energy: energyTxt, stops: stopsTxt }));
    lines.push(tpl('trSumCost', { fuel: fmtMoney(r.fuelCost), extras: fmtMoney(r.extras), total: fmtMoney(r.total) }));
    lines.push(tpl('trSumSplit', { pax: c.passengers, pp: fmtMoney(r.perPerson), fpp: fmtMoney(r.fuelPerPerson) }));
    lines.push(tpl('trSumCo2', { co2: fmtCo2(r.co2) }));
    lines.push(t('trSumFine'));
    return lines.join('\n');
  }

  function metaLine() {
    return tpl('rpMetaFmt', {
      date: todayStr(),
      units: t(state.unit === 'imperial' ? 'unitShortImperial' : 'unitShortMetric'),
      currency: state.cur.toUpperCase()
    });
  }

  function buildCombinedSummary(commute, compare, trip) {
    var lines = [];
    lines.push('📊 ' + t('brand') + ' — ' + t('rpReportTitle'));
    lines.push(metaLine());
    lines.push('');
    lines.push('━━ ' + t('rpSecCommute') + ' ━━');
    lines.push(buildCommuteSummary(commute, computeCommute(commute)));
    lines.push('');
    lines.push('━━ ' + t('rpSecCompare') + ' ━━');
    lines.push(buildCompareSummary(compare, computeCompare(compare)));
    lines.push('');
    lines.push('━━ ' + t('rpSecTrip') + ' ━━');
    lines.push(buildTripSummary(computeTrip(trip), trip));
    lines.push('');
    lines.push('※ ' + t('rpFineNote'));
    return lines.join('\n');
  }

  function updatePrint() {
    var el = $('print-summary');
    if (!el) { return; }
    var cm = readCommute(), cp = readCompare(), tr = readTrip();
    var cr = computeCommute(cm), cpr = computeCompare(cp), trr = computeTrip(tr);
    var per = state.unit === 'imperial' ? KM_PER_MI : 1;
    var du = distUnit();
    var h = '';
    h += '<div class="print-sheet">';
    h += '<h1>' + esc(t('prTitle')) + '</h1>';
    h += '<p class="print-meta">' + esc(tpl('prMeta', { date: todayStr(), units: t(state.unit === 'imperial' ? 'unitShortImperial' : 'unitShortMetric'), currency: state.cur.toUpperCase() })) + '</p>';

    h += '<h2>' + esc(t('prH1')) + '</h2><table>';
    h += '<tr><th>' + esc(t('prInput')) + '</th><td>' + esc(tpl('prCommuteInput', { dist: commuteDistText(cm), days: cm.days, veh: vehLabel(cm.vehicle) })) + '</td></tr>';
    var effLabel = EFF_UNITS[cm.effUnit] ? EFF_UNITS[cm.effUnit].label : '';
    var priceTxt = cr.isEv
      ? fmtPrice(cr.evRate) + '/kWh (' + cm.share + '% home)'
      : fmtPrice(cm.price) + '/' + volUnit();
    h += '<tr><th>' + esc(t('prEffPrice')) + '</th><td>' + esc(fmtQty(cm.eff) + ' ' + effLabel + ' · ' + priceTxt) + '</td></tr>';
    h += '<tr><th>' + esc(t('cmMetricDaily')) + '</th><td class="num">' + esc(fmtMoney(cr.daily)) + '</td></tr>';
    h += '<tr><th>' + esc(t('cmMetricWeekly')) + '</th><td class="num">' + esc(fmtMoney(cr.weekly)) + '</td></tr>';
    h += '<tr><th>' + esc(t('cmResultTitle')) + '</th><td class="num">' + esc(fmtMoney(cr.monthly)) + '</td></tr>';
    h += '<tr><th>' + esc(t('cmMetricYearly')) + '</th><td class="num">' + esc(fmtMoney(cr.yearly)) + '</td></tr>';
    h += '<tr><th>' + esc(t('cmMetric5yr')) + '</th><td class="num">' + esc(fmtMoney(cr.fiveYear)) + '</td></tr>';
    h += '<tr><th>' + esc(t(state.unit === 'imperial' ? 'cmPerMi' : 'cmPerKm')) + '</th><td class="num">' + esc(fmtMoney(cr.perKm * per)) + '</td></tr>';
    h += '<tr><th>' + esc(t('prDailyEnergy')) + '</th><td class="num">' + esc(cr.isEv ? fmtEnergy(cr.energyDaily) : fmtFuelVolume(cr.energyDaily, 1)) + '</td></tr>';
    h += '<tr><th>' + esc(t('prMonthEnergy')) + '</th><td class="num">' + esc(cr.isEv ? fmtEnergy(cr.energyMonthly) : fmtFuelVolumeSmart(cr.energyMonthly)) + '</td></tr>';
    h += '<tr><th>' + esc(t('cmHlCo2')) + '</th><td class="num">' + esc(fmtCo2(cr.co2Annual)) + '</td></tr>';
    h += '</table>';

    h += '<h2>' + esc(t('prH2')) + '</h2><table><tr><th></th><th class="num">' + esc(t('vehGasoline')) + '</th><th class="num">' + esc(t('vehHybrid')) + '</th><th class="num">' + esc(t('vehEv')) + '</th></tr>';
    function row(label, g, hy, ev) {
      h += '<tr><th>' + esc(label) + '</th><td class="num">' + esc(g) + '</td><td class="num">' + esc(hy) + '</td><td class="num">' + esc(ev) + '</td></tr>';
    }
    row(t('cpAnnualLabel'), fmtMoney(cpr.gas.annual), fmtMoney(cpr.hyb.annual), fmtMoney(cpr.ev.annual));
    row(t('cp5yr'), fmtMoney(cpr.gas.fiveYear), fmtMoney(cpr.hyb.fiveYear), fmtMoney(cpr.ev.fiveYear));
    row(t(state.unit === 'imperial' ? 'cpPerMi' : 'cpPerKm'), fmtMoney(cpr.gas.perKm * per), fmtMoney(cpr.hyb.perKm * per), fmtMoney(cpr.ev.perKm * per));
    row(t('cpCo2'), fmtCo2(cpr.gas.co2), fmtCo2(cpr.hyb.co2), fmtCo2(cpr.ev.co2));
    row(t('cpTotal5'), cpr.total5.gas === null ? '—' : fmtMoney(cpr.total5.gas), cpr.total5.hyb === null ? '—' : fmtMoney(cpr.total5.hyb), cpr.total5.ev === null ? '—' : fmtMoney(cpr.total5.ev));
    row(t('cpPayback'), t('cpPaybackBaseline'), paybackShort(cpr.payHyb), paybackShort(cpr.payEv));
    h += '</table>';

    h += '<h2>' + esc(t('prH3')) + '</h2><table>';
    var modeTxt = tr.roundtrip ? t('trSumRound').replace('{oneway}', fmtDist(trr.oneWayKm)) : t('trSumOneway');
    h += '<tr><th>' + esc(t('trInputTitle')) + '</th><td>' + esc(tpl('prTripInput', { dist: fmtDist(trr.totalKm), mode: modeTxt, veh: vehLabel(tr.vehicle), pax: tr.passengers })) + '</td></tr>';
    h += '<tr><th>' + esc(t('trHlFuel')) + '</th><td class="num">' + esc(fmtMoney(trr.fuelCost)) + '</td></tr>';
    h += '<tr><th>' + esc(t('trHlExtras')) + '</th><td class="num">' + esc(fmtMoney(trr.extras)) + '</td></tr>';
    h += '<tr><th>' + esc(t('prTotal')) + '</th><td class="num">' + esc(fmtMoney(trr.total)) + '</td></tr>';
    h += '<tr><th>' + esc(t('trHlPerPerson')) + '</th><td class="num">' + esc(fmtMoney(trr.perPerson)) + '</td></tr>';
    h += '<tr><th>' + esc(t('trHlFuelPP')) + '</th><td class="num">' + esc(fmtMoney(trr.fuelPerPerson)) + '</td></tr>';
    h += '<tr><th>' + esc(t('trHlEnergy')) + '</th><td class="num">' + esc(trr.isEv ? fmtNum(trr.energy, 1) + ' kWh' : fmtFuelVolume(trr.energy, 1)) + '</td></tr>';
    h += '<tr><th>' + esc(t('trHlStops')) + '</th><td class="num">' + esc(tripStopsText(trr)) + '</td></tr>';
    h += '<tr><th>' + esc(t(state.unit === 'imperial' ? 'cmPerMi' : 'cmPerKm')) + '</th><td class="num">' + esc(fmtMoney(trr.perKm * per)) + '</td></tr>';
    h += '</table>';
    h += '<p class="print-fine">' + esc(t('prFine')) + '</p>';
    h += '</div>';
    el.innerHTML = h;
  }

  /* =====================================================================
   * 8. Renderers
   * ===================================================================== */

  function saveCommute(c) { try { localStorage.setItem(STORE_COMMUTE, JSON.stringify(c)); } catch (e) { /* ignore */ } }
  function saveCompare(c) { try { localStorage.setItem(STORE_COMPARE, JSON.stringify(c)); } catch (e) { /* ignore */ } }
  function saveTrip(c) { try { localStorage.setItem(STORE_TRIP, JSON.stringify(c)); } catch (e) { /* ignore */ } }
  function saveSettings() { try { localStorage.setItem(STORE_SETTINGS, JSON.stringify({ unit: state.unit, cur: state.cur, fx: state.fx })); } catch (e) { /* ignore */ } }
  function saveScenarios() { try { localStorage.setItem(STORE_SCENARIOS, JSON.stringify(state.scenarios)); } catch (e) { /* ignore */ } }

  function recalcCommute(emit) {
    var c = readCommute();
    var r = computeCommute(c);
    var per = state.unit === 'imperial' ? KM_PER_MI : 1;
    var status = commuteDistText(c);
    if (r.isEv) { status += ' · ' + tpl('cmEvStatus', { share: c.share, rate: fmtPrice(r.evRate) + '/kWh' }); }
    $('cm-out-status').textContent = status;
    $('cm-share-val').textContent = c.share + '%';
    $('cm-ev-rate').textContent = fmtPrice(r.evRate) + '/kWh';

    $('cm-out-monthly').textContent = fmtMoney(r.monthly);
    $('cm-out-daily').textContent = fmtMoney(r.daily);
    $('cm-out-weekly').textContent = fmtMoney(r.weekly);
    $('cm-out-yearly').textContent = fmtMoney(r.yearly);
    $('cm-out-5yr').textContent = fmtMoney(r.fiveYear);
    $('cm-out-perkm').textContent = fmtMoney(r.perKm * per);

    $('cm-out-daily-sub').textContent = tpl('cmDayDistSub', { rt: fmtDist(r.dailyKm) });
    $('cm-out-weekly-sub').textContent = tpl('cmWeekSub', { days: c.days });
    $('cm-out-yearly-sub').textContent = tpl('cmYearSub', { days: r.annualDays });
    $('cm-out-perkm-sub').textContent = t('cmPerKmSub');
    $('cm-perkm-label').textContent = state.unit === 'imperial' ? t('cmPerMi') : t('cmPerKm');

    $('cm-hl-fuel').textContent = fmtMoney(r.fuelMonthly);
    $('cm-hl-extra').textContent = fmtMoney(r.extraMonthly);
    $('cm-hl-energy').textContent = r.isEv ? fmtEnergy(r.energyMonthly) : fmtFuelVolumeSmart(r.energyMonthly);
    $('cm-hl-co2').textContent = fmtCo2(r.co2Annual);

    saveCommute(c);
    if (emit) { track('commute_calculate', { vehicle_type: c.vehicle, trip_mode: c.mode, unit: state.unit, currency: state.cur }); }
    refreshReport();
  }

  function paybackText(pb) {
    if (!pb) { return '—'; }
    if (pb.status === 'ok') { return tpl('cpPaybackYears', { y: fmtYears(pb.years) }); }
    if (pb.status === 'already') { return t('cpPaybackAlready'); }
    if (pb.status === 'never') { return t('cpPaybackNever'); }
    if (pb.status === 'overtaken') { return tpl('cpPaybackOvertaken', { y: fmtYears(pb.years) }); }
    return '—';
  }
  function paybackLine(pb, key) {
    var name = cmpName(key);
    if (!pb) { return '—'; }
    if (pb.status === 'ok') { return tpl('cpPaybackLine', { name: name, prem: fmtMoney(pb.premium), save: fmtMoney(pb.save), y: fmtYears(pb.years) }); }
    if (pb.status === 'already') { return tpl('cpPaybackLineAlready', { name: name }); }
    if (pb.status === 'never') { return tpl('cpPaybackLineNever', { name: name }); }
    if (pb.status === 'overtaken') { return tpl('cpPaybackLineOvertaken', { name: name, y: fmtYears(pb.years) }); }
    return tpl('cpPaybackLineNoPrice', { name: name });
  }

  function recalcCompare(emit) {
    var c = readCompare();
    var r = computeCompare(c);
    var per = state.unit === 'imperial' ? KM_PER_MI : 1;
    var perLabel = state.unit === 'imperial' ? t('cpPerMi') : t('cpPerKm');
    $('cp-ev-share-val').textContent = c.evShare + '%';
    $('cp-ev-rate-note').textContent = tpl('cpEvRateNote', {
      rate: fmtPrice(r.evRate), home: c.evShare, homeRate: fmtPrice(c.evHome),
      pub: 100 - c.evShare, pubRate: fmtPrice(c.evPub), dist: fmtDist(r.distKm)
    });

    var maxAnnual = Math.max(r.gas.annual, r.hyb.annual, r.ev.annual, 0);
    function card(prefix, data, key, pay) {
      $('cp-' + prefix + '-annual').textContent = fmtMoney(data.annual);
      var pct = maxAnnual > 0 ? Math.max(2, Math.round(data.annual / maxAnnual * 100)) : 0;
      $('cp-' + prefix + '-bar').style.width = pct + '%';
      $('cp-' + prefix + '-5yr').textContent = fmtMoney(data.fiveYear);
      $('cp-' + prefix + '-perkm').textContent = fmtMoney(data.perKm * per);
      $('cp-' + prefix + '-perkm-label').textContent = perLabel;
      $('cp-' + prefix + '-co2').textContent = fmtCo2(data.co2);
      $('cp-' + prefix + '-energy').textContent = key === 'ev' ? fmtEnergy(data.energyKwh) : fmtFuelVolumeSmart(data.energyLitres);
      var t5 = r.total5[key];
      $('cp-' + prefix + '-total5').textContent = t5 === null ? '—' : fmtMoney(t5);
      $('cp-' + prefix + '-payback').textContent = key === 'gas' ? t('cpPaybackBaseline') : paybackText(pay);
      var isBest = (r.best === key) && maxAnnual > 0;
      $('cp-' + prefix + '-best').hidden = !isBest;
      var cardEl = $('cp-res-' + prefix);
      if (cardEl) { cardEl.classList.toggle('is-best', isBest); }
    }
    card('gas', r.gas, 'gas', null);
    card('hyb', r.hyb, 'hyb', r.payHyb);
    card('ev', r.ev, 'ev', r.payEv);

    if (r.best === 'gas' || r.gas.annual <= 0) {
      $('cp-hl-best').textContent = tpl('cpBestSame', { cost: fmtMoney(r.gas.annual) });
    } else {
      var bestAnnual = r.best === 'hyb' ? r.hyb.annual : r.ev.annual;
      $('cp-hl-best').textContent = tpl('cpBestLine', { name: cmpName(r.best), cost: fmtMoney(bestAnnual), save: fmtMoney(r.gas.annual - bestAnnual) });
    }
    $('cp-hl-ev-payback').textContent = paybackLine(r.payEv, 'ev');
    $('cp-hl-hyb-payback').textContent = paybackLine(r.payHyb, 'hyb');

    var totals = [['gas', r.total5.gas], ['hyb', r.total5.hyb], ['ev', r.total5.ev]];
    var have = totals.filter(function (x) { return x[1] !== null; });
    if (have.length) {
      var minT = have[0];
      for (var i = 1; i < have.length; i++) { if (have[i][1] < minT[1]) { minT = have[i]; } }
      $('cp-hl-five').textContent = cmpName(minT[0]) + ' ' + fmtMoney(minT[1]);
      $('cp-hl-five-sub').textContent = tpl('cpFiveSubFmt', {
        g: r.total5.gas === null ? '—' : fmtMoney(r.total5.gas),
        h: r.total5.hyb === null ? '—' : fmtMoney(r.total5.hyb),
        e: r.total5.ev === null ? '—' : fmtMoney(r.total5.ev)
      });
    } else {
      $('cp-hl-five').textContent = '—';
      $('cp-hl-five-sub').textContent = t('cpFiveNone');
    }

    saveCompare(c);
    if (emit) { track('compare_calculate', { ev_home_share: c.evShare, unit: state.unit, currency: state.cur }); }
    refreshReport();
  }

  function recalcTrip(emit) {
    var c = readTrip();
    var r = computeTrip(c);
    var per = state.unit === 'imperial' ? KM_PER_MI : 1;
    $('tr-out-total').textContent = fmtMoney(r.total);
    $('tr-out-status').textContent = c.roundtrip
      ? tpl('trStatusRound', { total: fmtDist(r.totalKm), veh: vehLabel(c.vehicle), pax: c.passengers })
      : tpl('trStatusOneway', { total: fmtDist(r.totalKm), veh: vehLabel(c.vehicle), pax: c.passengers });
    $('tr-hl-perperson').textContent = fmtMoney(r.perPerson);
    $('tr-hl-fuelpp').textContent = fmtMoney(r.fuelPerPerson);
    $('tr-hl-fuel').textContent = fmtMoney(r.fuelCost);
    $('tr-hl-extras').textContent = fmtMoney(r.extras);
    $('tr-hl-energy').textContent = r.isEv ? fmtEnergy(r.energy) : fmtFuelVolume(r.energy, 1);
    $('tr-hl-stops').textContent = r.stops === 0 ? t('trStopsNoneShort') : tpl('trStopsShort', { n: r.stops });
    $('tr-hl-perkm').textContent = fmtMoney(r.perKm * per);
    $('tr-perkm-label').textContent = state.unit === 'imperial' ? t('cmPerMi') : t('cmPerKm');
    $('tr-summary').textContent = buildTripSummary(r, c);

    saveTrip(c);
    if (emit) { track('trip_calculate', { vehicle_type: c.vehicle, passengers: c.passengers, unit: state.unit, currency: state.cur }); }
    refreshReport();
  }

  function refreshReport() {
    var commute = readCommute(), compare = readCompare(), trip = readTrip();
    $('rp-summary-text').textContent = buildCombinedSummary(commute, compare, trip);
    $('rp-date').textContent = metaLine();
    renderScenarioList();
    updatePrint();
  }

  /* =====================================================================
   * 9. Scenarios (localStorage only)
   * ===================================================================== */

  function withSettings(s, fn) {
    var o = { unit: state.unit, cur: state.cur, fx: state.fx };
    if (s && (s.unit === 'metric' || s.unit === 'imperial')) { state.unit = s.unit; }
    if (s && (s.cur === 'krw' || s.cur === 'usd')) { state.cur = s.cur; }
    if (s && isFinite(s.fx) && s.fx > 0) { state.fx = s.fx; }
    try { return fn(); } finally { state.unit = o.unit; state.cur = o.cur; state.fx = o.fx; }
  }

  function sampleScenarios() {
    var base = { unit: state.unit, cur: state.cur, fx: state.fx };
    var out = [];
    withSettings(base, function () {
      var now = new Date().toISOString();
      out.push({
        id: 'sc-sample-1', nameKey: 'rpExample1Name', name: t('rpExample1Name'), savedAt: now, settings: base, sample: true,
        commute: defaultCommuteFor('gasoline', { days: 5 }),
        compare: defaultCompare(),
        trip: defaultTripFor('gasoline', { passengers: 4, extras: REF[state.cur].tripExtras })
      });
      out.push({
        id: 'sc-sample-2', nameKey: 'rpExample2Name', name: t('rpExample2Name'), savedAt: now, settings: base, sample: true,
        commute: defaultCommuteFor('ev', { days: 5 }),
        compare: defaultCompare(),
        trip: defaultTripFor('ev', { passengers: 4, extras: REF[state.cur].tripExtras })
      });
    });
    return out;
  }

  function restoreScenarios() {
    var raw = null;
    try { raw = localStorage.getItem(STORE_SCENARIOS); } catch (e) { raw = null; }
    if (raw === null) {
      state.scenarios = sampleScenarios();
      saveScenarios();
      return;
    }
    var arr = null;
    try { arr = JSON.parse(raw); } catch (e2) { arr = null; }
    if (!Array.isArray(arr)) { arr = []; }
    state.scenarios = [];
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (!it || typeof it !== 'object' || !it.commute || !it.compare || !it.trip) { continue; }
      var set = it.settings && typeof it.settings === 'object' ? it.settings : {};
      state.scenarios.push({
        id: String(it.id || ('sc-' + i)),
        nameKey: (it.nameKey === 'rpExample1Name' || it.nameKey === 'rpExample2Name') ? it.nameKey : null,
        name: String(it.name || t('rpNameDefault').replace('{n}', String(i + 1))),
        savedAt: it.savedAt || new Date().toISOString(),
        settings: {
          unit: set.unit === 'imperial' ? 'imperial' : 'metric',
          cur: set.cur === 'usd' ? 'usd' : 'krw',
          fx: isFinite(set.fx) && set.fx > 0 ? set.fx : 1450
        },
        commute: normalizeCommute(it.commute),
        compare: normalizeCompare(it.compare),
        trip: normalizeTrip(it.trip)
      });
    }
    /* normalisation depends on state.unit/state.cur — re-normalise under each scenario's own settings */
    for (var j = 0; j < state.scenarios.length; j++) {
      var sc = state.scenarios[j];
      (function (s) {
        withSettings(s.settings, function () {
          s.commute = normalizeCommute(s.commute);
          s.compare = normalizeCompare(s.compare);
          s.trip = normalizeTrip(s.trip);
        });
      })(sc);
    }
    saveScenarios();
  }

  function findScenario(id) {
    for (var i = 0; i < state.scenarios.length; i++) { if (state.scenarios[i].id === id) { return state.scenarios[i]; } }
    return null;
  }

  function renderScenarioList() {
    var list = $('rp-list');
    if (!list) { return; }
    $('rp-count').textContent = String(state.scenarios.length);
    if (!state.scenarios.length) {
      list.innerHTML = '';
      $('rp-empty').hidden = false;
      return;
    }
    $('rp-empty').hidden = true;
    var html = '';
    for (var i = 0; i < state.scenarios.length; i++) {
      var sc = state.scenarios[i];
      var facts = withSettings(sc.settings, function () {
        var cr = computeCommute(sc.commute);
        var cpr = computeCompare(sc.compare);
        var tr = computeTrip(sc.trip);
        var compareTxt = tpl('rpListCompareV', { name: cmpName(cpr.best), cost: fmtMoney(cpr[cpr.best].annual) });
        if (cpr.best !== 'gas' && cpr.gas.annual > cpr[cpr.best].annual) {
          compareTxt += ' · ' + tpl('rpListCompareSave', { save: fmtMoney(cpr.gas.annual - cpr[cpr.best].annual) });
        }
        return {
          commute: tpl('rpListCommuteV', { veh: vehLabel(sc.commute.vehicle), monthly: fmtMoney(cr.monthly), yearly: fmtMoney(cr.yearly) }),
          compare: compareTxt,
          trip: tpl('rpListTripV', { total: fmtMoney(tr.total), pp: fmtMoney(tr.perPerson), pax: sc.trip.passengers })
        };
      });
      var curLabel = String(sc.settings.cur || 'krw').toUpperCase();
      var unitLabel = t(sc.settings.unit === 'imperial' ? 'unitShortImperial' : 'unitShortMetric');
      html += '<div class="sc-item" data-sc-id="' + esc(sc.id) + '">'
        + '<div class="sc-item-head"><div class="sc-item-title-wrap">'
        + '<p class="sc-item-title">' + esc(sc.nameKey ? t(sc.nameKey) : sc.name) + '</p>'
        + '<p class="sc-item-when">' + esc(tpl('rpSavedMeta', { date: fmtSavedAt(sc.savedAt), cur: curLabel, unit: unitLabel })) + '</p>'
        + '</div></div>'
        + '<ul class="sc-lines">'
        + '<li><span class="sc-k">' + esc(t('rpListCommuteK')) + '</span><span class="sc-v">' + esc(facts.commute) + '</span></li>'
        + '<li><span class="sc-k">' + esc(t('rpListCompareK')) + '</span><span class="sc-v">' + esc(facts.compare) + '</span></li>'
        + '<li><span class="sc-k">' + esc(t('rpListTripK')) + '</span><span class="sc-v">' + esc(facts.trip) + '</span></li>'
        + '</ul>'
        + '<div class="sc-item-actions">'
        + '<button class="btn btn-primary" type="button" data-sc-act="load" data-id="' + esc(sc.id) + '">' + esc(t('rpLoad')) + '</button>'
        + '<button class="btn" type="button" data-sc-act="copy" data-id="' + esc(sc.id) + '">' + esc(t('rpCopyOne')) + '</button>'
        + '<button class="btn btn-danger-ghost" type="button" data-sc-act="delete" data-id="' + esc(sc.id) + '">' + esc(t('rpDelete')) + '</button>'
        + '</div></div>';
    }
    list.innerHTML = html;
  }

  function saveCurrentScenario() {
    var nameInput = $('rp-name');
    var name = String(nameInput.value || '').trim();
    if (!name) { name = tpl('rpNameDefault', { n: state.scenarios.length + 1 }); }
    var sc = {
      id: 'sc-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      nameKey: null,
      name: name.slice(0, 60),
      savedAt: new Date().toISOString(),
      settings: { unit: state.unit, cur: state.cur, fx: state.fx },
      commute: readCommute(),
      compare: readCompare(),
      trip: readTrip()
    };
    state.scenarios.unshift(sc);
    saveScenarios();
    nameInput.value = '';
    renderScenarioList();
    showToast(t('rpSavedToast'));
    track('scenario_save', { count: state.scenarios.length });
  }

  function loadScenario(sc) {
    if (!sc) { return; }
    var st = sc.settings || {};
    state.unit = st.unit === 'imperial' ? 'imperial' : 'metric';
    state.cur = st.cur === 'usd' ? 'usd' : 'krw';
    state.fx = isFinite(st.fx) && st.fx > 0 ? st.fx : state.fx;
    syncSettingInputs();
    writeCommute(normalizeCommute(sc.commute));
    writeCompare(normalizeCompare(sc.compare));
    writeTrip(normalizeTrip(sc.trip));
    updateUnitLabels();
    saveSettings();
    recalcCommute(false);
    recalcCompare(false);
    recalcTrip(false);
    refreshReport();
    showToast(t('rpLoadToast'));
    track('scenario_load', {});
  }

  function addSampleScenarios() {
    var samples = sampleScenarios();
    var added = 0;
    for (var i = 0; i < samples.length; i++) {
      var exists = state.scenarios.some(function (x) { return (x.nameKey && x.nameKey === samples[i].nameKey) || x.name === samples[i].name; });
      if (!exists) {
        samples[i].id = 'sc-sample-' + Date.now() + '-' + i;
        state.scenarios.push(samples[i]);
        added++;
      }
    }
    saveScenarios();
    renderScenarioList();
    showToast(t('rpExampleToast'));
    track('example_click', { area: 'report' });
  }

  /* =====================================================================
   * 10. Settings (units, currency, exchange rate)
   * ===================================================================== */

  function syncSettingInputs() {
    var um = $('unit-metric'), ui = $('unit-imperial');
    if (um && ui) { um.checked = state.unit === 'metric'; ui.checked = state.unit === 'imperial'; }
    var ck = $('cur-krw'), cu = $('cur-usd');
    if (ck && cu) { ck.checked = state.cur === 'krw'; cu.checked = state.cur === 'usd'; }
    var fx = $('fx-rate');
    if (fx && document.activeElement !== fx) { fx.value = String(state.fx); }
  }

  function updateUnitLabels() {
    var du = distUnit(), vu = volUnit(), cs = curSymbol();
    ['cm-dist-unit', 'cp-dist-unit', 'tr-dist-unit', 'tr-range-unit'].forEach(function (id) {
      var el = $(id); if (el) { el.textContent = du; }
    });
    var cmVeh = radioVal('cm-vehicle', 'gasoline');
    var trVeh = radioVal('tr-vehicle', 'gasoline');
    $('cm-price-unit').textContent = cs + '/' + (cmVeh === 'ev' ? 'kWh' : vu);
    $('tr-price-unit').textContent = cs + '/' + (trVeh === 'ev' ? 'kWh' : vu);
    $('cp-gas-price-unit').textContent = cs + '/' + vu;
    $('cp-hyb-price-unit').textContent = cs + '/' + vu;
    ['cm-home-unit', 'cm-pub-unit', 'cp-ev-home-unit', 'cp-ev-pub-unit'].forEach(function (id) {
      var el = $(id); if (el) { el.textContent = cs + '/kWh'; }
    });
    $('cp-gas-eff-unit').textContent = state.unit === 'imperial' ? 'mpg' : 'km/L';
    $('cp-hyb-eff-unit').textContent = state.unit === 'imperial' ? 'mpg' : 'km/L';
    $('cp-ev-eff-unit').textContent = state.unit === 'imperial' ? 'mi/kWh' : 'km/kWh';
    var perLabel = state.unit === 'imperial' ? t('cmPerMi') : t('cmPerKm');
    ['cm-perkm-label', 'tr-perkm-label'].forEach(function (id) { var el = $(id); if (el) { el.textContent = perLabel; } });
    var cpPerLabel = state.unit === 'imperial' ? t('cpPerMi') : t('cpPerKm');
    ['cp-gas-perkm-label', 'cp-hyb-perkm-label', 'cp-ev-perkm-label'].forEach(function (id) { var el = $(id); if (el) { el.textContent = cpPerLabel; } });
  }

  function applyCommuteVehicle(vt) {
    var u = state.unit, cur = state.cur, isEv = vt === 'ev';
    buildEffOptions($('cm-eff-unit'), defaultEffUnit(isEv));
    $('cm-eff').value = roundInput(REF_EFF[u][vt]);
    if (isEv) {
      $('cm-home').value = roundInput(REF[cur].evHome);
      $('cm-pub').value = roundInput(REF[cur].evPublic);
    } else {
      $('cm-price').value = roundInput(refPriceDisplay(vt));
    }
    toggleCommuteEvFields(isEv);
    updateUnitLabels();
  }
  function applyTripVehicle(vt) {
    var u = state.unit, cur = state.cur, isEv = vt === 'ev';
    buildEffOptions($('tr-eff-unit'), defaultEffUnit(isEv));
    $('tr-eff').value = roundInput(REF_EFF[u][vt]);
    $('tr-price').value = roundInput(isEv ? REF[cur].evPublic : refPriceDisplay(vt));
    $('tr-range').value = roundInput(REF_RANGE[u][vt]);
    updateUnitLabels();
  }

  /* Pure conversions used both by the toggle handlers and by URL settings */
  function convertCommuteUnit(c, from, to) {
    if (from === to) { return c; }
    c.dist = from === 'metric' ? c.dist / KM_PER_MI : c.dist * KM_PER_MI;
    c.eff = effSwitchValue(c.eff, c.effUnit, from, to);
    c.effUnit = effUnitSwitch(c.effUnit, from, to);
    if (c.vehicle !== 'ev') { c.price = from === 'metric' ? c.price * L_PER_GAL : c.price / L_PER_GAL; }
    return c;
  }
  function convertCompareUnit(c, from, to) {
    if (from === to) { return c; }
    c.dist = from === 'metric' ? c.dist / KM_PER_MI : c.dist * KM_PER_MI;
    if (from === 'metric') {
      c.gasEff *= KML_PER_MPG; c.hybEff *= KML_PER_MPG; c.evEff /= KM_PER_MI;
      c.gasPrice *= L_PER_GAL; c.hybPrice *= L_PER_GAL;
    } else {
      c.gasEff /= KML_PER_MPG; c.hybEff /= KML_PER_MPG; c.evEff *= KM_PER_MI;
      c.gasPrice /= L_PER_GAL; c.hybPrice /= L_PER_GAL;
    }
    return c;
  }
  function convertTripUnit(c, from, to) {
    if (from === to) { return c; }
    c.dist = from === 'metric' ? c.dist / KM_PER_MI : c.dist * KM_PER_MI;
    c.range = from === 'metric' ? c.range / KM_PER_MI : c.range * KM_PER_MI;
    c.eff = effSwitchValue(c.eff, c.effUnit, from, to);
    c.effUnit = effUnitSwitch(c.effUnit, from, to);
    if (c.vehicle !== 'ev') { c.price = from === 'metric' ? c.price * L_PER_GAL : c.price / L_PER_GAL; }
    return c;
  }
  function moneyFactor(fromCur, toCur, fx) {
    if (fromCur === toCur) { return 1; }
    var rate = fx > 0 ? fx : 1450;
    return (fromCur === 'krw' && toCur === 'usd') ? 1 / rate : rate;
  }
  function convertCommuteMoney(c, f) {
    if (f === 1) { return c; }
    c.price *= f; c.home *= f; c.pub *= f; c.extra *= f;
    return c;
  }
  function convertCompareMoney(c, f) {
    if (f === 1) { return c; }
    c.gasPrice *= f; c.hybPrice *= f; c.evHome *= f; c.evPub *= f;
    if (c.gasVeh !== null && c.gasVeh !== undefined) { c.gasVeh *= f; }
    if (c.hybVeh !== null && c.hybVeh !== undefined) { c.hybVeh *= f; }
    if (c.evVeh !== null && c.evVeh !== undefined) { c.evVeh *= f; }
    return c;
  }
  function convertTripMoney(c, f) {
    if (f === 1) { return c; }
    c.price *= f; c.extras *= f;
    return c;
  }

  function handleUnitChange(newUnit) {
    if (newUnit !== 'metric' && newUnit !== 'imperial') { newUnit = 'metric'; }
    if (newUnit === state.unit) { return; }
    var from = state.unit;
    var cm = convertCommuteUnit(readCommute(), from, newUnit);
    var cp = convertCompareUnit(readCompare(), from, newUnit);
    var tr = convertTripUnit(readTrip(), from, newUnit);

    state.unit = newUnit;
    syncSettingInputs();
    writeCommute(cm); writeCompare(cp); writeTrip(tr);
    updateUnitLabels();
    saveSettings();
    recalcCommute(false); recalcCompare(false); recalcTrip(false);
    refreshReport();
    track('unit_switch', { unit: newUnit });
  }

  function handleCurrencyChange(newCur) {
    if (newCur !== 'krw' && newCur !== 'usd') { newCur = 'krw'; }
    if (newCur === state.cur) { return; }
    var fx = state.fx > 0 ? state.fx : 1450;
    var f = moneyFactor(state.cur, newCur, fx);
    var cm = convertCommuteMoney(readCommute(), f);
    var cp = convertCompareMoney(readCompare(), f);
    var tr = convertTripMoney(readTrip(), f);

    state.cur = newCur;
    syncSettingInputs();
    writeCommute(cm); writeCompare(cp); writeTrip(tr);
    updateUnitLabels();
    saveSettings();
    recalcCommute(false); recalcCompare(false); recalcTrip(false);
    refreshReport();
    track('currency_switch', { currency: newCur, fx: fx });
  }

  function resetDefaults() {
    writeCommute(defaultCommuteFor('gasoline'));
    writeCompare(defaultCompare());
    writeTrip(defaultTripFor('gasoline'));
    updateUnitLabels();
    recalcCommute(false); recalcCompare(false); recalcTrip(false);
    refreshReport();
    showToast(t('resetToast'));
    track('reset_defaults', { unit: state.unit, currency: state.cur });
  }

  function useCommuteDistance() {
    var c = readCommute();
    var cr = computeCommute(c);
    if (!(cr.annualKm > 0)) {
      showToast(t('cpFromCommuteWarn'));
      return;
    }
    var cp = readCompare();
    cp.dist = state.unit === 'imperial' ? cr.annualKm / KM_PER_MI : cr.annualKm;
    writeCompare(cp);
    recalcCompare(true);
    showToast(t('cpFromCommuteToast'));
    track('example_click', { area: 'compare', preset: 'commute_distance' });
  }

  /* =====================================================================
   * 11. Language, theme, tabs
   * ===================================================================== */

  function updateThemeLabel() {
    var label = $('theme-label');
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (label) { label.textContent = isDark ? t('themeLight') : t('themeDark'); }
    var btn = $('theme-toggle');
    if (btn) {
      btn.setAttribute('aria-label', isDark
        ? (state.lang === 'ko' ? '라이트 테마로 전환' : 'Switch to light theme')
        : (state.lang === 'ko' ? '다크 테마로 전환' : 'Switch to dark theme'));
    }
  }

  function applyLang(lang) {
    state.lang = (lang === 'ko') ? 'ko' : 'en';
    document.documentElement.lang = state.lang;
    var els = qsa('[data-i18n]');
    for (var i = 0; i < els.length; i++) {
      var key = els[i].getAttribute('data-i18n');
      var val = (I18N[state.lang] && I18N[state.lang][key] !== undefined) ? I18N[state.lang][key] : I18N.en[key];
      if (val !== undefined) { els[i].textContent = val; }
    }
    var phEls = qsa('[data-i18n-ph]');
    for (var p = 0; p < phEls.length; p++) {
      var pk = phEls[p].getAttribute('data-i18n-ph');
      var pv = (I18N[state.lang] && I18N[state.lang][pk] !== undefined) ? I18N[state.lang][pk] : I18N.en[pk];
      if (pv !== undefined) { phEls[p].setAttribute('placeholder', pv); }
    }
    document.title = META_TEXT[state.lang].title;
    var md = qs('meta[name="description"]');
    if (md) { md.setAttribute('content', META_TEXT[state.lang].desc); }
    var ogt = qs('meta[property="og:title"]');
    if (ogt) { ogt.setAttribute('content', META_TEXT[state.lang].title); }
    var ogd = qs('meta[property="og:description"]');
    if (ogd) { ogd.setAttribute('content', META_TEXT[state.lang].desc); }
    var langLabel = $('lang-label');
    if (langLabel) { langLabel.textContent = state.lang === 'ko' ? 'EN' : '한국어'; }
    var langBtn = $('lang-toggle');
    if (langBtn) {
      langBtn.setAttribute('aria-label', state.lang === 'ko' ? 'Switch to English' : '한국어로 전환');
      langBtn.setAttribute('title', state.lang === 'ko' ? 'English' : '한국어');
    }
    updateThemeLabel();
    updateUnitLabels();
    recalcCommute(false);
    recalcCompare(false);
    recalcTrip(false);
    refreshReport();
  }

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    if (state.theme === 'dark') { document.documentElement.setAttribute('data-theme', 'dark'); }
    else { document.documentElement.removeAttribute('data-theme'); }
    updateThemeLabel();
  }

  function tabFromLocation() {
    var h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (TAB_IDS.indexOf(h) !== -1) { return h; }
    try {
      var p = new URLSearchParams(location.search).get('tab');
      if (p && TAB_IDS.indexOf(p.toLowerCase()) !== -1) { return p.toLowerCase(); }
    } catch (e) { /* ignore */ }
    return null;
  }

  function activateTab(tab, opts) {
    if (TAB_IDS.indexOf(tab) === -1) { tab = 'commute'; }
    state.tab = tab;
    var btns = qsa('.tab-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-tab') === tab;
      btns[i].classList.toggle('active', on);
      btns[i].setAttribute('aria-selected', on ? 'true' : 'false');
      btns[i].tabIndex = on ? 0 : -1;
      if (on) { btns[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
    var panels = qsa('.tab-panel');
    for (var j = 0; j < panels.length; j++) {
      var isOn = panels[j].getAttribute('data-panel') === tab;
      panels[j].hidden = !isOn;
      panels[j].classList.toggle('active', isOn);
    }
    var o = opts || {};
    if (!o.silent) {
      try { history.replaceState(null, '', '#' + tab); } catch (e) { location.hash = tab; }
    }
    if (!o.noTrack && state.initialized) { track('tab_switch', { tab: tab }); }
  }

  /* =====================================================================
   * 12. URL parameters (deep links / reproducible views)
   * ===================================================================== */


  function applyUrlInputs(sp) {
    if (!sp) { return; }
    function q(k) { return sp.get(k); }
    function np(k) { var v = parseFloat(sp.get(k)); return isFinite(v) ? v : null; }

    /* commute */
    var cm = readCommute();
    var vt = q('vt');
    if (vt && VEH_IDS.indexOf(vt) !== -1) {
      cm.vehicle = vt;
      var isEv = vt === 'ev';
      cm.eff = REF_EFF[state.unit][vt];
      cm.effUnit = defaultEffUnit(isEv);
      if (isEv) { cm.home = REF[state.cur].evHome; cm.pub = REF[state.cur].evPublic; }
      else { cm.price = refPriceDisplay(vt); }
    }
    if (q('rt') === '1') { cm.mode = 'roundtrip'; } else if (q('rt') === '0') { cm.mode = 'oneway'; }
    if (np('d') !== null) { cm.dist = Math.max(0, np('d')); }
    if (np('wd') !== null) { cm.days = clamp(Math.round(np('wd')), 1, 7); }
    if (q('effu') && EFF_UNITS[q('effu')] && isEvEffUnit(q('effu')) === (cm.vehicle === 'ev')) { cm.effUnit = q('effu'); }
    if (np('eff') !== null) { cm.eff = np('eff'); }
    if (np('price') !== null) { cm.price = np('price'); }
    if (np('home') !== null) { cm.home = np('home'); }
    if (np('pub') !== null) { cm.pub = np('pub'); }
    if (np('share') !== null) { cm.share = clamp(Math.round(np('share')), 0, 100); }
    if (np('extra') !== null) { cm.extra = np('extra'); }
    writeCommute(cm);

    /* compare */
    var cp = readCompare();
    if (np('cd') !== null) { cp.dist = Math.max(0, np('cd')); }
    if (np('cgaseff') !== null) { cp.gasEff = np('cgaseff'); }
    if (np('chybeff') !== null) { cp.hybEff = np('chybeff'); }
    if (np('ceveff') !== null) { cp.evEff = np('ceveff'); }
    if (np('cgasprice') !== null) { cp.gasPrice = np('cgasprice'); }
    if (np('cevhome') !== null) { cp.evHome = np('cevhome'); }
    if (np('cevpub') !== null) { cp.evPub = np('cevpub'); }
    if (np('cshare') !== null) { cp.evShare = clamp(Math.round(np('cshare')), 0, 100); }
    if (np('cgveh') !== null) { cp.gasVeh = Math.max(0, np('cgveh')); }
    if (np('chveh') !== null) { cp.hybVeh = Math.max(0, np('chveh')); }
    if (np('ceveh') !== null) { cp.evVeh = Math.max(0, np('ceveh')); }
    writeCompare(cp);

    /* trip */
    var tr = readTrip();
    var tvt = q('tvt');
    if (tvt && VEH_IDS.indexOf(tvt) !== -1) {
      tr.vehicle = tvt;
      var isEv2 = tvt === 'ev';
      tr.eff = REF_EFF[state.unit][tvt];
      tr.effUnit = defaultEffUnit(isEv2);
      tr.price = isEv2 ? REF[state.cur].evPublic : refPriceDisplay(tvt);
      tr.range = REF_RANGE[state.unit][tvt];
    }
    if (q('trt') === '1') { tr.roundtrip = true; } else if (q('trt') === '0') { tr.roundtrip = false; }
    if (np('td') !== null) { tr.dist = Math.max(0, np('td')); }
    if (q('teffu') && EFF_UNITS[q('teffu')] && isEvEffUnit(q('teffu')) === (tr.vehicle === 'ev')) { tr.effUnit = q('teffu'); }
    if (np('teff') !== null) { tr.eff = np('teff'); }
    if (np('tprice') !== null) { tr.price = np('tprice'); }
    if (np('trange') !== null) { tr.range = Math.max(1, np('trange')); }
    if (np('textras') !== null) { tr.extras = Math.max(0, np('textras')); }
    if (np('tpass') !== null) { tr.passengers = clamp(Math.round(np('tpass')), 1, 20); }
    writeTrip(tr);
  }

  /* =====================================================================
   * 13. Events & init
   * ===================================================================== */

  function bindNumberInputs(ids, recalc, debKey) {
    ids.forEach(function (id) {
      var el = $(id);
      if (!el) { return; }
      el.addEventListener('input', function () {
        recalc(false);
        debounce(debKey, function () { recalc(true); }, 700);
      });
    });
  }

  function bindEvents() {
    /* tabs */
    qsa('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { activateTab(btn.getAttribute('data-tab')); });
      btn.addEventListener('keydown', function (e) {
        var idx = TAB_IDS.indexOf(state.tab);
        var next = null;
        if (e.key === 'ArrowRight') { next = TAB_IDS[(idx + 1) % TAB_IDS.length]; }
        else if (e.key === 'ArrowLeft') { next = TAB_IDS[(idx - 1 + TAB_IDS.length) % TAB_IDS.length]; }
        else if (e.key === 'Home') { next = TAB_IDS[0]; }
        else if (e.key === 'End') { next = TAB_IDS[TAB_IDS.length - 1]; }
        if (next) { e.preventDefault(); activateTab(next); var nb = $('tab-btn-' + next); if (nb) { nb.focus(); } }
      });
    });
    window.addEventListener('hashchange', function () {
      var tb = tabFromLocation();
      if (tb && tb !== state.tab) { activateTab(tb, { silent: true }); }
    });

    /* language / theme */
    $('lang-toggle').addEventListener('click', function () {
      var next = state.lang === 'ko' ? 'en' : 'ko';
      applyLang(next);
      try { localStorage.setItem(STORE_LANG, next); } catch (e) { /* ignore */ }
      track('lang_switch', { lang: next });
    });
    $('theme-toggle').addEventListener('click', function () {
      var next = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem(STORE_THEME, next); } catch (e) { /* ignore */ }
      track('theme_switch', { theme: next });
    });

    /* settings */
    qsa('input[name="unit"]').forEach(function (r) {
      r.addEventListener('change', function () { handleUnitChange(r.value); });
    });
    qsa('input[name="cur"]').forEach(function (r) {
      r.addEventListener('change', function () { handleCurrencyChange(r.value); });
    });
    $('fx-rate').addEventListener('change', function () {
      var v = parseFloat($('fx-rate').value);
      state.fx = isFinite(v) && v > 0 ? v : 1450;
      $('fx-rate').value = String(state.fx);
      saveSettings();
    });
    $('reset-defaults').addEventListener('click', resetDefaults);

    /* commute */
    bindNumberInputs(['cm-dist', 'cm-days', 'cm-eff', 'cm-price', 'cm-home', 'cm-pub', 'cm-extra'], recalcCommute, 'cmTrack');
    $('cm-share').addEventListener('input', function () {
      recalcCommute(false);
      debounce('cmTrack', function () { recalcCommute(true); }, 700);
    });
    $('cm-eff-unit').addEventListener('change', function () { recalcCommute(true); });
    qsa('input[name="cm-mode"]').forEach(function (r) {
      r.addEventListener('change', function () { recalcCommute(true); });
    });
    qsa('input[name="cm-vehicle"]').forEach(function (r) {
      r.addEventListener('change', function () {
        applyCommuteVehicle(radioVal('cm-vehicle', 'gasoline'));
        recalcCommute(true);
      });
    });
    $('cm-example').addEventListener('click', function () {
      writeCommute(defaultCommuteFor('gasoline'));
      updateUnitLabels();
      recalcCommute(true);
      showToast(t('exampleLoaded'));
      track('example_click', { area: 'commute' });
    });
    $('cm-copy').addEventListener('click', function () {
      var c = readCommute();
      copyText(buildCommuteSummary(c, computeCommute(c)), t('copiedMsg'));
      track('copy_summary', { area: 'commute' });
    });
    $('cm-to-compare').addEventListener('click', function () { activateTab('compare'); });

    /* compare */
    bindNumberInputs(['cp-dist', 'cp-gas-eff', 'cp-gas-price', 'cp-hyb-eff', 'cp-hyb-price', 'cp-gas-veh', 'cp-hyb-veh', 'cp-ev-eff', 'cp-ev-home', 'cp-ev-pub', 'cp-ev-veh'], recalcCompare, 'cpTrack');
    $('cp-ev-share').addEventListener('input', function () {
      recalcCompare(false);
      debounce('cpTrack', function () { recalcCompare(true); }, 700);
    });
    $('cp-from-commute').addEventListener('click', useCommuteDistance);
    $('cp-copy').addEventListener('click', function () {
      var c = readCompare();
      copyText(buildCompareSummary(c, computeCompare(c)), t('copiedMsg'));
      track('copy_summary', { area: 'compare' });
    });

    /* trip */
    bindNumberInputs(['tr-dist', 'tr-passengers', 'tr-eff', 'tr-price', 'tr-range', 'tr-extras'], recalcTrip, 'trTrack');
    $('tr-roundtrip').addEventListener('change', function () { recalcTrip(true); });
    $('tr-eff-unit').addEventListener('change', function () { recalcTrip(true); });
    qsa('input[name="tr-vehicle"]').forEach(function (r) {
      r.addEventListener('change', function () {
        applyTripVehicle(radioVal('tr-vehicle', 'gasoline'));
        recalcTrip(true);
      });
    });
    $('tr-example').addEventListener('click', function () {
      writeTrip(defaultTripFor('gasoline', { passengers: 4, extras: REF[state.cur].tripExtras }));
      updateUnitLabels();
      recalcTrip(true);
      showToast(t('exampleLoaded'));
      track('example_click', { area: 'trip' });
    });
    $('tr-copy').addEventListener('click', function () {
      var c = readTrip();
      copyText(buildTripSummary(computeTrip(c), c), t('copiedMsg'));
      track('copy_summary', { area: 'trip' });
    });

    /* report */
    $('rp-save').addEventListener('click', saveCurrentScenario);
    $('rp-name').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); saveCurrentScenario(); }
    });
    $('rp-example').addEventListener('click', addSampleScenarios);
    $('rp-copy').addEventListener('click', function () {
      copyText($('rp-summary-text').textContent, t('copiedMsg'));
      track('copy_summary', { area: 'report' });
    });
    $('rp-print').addEventListener('click', function () {
      updatePrint();
      window.print();
      track('print_summary', { area: 'report' });
    });
    $('rp-list').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-sc-act]') : null;
      if (!b) { return; }
      var act = b.getAttribute('data-sc-act');
      var id = b.getAttribute('data-id');
      var sc = findScenario(id);
      if (!sc) { return; }
      if (act === 'delete') {
        state.scenarios = state.scenarios.filter(function (x) { return x.id !== id; });
        saveScenarios();
        renderScenarioList();
        showToast(t('rpDeleteToast'));
        track('scenario_delete', {});
      } else if (act === 'load') {
        loadScenario(sc);
      } else if (act === 'copy') {
        var txt = withSettings(sc.settings, function () { return buildCombinedSummary(sc.commute, sc.compare, sc.trip); });
        copyText(txt, t('copiedMsg'));
        track('copy_summary', { area: 'scenario' });
      }
    });

    /* outbound links: GA4 events */
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-gumroad], a[data-affiliate]') : null;
      if (!a) { return; }
      var g = a.getAttribute('data-gumroad');
      if (g) { track('gumroad_click', { product: g }); }
      var aff = a.getAttribute('data-affiliate');
      if (aff) {
        track('affiliate_click', { item: aff, network: 'aliexpress', affiliate_tracking_id: AFFILIATE_TRACKING_ID });
      }
    });

    window.addEventListener('beforeprint', updatePrint);
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () { /* ignore */ });
      });
    }
  }

  function readStore(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }

  function init() {
    /* language: ?lang= > localStorage > default en */
    var lang = null;
    try { lang = new URLSearchParams(location.search).get('lang'); } catch (e) { lang = null; }
    if (lang !== 'ko' && lang !== 'en') {
      try { lang = localStorage.getItem(STORE_LANG); } catch (e2) { lang = null; }
    }
    if (lang !== 'ko' && lang !== 'en') { lang = DEFAULT_LANG; }
    state.lang = lang;

    /* theme */
    var theme = null;
    try { theme = localStorage.getItem(STORE_THEME); } catch (e3) { theme = null; }
    applyTheme(theme === 'dark' ? 'dark' : 'light');

    /* settings: stored > language-based defaults */
    var st = readStore(STORE_SETTINGS);
    var baseUnit, baseCur, baseFx;
    if (st && (st.unit === 'metric' || st.unit === 'imperial') && (st.cur === 'krw' || st.cur === 'usd')) {
      baseUnit = st.unit;
      baseCur = st.cur;
      baseFx = isFinite(st.fx) && st.fx > 0 ? st.fx : 1450;
    } else {
      baseUnit = lang === 'ko' ? 'metric' : 'imperial';
      baseCur = lang === 'ko' ? 'krw' : 'usd';
      baseFx = 1450;
    }
    var sp = null;
    try { sp = new URLSearchParams(location.search); } catch (e4) { sp = null; }
    /* URL settings (?unit=, ?cur=, ?fx=) are applied by converting the stored inputs, the same way as the toggles */
    var urlUnit = sp ? sp.get('unit') : null;
    var urlCur = sp ? sp.get('cur') : null;
    var urlFx = sp ? parseFloat(sp.get('fx')) : NaN;
    var finalUnit = (urlUnit === 'metric' || urlUnit === 'imperial') ? urlUnit : baseUnit;
    var finalCur = (urlCur === 'krw' || urlCur === 'usd') ? urlCur : baseCur;
    var finalFx = (isFinite(urlFx) && urlFx > 0) ? urlFx : baseFx;

    state.unit = baseUnit; state.cur = baseCur; state.fx = baseFx;
    /* inputs: stored > reference defaults (read in the stored settings) */
    var scm = readStore(STORE_COMMUTE);
    var scp = readStore(STORE_COMPARE);
    var str = readStore(STORE_TRIP);
    var cmObj = scm ? normalizeCommute(scm) : defaultCommuteFor('gasoline');
    var cpObj = scp ? normalizeCompare(scp) : defaultCompare();
    var trObj = str ? normalizeTrip(str) : defaultTripFor('gasoline');
    if (finalUnit !== baseUnit) {
      cmObj = convertCommuteUnit(cmObj, baseUnit, finalUnit);
      cpObj = convertCompareUnit(cpObj, baseUnit, finalUnit);
      trObj = convertTripUnit(trObj, baseUnit, finalUnit);
    }
    var mf = moneyFactor(baseCur, finalCur, finalFx);
    cmObj = convertCommuteMoney(cmObj, mf);
    cpObj = convertCompareMoney(cpObj, mf);
    trObj = convertTripMoney(trObj, mf);

    state.unit = finalUnit; state.cur = finalCur; state.fx = finalFx;
    syncSettingInputs();
    writeCommute(cmObj);
    writeCompare(cpObj);
    writeTrip(trObj);

    /* URL overrides for inputs */
    applyUrlInputs(sp);

    /* scenarios */
    restoreScenarios();

    bindEvents();
    state.initialized = true;
    saveSettings();
    applyLang(state.lang);

    var y = $('year'); if (y) { y.textContent = String(new Date().getFullYear()); }

    var initialTab = tabFromLocation() || 'commute';
    activateTab(initialTab, { silent: true, noTrack: true });

    registerServiceWorker();
  }

  /* Debug / verification hook (pure calculation helpers) */
  window.FEC = {
    computeCommute: computeCommute,
    computeCompare: computeCompare,
    computeTrip: computeTrip,
    readCommute: readCommute,
    readCompare: readCompare,
    readTrip: readTrip,
    state: state,
    constants: { KM_PER_MI: KM_PER_MI, L_PER_GAL: L_PER_GAL, KML_PER_MPG: KML_PER_MPG, CO2_PER_L: CO2_PER_L, CO2_PER_KWH: CO2_PER_KWH }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
