#!/usr/bin/env python3
"""Independent Python cross-check of the Fuel, EV & Commute Cost Lab math.

The formulas below are written separately from app.js (plain Python, no JS) and
checked against hand-computed expectations. Run:  python3 verify_calculations.py
Writes evidence/verification-results.json.
"""
import json
import math
import os

KM_PER_MI = 1.609344
L_PER_GAL = 3.785411784
KML_PER_MPG = 2.35214583
WEEKS_PER_YEAR = 52
CO2_PER_L = {"gasoline": 2.31, "diesel": 2.68, "lpg": 1.51, "hybrid": 2.31}
CO2_PER_KWH = 0.45

EFF = {
    "kml": ("fuel", lambda v: v, lambda x: x),
    "l100": ("fuel", lambda v: 100.0 / v if v > 0 else 0.0, lambda x: 100.0 / x if x > 0 else 0.0),
    "mpg": ("fuel", lambda v: v / KML_PER_MPG, lambda x: x * KML_PER_MPG),
    "kmkwh": ("ev", lambda v: v, lambda x: x),
    "mikwh": ("ev", lambda v: v * KM_PER_MI, lambda x: x / KM_PER_MI),
    "kwh100": ("ev", lambda v: 100.0 / v if v > 0 else 0.0, lambda x: 100.0 / x if x > 0 else 0.0),
}


def eff_to_km_per_unit(value, unit):
    if value <= 0:
        return 0.0
    return EFF[unit][1](value)


def eff_from_km_per_unit(km_per, unit):
    return EFF[unit][2](km_per)


def payback(price_x, price_gas, annual_save):
    if price_x is None or price_gas is None:
        return {"status": "noprice", "years": None}
    prem = price_x - price_gas
    if annual_save > 0:
        if prem <= 0:
            return {"status": "already", "years": 0}
        return {"status": "ok", "years": prem / annual_save}
    if annual_save < 0:
        if prem < 0:
            return {"status": "overtaken", "years": (-prem) / (-annual_save)}
        return {"status": "never", "years": None}
    return {"status": "already", "years": 0} if prem <= 0 else {"status": "never", "years": None}


def compute_commute(c, unit):
    fam = KM_PER_MI if unit == "imperial" else 1.0
    dist_km = c["dist"] * fam
    daily_km = dist_km * 2 if c["mode"] == "oneway" else dist_km
    annual_days = c["days"] * WEEKS_PER_YEAR
    is_ev = c["vehicle"] == "ev"
    ev_rate = (c["home"] * c["share"] + c["pub"] * (100 - c["share"])) / 100.0
    km_per_unit = eff_to_km_per_unit(c["eff"], c["effUnit"])
    price_per_l = c["price"] / L_PER_GAL if unit == "imperial" else c["price"]
    unit_price = ev_rate if is_ev else price_per_l
    energy_daily = daily_km / km_per_unit if km_per_unit > 0 else 0.0
    fuel_daily = energy_daily * unit_price
    daily = fuel_daily + c["extra"]
    yearly = daily * annual_days
    energy_yearly = energy_daily * annual_days
    co2 = energy_yearly * (CO2_PER_KWH if is_ev else CO2_PER_L[c["vehicle"]])
    return {
        "dailyKm": daily_km, "annualDays": annual_days, "annualKm": daily_km * annual_days,
        "evRate": ev_rate, "kmPerUnit": km_per_unit, "unitPrice": unit_price,
        "energyDaily": energy_daily, "energyMonthly": energy_yearly / 12.0, "energyYearly": energy_yearly,
        "fuelDaily": fuel_daily, "fuelMonthly": fuel_daily * annual_days / 12.0, "fuelYearly": fuel_daily * annual_days,
        "extraMonthly": c["extra"] * annual_days / 12.0,
        "daily": daily, "weekly": daily * c["days"], "monthly": yearly / 12.0, "yearly": yearly, "fiveYear": yearly * 5,
        "perKm": daily / daily_km if daily_km > 0 else 0.0,
        "perDisplayDist": (daily / daily_km) * (KM_PER_MI if unit == "imperial" else 1.0) if daily_km > 0 else 0.0,
        "co2Annual": co2,
    }


def compute_compare(c, unit):
    fam = KM_PER_MI if unit == "imperial" else 1.0
    dist_km = c["dist"] * fam
    gas_kml = c["gasEff"] / KML_PER_MPG if unit == "imperial" else c["gasEff"]
    hyb_kml = c["hybEff"] / KML_PER_MPG if unit == "imperial" else c["hybEff"]
    ev_kmkwh = c["evEff"] * KM_PER_MI if unit == "imperial" else c["evEff"]
    gas_ppl = c["gasPrice"] / L_PER_GAL if unit == "imperial" else c["gasPrice"]
    hyb_ppl = c["hybPrice"] / L_PER_GAL if unit == "imperial" else c["hybPrice"]
    ev_rate = (c["evHome"] * c["evShare"] + c["evPub"] * (100 - c["evShare"])) / 100.0

    def fuel_car(kml, ppl, co2f):
        litres = dist_km / kml if kml > 0 else 0.0
        annual = litres * ppl
        return {"energyLitres": litres, "annual": annual, "fiveYear": annual * 5,
                "perKm": annual / dist_km if dist_km > 0 else 0.0,
                "perDisplayDist": annual / dist_km * fam if dist_km > 0 else 0.0,
                "co2": litres * co2f}

    ev_kwh = dist_km / ev_kmkwh if ev_kmkwh > 0 else 0.0
    ev_annual = ev_kwh * ev_rate
    gas = fuel_car(gas_kml, gas_ppl, CO2_PER_L["gasoline"])
    hyb = fuel_car(hyb_kml, hyb_ppl, CO2_PER_L["hybrid"])
    ev = {"energyKwh": ev_kwh, "annual": ev_annual, "fiveYear": ev_annual * 5,
          "perKm": ev_annual / dist_km if dist_km > 0 else 0.0,
          "perDisplayDist": ev_annual / dist_km * fam if dist_km > 0 else 0.0,
          "co2": ev_kwh * CO2_PER_KWH}
    best = "gas"
    if hyb["annual"] < gas["annual"]:
        best = "hyb"
    if ev["annual"] < (hyb["annual"] if best == "hyb" else gas["annual"]):
        best = "ev"
    total5 = {
        "gas": None if c["gasVeh"] is None else c["gasVeh"] + gas["annual"] * 5,
        "hyb": None if c["hybVeh"] is None else c["hybVeh"] + hyb["annual"] * 5,
        "ev": None if c["evVeh"] is None else c["evVeh"] + ev["annual"] * 5,
    }
    return {
        "distKm": dist_km, "gas": gas, "hyb": hyb, "ev": ev, "evRate": ev_rate, "best": best,
        "payEv": payback(c["evVeh"], c["gasVeh"], gas["annual"] - ev["annual"]),
        "payHyb": payback(c["hybVeh"], c["gasVeh"], gas["annual"] - hyb["annual"]),
        "total5": total5,
    }


def compute_trip(c, unit):
    fam = KM_PER_MI if unit == "imperial" else 1.0
    one_way_km = c["dist"] * fam
    total_km = one_way_km * 2 if c["roundtrip"] else one_way_km
    is_ev = c["vehicle"] == "ev"
    km_per_unit = eff_to_km_per_unit(c["eff"], c["effUnit"])
    unit_price = c["price"] if is_ev else (c["price"] / L_PER_GAL if unit == "imperial" else c["price"])
    energy = total_km / km_per_unit if km_per_unit > 0 else 0.0
    fuel_cost = energy * unit_price
    total = fuel_cost + c["extras"]
    range_km = c["range"] * fam
    stops = 0
    if total_km > 0 and range_km > 0:
        stops = max(0, math.ceil(total_km / range_km - 1e-9) - 1)
    co2 = energy * (CO2_PER_KWH if is_ev else CO2_PER_L[c["vehicle"]])
    return {
        "oneWayKm": one_way_km, "totalKm": total_km, "energy": energy,
        "fuelCost": fuel_cost, "extras": c["extras"], "total": total,
        "perPerson": total / c["passengers"], "fuelPerPerson": fuel_cost / c["passengers"],
        "perKm": total / total_km if total_km > 0 else 0.0,
        "perDisplayDist": total / total_km * fam if total_km > 0 else 0.0,
        "rangeKm": range_km, "stops": stops, "co2": co2,
    }


def close(a, b, tol=0.01):
    return abs(a - b) <= tol * max(1.0, abs(b))


results = []
failures = []


def check(name, got, expected, tol=1e-6):
    ok = close(got, expected, tol) if isinstance(expected, (int, float)) else (got == expected)
    results.append({"check": name, "got": got, "expected": expected, "pass": bool(ok)})
    if not ok:
        failures.append(f"{name}: got {got!r}, expected {expected!r}")
    print(("PASS " if ok else "FAIL ") + f"{name}: got {got!r} / expected {expected!r}")


def r2(x, nd=2):
    return round(x, nd)


# ---------------------------------------------------------------------------
# 1. Unit conversions
# ---------------------------------------------------------------------------
check("km→mi 1.609344", 1 * KM_PER_MI, 1.609344)
check("mi→km 100", 100 * KM_PER_MI, 160.9344)
check("L→gal 3.785411784", L_PER_GAL, 3.785411784)
check("10 km/L → mpg", 10 * KML_PER_MPG, 23.5214583, 1e-7)
check("30 mpg → km/L", 30 / KML_PER_MPG, 12.754309, 1e-5)
check("L/100km 5 → km/L", eff_to_km_per_unit(5, "l100"), 20.0)
check("km/L 12.5 → L/100km", eff_from_km_per_unit(12.5, "l100"), 8.0)
check("5.5 km/kWh → mi/kWh", eff_from_km_per_unit(5.5, "mikwh"), 3.41754, 1e-4)
check("3.4 mi/kWh → km/kWh", eff_to_km_per_unit(3.4, "mikwh"), 5.47177, 1e-4)
check("kWh/100km 18 → km/kWh", eff_to_km_per_unit(18, "kwh100"), 5.55556, 1e-4)

# ---------------------------------------------------------------------------
# 2. Commute
# ---------------------------------------------------------------------------
# 2-1 KR metric gasoline: 25 km one-way, 5 days, 12 km/L, ₩1,680/L, no tolls
c = {"mode": "oneway", "dist": 25, "days": 5, "vehicle": "gasoline", "eff": 12, "effUnit": "kml",
     "price": 1680, "home": 280, "pub": 420, "share": 80, "extra": 0}
r = compute_commute(c, "metric")
check("commute KR daily distance km", r["dailyKm"], 50.0)
check("commute KR annual days", r["annualDays"], 260.0)
check("commute KR daily litres", r["energyDaily"], 4.1666667, 1e-5)
check("commute KR per day", r["daily"], 7000.0)
check("commute KR per week", r["weekly"], 35000.0)
check("commute KR per month", r["monthly"], 151666.6667, 1e-5)
check("commute KR per year", r["yearly"], 1820000.0)
check("commute KR 5-year", r["fiveYear"], 9100000.0)
check("commute KR per km", r["perKm"], 140.0)
check("commute KR monthly fuel", r["fuelMonthly"], 151666.6667, 1e-5)
check("commute KR CO₂ kg/yr", r["co2Annual"], 2502.5, 1e-5)

# 2-2 with tolls & parking 3,000/day
c2 = dict(c, extra=3000)
r2_ = compute_commute(c2, "metric")
check("commute +tolls per day", r2_["daily"], 10000.0)
check("commute +tolls per year", r2_["yearly"], 2600000.0)
check("commute +tolls per month", r2_["monthly"], 216666.6667, 1e-5)
check("commute +tolls extra/month", r2_["extraMonthly"], 65000.0)
check("commute +tolls per km", r2_["perKm"], 200.0)

# 2-3 EV KR: 25 km one-way, 5.5 km/kWh, 80% home ₩280 / 20% public ₩420 → 392
cev = {"mode": "oneway", "dist": 25, "days": 5, "vehicle": "ev", "eff": 5.5, "effUnit": "kmkwh",
       "price": 0, "home": 280, "pub": 420, "share": 80, "extra": 0}
rev = compute_commute(cev, "metric")
check("commute EV blended rate (80% × 280 + 20% × 420)", rev["evRate"], 308.0)
check("commute EV daily kWh", rev["energyDaily"], 9.090909, 1e-5)
check("commute EV per day", rev["daily"], 2800.0, 1e-9)
check("commute EV per month", rev["monthly"], 60666.6667, 1e-6)
check("commute EV per year", rev["yearly"], 728000.0, 1e-9)
check("commute EV CO₂ kg/yr", rev["co2Annual"], 1063.6364, 1e-5)
check("commute EV per km", rev["perKm"], 56.0, 1e-9)

# 2-4 US imperial: 15 mi one-way, 5 days, 30 mpg, $3.22/gal
cus = {"mode": "oneway", "dist": 15, "days": 5, "vehicle": "gasoline", "eff": 30, "effUnit": "mpg",
       "price": 3.22, "home": 0.17, "pub": 0.48, "share": 80, "extra": 0}
rus = compute_commute(cus, "imperial")
check("commute US daily distance km (30 mi)", rus["dailyKm"], 30 * KM_PER_MI, 1e-9)
check("commute US daily litres (1 gal)", rus["energyDaily"], L_PER_GAL, 1e-5)
check("commute US per day $", rus["daily"], 3.22, 1e-6)
check("commute US per year $", rus["yearly"], 837.2, 1e-6)
check("commute US per month $", rus["monthly"], 69.7667, 1e-4)
check("commute US per mile $", rus["perDisplayDist"], 0.107333, 1e-5)
check("commute US CO₂ kg/yr (260 gal)", rus["co2Annual"], 260 * L_PER_GAL * 2.31, 1e-5)

# 2-5 diesel L/100km: 20 km one-way (40 km/day), 5 L/100km, ₩1,520/L
cd = {"mode": "oneway", "dist": 20, "days": 5, "vehicle": "diesel", "eff": 5, "effUnit": "l100",
      "price": 1520, "home": 280, "pub": 420, "share": 80, "extra": 0}
rd = compute_commute(cd, "metric")
check("commute diesel L/100km daily L", rd["energyDaily"], 2.0, 1e-9)
check("commute diesel daily", rd["daily"], 3040.0, 1e-9)
check("commute diesel yearly", rd["yearly"], 790400.0, 1e-9)
check("commute diesel CO₂ kg/yr", rd["co2Annual"], 520.0 * 2.68, 1e-9)

# 2-6 round-trip mode (entered distance is already the daily total)
crt = dict(c, mode="roundtrip", dist=50)
check("commute roundtrip-mode daily equals oneway-mode", compute_commute(crt, "metric")["daily"], compute_commute(c, "metric")["daily"])

# 2-7 unit toggle keeps the same physical result (25 km ↔ 15.534 mi, 12 km/L ↔ 28.226 mpg, 1680 ₩/L ↔ 6359.49 ₩/gal)
sw = {"mode": "oneway", "dist": 25 / KM_PER_MI, "days": 5, "vehicle": "gasoline", "eff": 12 * KML_PER_MPG,
      "effUnit": "mpg", "price": 1680 * L_PER_GAL, "home": 280, "pub": 420, "share": 80, "extra": 0}
check("unit switch keeps yearly cost", compute_commute(sw, "imperial")["yearly"], compute_commute(c, "metric")["yearly"], 1e-6)

# ---------------------------------------------------------------------------
# 3. Compare
# ---------------------------------------------------------------------------
# 3-1 KR metric default reference values
cc = {"dist": 15000, "gasEff": 12, "gasPrice": 1680, "gasVeh": 30000000,
      "hybEff": 20, "hybPrice": 1680, "hybVeh": 33500000,
      "evEff": 5.5, "evHome": 280, "evPub": 420, "evShare": 80, "evVeh": 44000000}
rc = compute_compare(cc, "metric")
check("compare KR gas annual", rc["gas"]["annual"], 2100000.0)
check("compare KR hybrid annual", rc["hyb"]["annual"], 1260000.0)
check("compare KR EV annual", rc["ev"]["annual"], 840000.0, 1e-9)
check("compare KR EV rate", rc["evRate"], 308.0)
check("compare KR best", rc["best"], "ev")
check("compare KR EV saving vs gas", rc["gas"]["annual"] - rc["ev"]["annual"], 1260000.0, 1e-9)
check("compare KR 5-yr gas", rc["gas"]["fiveYear"], 10500000.0)
check("compare KR CO₂ gas kg", rc["gas"]["co2"], 2887.5)
check("compare KR CO₂ hybrid kg", rc["hyb"]["co2"], 1732.5)
check("compare KR CO₂ EV kg", rc["ev"]["co2"], 1227.2727, 1e-4)
check("compare KR EV payback status", rc["payEv"]["status"], "ok")
check("compare KR EV payback years (14M ÷ 1.26M)", rc["payEv"]["years"], 14000000.0 / 1260000.0, 1e-9)
check("compare KR hybrid payback years", rc["payHyb"]["years"], 3500000.0 / 840000.0, 1e-6)
check("compare KR 5-yr total gas", rc["total5"]["gas"], 40500000.0)
check("compare KR 5-yr total hybrid", rc["total5"]["hyb"], 39800000.0)
check("compare KR 5-yr total EV", rc["total5"]["ev"], 48200000.0, 1e-9)
check("compare KR per km gas", rc["gas"]["perDisplayDist"], 140.0)

# 3-2 US imperial reference defaults
cu = {"dist": 12000, "gasEff": 30, "gasPrice": 3.22, "gasVeh": 28000,
      "hybEff": 47, "hybPrice": 3.22, "hybVeh": 31000,
      "evEff": 3.4, "evHome": 0.17, "evPub": 0.48, "evShare": 80, "evVeh": 38000}
ru = compute_compare(cu, "imperial")
check("compare US gas gal/yr", ru["gas"]["energyLitres"] / L_PER_GAL, 400.0, 1e-6)
check("compare US gas annual $", ru["gas"]["annual"], 1288.0, 1e-7)
check("compare US hybrid annual $", ru["hyb"]["annual"], 12000 / 47 * 3.22, 1e-6)
check("compare US EV kWh/yr", ru["ev"]["energyKwh"], 12000 / 3.4, 1e-9)
check("compare US EV rate $/kWh", ru["evRate"], 0.232, 1e-9)
check("compare US EV annual $", ru["ev"]["annual"], (12000 / 3.4) * 0.232, 1e-9)
check("compare US best", ru["best"], "ev")
check("compare US EV payback years", ru["payEv"]["years"], 10000 / (1288 - (12000 / 3.4) * 0.232), 1e-5)
check("compare US hybrid payback years", ru["payHyb"]["years"], 3000 / (1288 - (12000 / 47) * 3.22), 1e-5)
check("compare US gas per mile $", ru["gas"]["perDisplayDist"], 1288 / 12000, 1e-9)

# 3-3 break-even edge cases
check("payback FAQ example 14M ÷ 700k", payback(44000000, 30000000, 700000)["years"], 20.0)
check("payback already cheaper (EV price lower)", payback(28000, 30000, 500000)["status"], "already")
check("payback never (EV runs dearer)", payback(44000000, 30000000, -200000)["status"], "never")
check("payback overtaken (cheaper to buy, dearer to run)", payback(25000, 30000, -100000)["years"], 0.05, 1e-9)
check("payback no purchase price", payback(None, 30000, 500000)["status"], "noprice")
cnever = dict(cc, evEff=2.0)  # 7,500 kWh × 392 = ₩2,940,000 > gasoline ₩2,100,000
rn = compute_compare(cnever, "metric")
check("compare EV higher running cost → never", rn["payEv"]["status"], "never")
check("compare EV higher running cost → best becomes hybrid (gas is not cheapest)", rn["best"], "hyb")
cblank = dict(cc, gasVeh=None, hybVeh=None, evVeh=None)
rb = compute_compare(cblank, "metric")
check("compare blank purchase → total5 null", rb["total5"]["ev"], None)
check("compare blank purchase → payback noprice", rb["payEv"]["status"], "noprice")
check("compare blank purchase → best still EV", rb["best"], "ev")

# 3-4 charging blend slider extremes
c0 = dict(cc, evShare=0)
check("compare 0% home → public rate", compute_compare(c0, "metric")["evRate"], 420.0)
c100 = dict(cc, evShare=100)
check("compare 100% home → home rate", compute_compare(c100, "metric")["evRate"], 280.0)

# ---------------------------------------------------------------------------
# 4. Trip
# ---------------------------------------------------------------------------
# 4-1 KR gasoline 300 km one-way round trip, 12 km/L, ₩1,680/L, range 700, extras ₩8,000, 4 people
ct = {"dist": 300, "roundtrip": True, "vehicle": "gasoline", "eff": 12, "effUnit": "kml",
      "price": 1680, "range": 700, "extras": 8000, "passengers": 4}
rt = compute_trip(ct, "metric")
check("trip total km", rt["totalKm"], 600.0)
check("trip energy L", rt["energy"], 50.0)
check("trip fuel cost", rt["fuelCost"], 84000.0)
check("trip total", rt["total"], 92000.0)
check("trip per person", rt["perPerson"], 23000.0)
check("trip fuel per person", rt["fuelPerPerson"], 21000.0)
check("trip per km", rt["perKm"], 92000.0 / 600.0, 1e-9)
check("trip CO₂ kg", rt["co2"], 115.5)
check("trip stops (600 km / 700 km range)", rt["stops"], 0)

# 4-2 stops: 500 km one-way round trip = 1,000 km, range 400 → ceil(2.5) − 1 = 2
ct2 = dict(ct, dist=500, range=400)
check("trip stops 1000/400", compute_trip(ct2, "metric")["stops"], 2)
# exact multiple: 200 km one-way round trip = 400 km, range 400 → 0 stops
ct3 = dict(ct, dist=200, range=400)
check("trip stops exact range", compute_trip(ct3, "metric")["stops"], 0)
# one-way mode: 300 km, range 400 → 0 stops; 300 km range 100 → ceil(3)-1 = 2
ct4 = dict(ct, roundtrip=False, range=100)
check("trip stops one-way 300/100", compute_trip(ct4, "metric")["stops"], 2)

# 4-3 EV KR: 500 km one-way round trip = 1000 km, 5.5 km/kWh, public ₩420/kWh, 2 people, no extras
ctev = {"dist": 500, "roundtrip": True, "vehicle": "ev", "eff": 5.5, "effUnit": "kmkwh",
        "price": 420, "range": 400, "extras": 0, "passengers": 2}
rtev = compute_trip(ctev, "metric")
check("trip EV kWh", rtev["energy"], 181.8182, 1e-4)
check("trip EV fuel cost", rtev["fuelCost"], 76363.6364, 1e-4)
check("trip EV per person", rtev["perPerson"], 38181.8182, 1e-4)
check("trip EV stops", rtev["stops"], 2)
check("trip EV CO₂ kg", rtev["co2"], 81.8182, 1e-4)

# 4-4 US imperial: 200 mi one-way round trip (400 mi), 30 mpg, $3.22/gal, extras $8, 4 people
ctu = {"dist": 200, "roundtrip": True, "vehicle": "gasoline", "eff": 30, "effUnit": "mpg",
       "price": 3.22, "range": 430, "extras": 8, "passengers": 4}
rtu = compute_trip(ctu, "imperial")
check("trip US total km (400 mi)", rtu["totalKm"], 400 * KM_PER_MI, 1e-9)
check("trip US litres (13.333 gal)", rtu["energy"], 400.0 / 30 * L_PER_GAL, 1e-6)
check("trip US fuel cost $", rtu["fuelCost"], 400.0 / 30 * 3.22, 1e-6)
check("trip US total $", rtu["total"], 400.0 / 30 * 3.22 + 8, 1e-6)
check("trip US per person $", rtu["perPerson"], (400.0 / 30 * 3.22 + 8) / 4, 1e-6)
check("trip US per mile $", rtu["perDisplayDist"], (400.0 / 30 * 3.22 + 8) / 400, 1e-6)
check("trip US stops (400/430)", rtu["stops"], 0)

# 4-5 single passenger, one-way trip
ct1 = dict(ct, roundtrip=False, passengers=1, extras=0)
rt1 = compute_trip(ct1, "metric")
check("trip one-way 300 km energy", rt1["energy"], 25.0)
check("trip 1 person per person == total", rt1["perPerson"], rt1["total"])

# ---------------------------------------------------------------------------
# 5. Currency switching (FX 1 USD = 1,450 KRW)
# ---------------------------------------------------------------------------
fx = 1450.0
check("fx 1680 ₩/L → $/L", 1680 / fx, 1.15862, 1e-4)
check("fx $3.22/gal → ₩/gal", 3.22 * fx, 4669.0, 1e-9)

summary = {
    "generated": "2026-12-26",
    "total_checks": len(results),
    "passed": sum(1 for x in results if x["pass"]),
    "failed": len(failures),
    "failures": failures,
    "results": results,
}
os.makedirs("evidence", exist_ok=True)
with open(os.path.join("evidence", "verification-results.json"), "w", encoding="utf-8") as fh:
    json.dump(summary, fh, ensure_ascii=False, indent=2)

print()
print(f"{summary['passed']}/{summary['total_checks']} checks passed")
if failures:
    raise SystemExit(1)
