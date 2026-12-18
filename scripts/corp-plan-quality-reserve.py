"""Pick candidate withheld lists without treating historical exposure as disproven."""
from collections import Counter
from importlib.machinery import SourceFileLoader
from pathlib import Path
import json
run = SourceFileLoader("run",str(Path(__file__).with_name("corp-plan-quality-run.py"))).load_module()
catalog=json.loads(Path("data/decks/standard-deck-catalog-1.0.0.json").read_text())["decks"]
index={d["standardDeckId"]:d for d in catalog}
def cards(d):
    return Counter({c["cardId"]:c["quantity"] for c in d["cards"]})
def similarity(a,b):
    x,y=cards(a),cards(b)
    return sum((x&y).values())/sum((x|y).values())
CANDIDATES={
    "corp":["standard_corp_express_shutdown","standard_corp_cheap_bag_tricks","standard_corp_manhunt_pressure_bureau",
        "standard_corp_neon_guillotine","standard_corp_neon_escrow","standard_corp_salazar_toll_road",
        "standard_corp_siren_fortress","standard_corp_mph465dv","standard_corp_mp1ddh7c","standard_corp_trq06_a4_1"],
    "runner":["standard_runner_deep_market_engine","standard_runner_ghost_circuit","standard_runner_inside_forgery_loop",
        "standard_runner_lucidrine_shell_traders","standard_proteus_runner_hidden_sabotage_2026_05_25",
        "standard_runner_rnd_interface_dig","standard_runner_redline_riot","standard_runner_skivviss_mill_pressure",
        "standard_runner_last_call_at_rd","standard_runner_purge_window"],
}
out={}
for side, selected in (("corp",run.CORP),("runner",run.RUNNER)):
    kept=[]
    for id_ in CANDIDATES[side]:
        if id_ not in index or id_ in selected:continue
        d=index[id_]
        nearest=max(similarity(d,index[o]) for o in selected+[x["id"] for x in kept])
        if nearest<=0.78:
            kept.append({"id":id_,"name":d["name"],"maxWeightedCardJaccard":nearest})
    out[side]=kept[:8]
print(json.dumps({"candidateReserve":out,"oldExposureUnknown":True,"requiresNativePreflight":True},indent=2))
