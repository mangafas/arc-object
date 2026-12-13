"""Cross-check frozen answers directly from the original rows without invoking the engine."""
from collections import defaultdict
from decimal import Decimal as D, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path

spec = json.loads((Path(__file__).resolve().parents[3] / "universes/evaluations/energyTransfer.json").read_bytes(), parse_float=D)
raw = (Path.home() / "code/arc-projects/energy-portfolio/data/positions-v1.json").read_bytes()
assert sha256(raw).hexdigest() == spec["snapshot"]["data/positions-v1.json"]
data = json.loads(raw, parse_float=D)
rows = data["positions"]
refs = spec["references"]


def cents(value):
    return D(value).quantize(D(".01"), rounding=ROUND_HALF_UP)


def rate(p):
    return data["eurusd"] if p["currency"] == "EUR" else 1


def pnl(p, energy, fx, vol):
    change = p["mark"] * D(fx if p["asset"] == "FX" else energy) / 100
    local = p["quantity"] * change * (p["delta"] + change * p["gamma"] / 2) + D(vol)*p["vega"]
    translation = D(fx) / 100 if p["currency"] == "EUR" else 0
    return rate(p) * (local + translation * (p["mtm"] + local))


def exposures(p):
    delta = p["quantity"] * p["mark"] * p["delta"] * rate(p)
    if p["asset"] == "FX":
        return 0, delta
    return delta, p["mtm"] * rate(p) if p["currency"] == "EUR" else 0


gas = [p for p in rows if p["trader"] in data["desk_traders"]["Natural Gas Desk"]]
losses = {p["id"]: pnl(p, 6, -4, "1.5") for p in gas}
assert refs["gas"] == dict(pnl=cents(sum(losses.values())), position=min(losses, key=losses.get),
                           loss=cents(min(losses.values())), fxDelta=cents(sum(exposures(p)[1] for p in gas)))
energy, fx = defaultdict(int), defaultdict(int)
for p in rows:
    e, f = exposures(p)
    energy[p["trader"]] += abs(e)
    fx[p["trader"]] += abs(f)
t = max(fx, key=fx.get)
assert refs["limits"] == dict(trader=t, difference=cents(fx[t]), energyGross=cents(energy[t]),
                              excess=cents(fx[t]+energy[t]-data["limits_usd"][t]))
changes = defaultdict(int)
for p in rows:
    changes[p["market"]] += 6 * p["vega"] * rate(p) * (D("1.02") if p["currency"] == "EUR" else 1)
assert refs["volatility"] == dict(first=cents(sum(pnl(p,-5,2,-2) for p in rows)),
                                 second=cents(sum(pnl(p,-5,2,4) for p in rows)),
                                 market=max(changes,key=changes.get), change=cents(max(changes.values())))
print("Verified all twelve reference fields.")

second = json.loads((Path(__file__).resolve().parents[3] / "universes/evaluations/energyTransfer2.json").read_bytes(), parse_float=D)
assert second["snapshot"] == spec["snapshot"]
refs = second["references"]
power = [p for p in rows if p["trader"] in data["desk_traders"]["Power/Electricity"]]
daily = {p["id"]: p["daily_pnl"] * rate(p) for p in power}
assert refs["daily"] == dict(total=cents(sum(daily.values())), position=min(daily,key=daily.get),
                             loss=cents(min(daily.values())),
                             excludingFx=cents(sum(daily[p["id"]] for p in power if p["asset"] != "FX")))
buckets, first, last = defaultdict(int), defaultdict(int), defaultdict(int)
for p in rows:
    buckets[p["maturity"]] += pnl(p,8,-3,-1)
    first[p["trader"]] += pnl(p,-4,-5,2)
    last[p["trader"]] += pnl(p,-4,5,2)
bucket = min(buckets,key=buckets.get)
members = [p for p in rows if p["maturity"] == bucket]
assert refs["maturity"] == dict(maturity=bucket, pnl=cents(buckets[bucket]),
                                energyDelta=cents(sum(exposures(p)[0] for p in members)),
                                vega=cents(sum(p["vega"]*rate(p) for p in members)))
who = min(first,key=lambda t:last[t]-first[t])
assert refs["translation"] == dict(trader=who,first=cents(first[who]),second=cents(last[who]),
                                   change=cents(last[who]-first[who]))
print("Verified the twelve follow-up fields.")
