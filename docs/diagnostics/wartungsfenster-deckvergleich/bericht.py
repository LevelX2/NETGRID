"""Render a German verification/analysis report from public result files."""
import argparse
import csv
import json
import statistics
from collections import Counter
from pathlib import Path

DECKS={"UA":"Umweg übers Archiv","RE":"Restwert-Express","NT":"Noch eine Tür","ZZ":"Zoll oder Zunder",
       "GF":"Gestohlenes Feuer","SW":"Schichtwechsel"}
N={"B":100,"C":100,"D":80,"X":40,"Y":40,"HB":30,"HC":30}

def read(folder,name):
    with (folder/name).open() as f:
        return list(csv.DictReader(f))

def num(x,digits=1):
    return f"{float(x):.{digits}f}".replace(".",",") if x not in ("",None) else "–"

def count(rows,k):
    return sum(int(float(r[k])) for r in rows if r.get(k))

def render(folder):
    m=json.loads((folder/"pruefung.json").read_text())
    games=read(folder,"partien.csv")
    deck=read(folder,"deckwerte.csv")
    profiles=read(folder,"profile.csv")
    pairs=read(folder,"paarvergleich.csv")
    assert len(games)==420 and len({(r["group"],r["pair"],r["seed"]) for r in games})==420
    counts=Counter(r["status"] for r in games)
    ok=counts["valid"]
    pending=counts["pending"]
    rs=[r for r in games if r["status"]!="pending"]
    L=[]
    def add(s=""): L.append(s)
    add("# Wartungsfenster: Deckvergleich")
    add()
    add(f"**{'Fortsetzbarer Zwischenstand' if pending else 'Auswertung der ausgeführten Versuchsserie'}:** {420-pending}/420 Schlüssel bearbeitet, {ok} mit regulärem Ende und erfolgreichem Replay, {pending} offen. Technischer Kontrollfall separat.")
    add()
    add(f"Produktbasis `{m['product']}`; gebundener Messwerkzeug-Commit `{m['scriptCommit']}`. Die historische Referenz A nutzt einen früheren Produktstand. Der Vergleich A → B umfasst deshalb sämtliche Basisänderungen und isoliert keine einzelne KI- oder Kartenänderung.")
    add()
    add("| Gruppe | Soll | Gültig | Offen | Andere Status |")
    add("|---|---:|---:|---:|---|")
    for g,n in N.items():
        breakdown=Counter(r["status"] for r in games if r["group"]==g)
        assert sum(breakdown.values())==n
        add(f"| {g} | {n} | {breakdown['valid']} | {breakdown['pending']} | "+(", ".join(f"{k}: {v}" for k,v in sorted(breakdown.items()) if k not in {"valid","pending"}) or "–")+" |")
    add()
    prop=m.get("observer")
    if prop:
        add(f"Der Beobachter veränderte im Abgleich für `{prop['key']}` weder Ausgang noch Endhash ({prop['actions']} Aktionen, `{prop['finalHash']}`).")
    else:
        add("Der vollständige Vergleich mit und ohne Beobachter steht noch aus.")
    hist=m.get("historicalControl")
    if hist:
        add(f"Historischer Abbruchseed `fluss-1812-5-9` auf neuer Basis, außerhalb der Wertung: {hist['status']}; {hist.get('actions','–')} Aktionen; Replay: {hist.get('replayOk','–')}.")
    else:
        add("Der historische Abbruchseed ist noch nicht separat abgeschlossen.")
    sec=[float(r["sec"]) for r in rs if r["sec"]]
    rss=[float(r["rssMiB"]) for r in rs if r["rssMiB"]]
    if sec:
        add(f"Partielaufzeit: Median {num(statistics.median(sec))} s, Summe {num(sum(sec)/3600,2)} Worker-Stunden; das ist keine Wandzeit.")
    if rss:
        add(f"Maximal beobachteter Speicher eines Partieworkers: {num(max(rss),0)} MiB.")
    add()
    add("## Fünf Kennzahlen")
    add()
    add("Erst Quotienten pro Partie, dann Mittel über Partien. Leere Wirtschaftswerte haben keinen gültigen Nenner oder eine offene Quellenzuordnung. Beim Tempo liegt „nie“ hinter den erreichten Zügen. Fluss und Streuung stehen in Prozent bzw. Prozentpunkten. Gruppenprofile ohne Paarfilter sind deskriptiv; verglichene Nenner stehen in der Paartabelle.")
    add()
    add("| Gruppe | Deck | n | Credits/Klick (n) | Karten/Zug | Tempo | Fluss (n) | Streuung | Siege |")
    add("|---|---|---:|---:|---:|---:|---:|---:|---:|")
    for r in profiles:
        if r["opponent"]!="gesamt": continue
        add(f"| {r['group']} | {r['deck']} · {DECKS[r['deck']]} | {r['n']} | {num(r['economy'],2)} ({r['nEconomy']}) | {num(r['throughput'],2)} | {num(r['tempo'])} | {num(r['flow'])} ({r['nFlow']}) | {num(r['dispersion'])} | {r['wins']} |")
    add()
    add("## Tempo und wirtschaftliche Sensitivität")
    add()
    add("Die Tempoanteile beziehen nie erreichte Meilensteine in den Nenner ein. Eine frühe Flatline kann deshalb einen Sieg ohne Meilenstein ergeben. Die Sensitivität berücksichtigt zusätzlich Aufbau und Geldeffekte der als Geldagenden erkannten Karten.")
    add()
    add("| Gruppe | Deck | n | Bis Zug 2 | Bis Zug 5 | 75-%-Schwelle | Nie erreicht | Siege ohne Meilenstein | Credits/Klick mit Geldagenden |")
    add("|---|---|---:|---:|---:|---:|---:|---:|---:|")
    for r in profiles:
        if r["opponent"]!="gesamt": continue
        add(f"| {r['group']} | {r['deck']} | {r['n']} | {num(100*float(r['by2'])/int(r['n'])) if int(r['n']) and r['by2'] else '–'} % | {num(100*float(r['by5'])/int(r['n'])) if int(r['n']) and r['by5'] else '–'} % | {num(r['p75']) if r['p75'] else 'nicht erreicht'} | {r['never']} | {r['winWithoutTempo']} | {num(r['economySensitivity'],2)} |")
    add()
    add("## Gepaarte Vergleiche und Gegenbeispiele")
    add()
    add("A → B misst den Softwarewechsel; B → C bei festen Gegnern den Listenwechsel. In internen Paarungen isolieren B → X und Y → C die Runner-Liste, B → Y und X → C die Korp-Liste. Die Kontrollgruppen HB/HC verwenden frische Seeds. Die Gewinnerwechsel zählen nur vollständige Paare; kleinere Reihen sind explorativ.")
    add()
    add("| Vergleich | Deck | Gegner | n | Siege +/− | Δ Credits/Klick | Δ Karten/Zug | Δ Tempo | Δ Fluss | Δ Streuung |")
    add("|---|---|---|---:|---:|---:|---:|---:|---:|---:|")
    focus=[r for r in pairs if r.get("paired") and (r["opponent"]=="gesamt" or (r["a"]=="B" and r["b"]=="C" and r["opponent"] in ("BD","AW","PD")))]
    for r in focus:
        add(f"| {r['a']} → {r['b']} | {r['deck']} | {r['opponent']} | {r['paired']} | {r['gained']}/{r['lost']} | {num(r['economy'],2)} | {num(r['throughput'],2)} | {num(r['tempo'])} | {num(r['flow'])} | {num(r['dispersion'])} |")
    if not focus:
        add("| – | – | – | 0 | – | – | – | – | – | – |")
    add()
    add("Prozent- und Siegdifferenzen aus kleinen Gegnerzellen sind kein Nachweis allgemeiner Stärke. Die exakten gepaarten p-Werte sind explorativ und nicht für Mehrfachvergleiche korrigiert. Gegenläufige Siegerwechsel bleiben sichtbar; je Partie werden die Perspektiven nicht als zwei unabhängige Spiele behandelt.")
    add()
    if (folder/"vierer-gewichtet.csv").is_file():
        add("## Viererprofil mit historischen Gegnergewichten")
        add()
        add("Gewicht je Gegnerzelle ist ihre historische Zahl geplanter Partien. Eine gänzlich fehlende Zelle wird nicht geschätzt. Die gewichtete Abdeckung jedes Nenners steht in der CSV.")
        add()
        add("| Gruppe | Deck | n | Credits/Klick | Karten/Zug | Tempo | Fluss | Streuung | Fehlende Gegnerzellen |")
        add("|---|---|---:|---:|---:|---:|---:|---:|---|")
        for r in read(folder,"vierer-gewichtet.csv"):
            add(f"| {r['group']} | {r['deck']} | {r['n']} | {num(r['economy'],2)} | {num(r['throughput'],2)} | {num(r['tempo'])} | {num(r['flow'])} | {num(r['dispersion'])} | {r['missingCells'] or '–'} |")
        add()
    if (folder/"wechselwirkung.csv").is_file():
        add("## Wechselwirkungen im vollständigen 2×2")
        add()
        add("Vergleiche bei unveränderter Gegnerliste und Interaktion C−X−Y+B, immer innerhalb derselben vier Spielergebnisse. Die Berichtstabelle zeigt Fluss und Sieg; die separate CSV enthält auch Credits, Durchsatz und Unterschiede des beobachteten Tempos bei vier endlichen Zeiten.")
        add()
        add("| Deck | Gegner | n | Δ Fluss Interaktion (pp) | Δ Sieg Interaktion |")
        add("|---|---|---:|---:|---:|")
        for r in read(folder,"wechselwirkung.csv"):
            add(f"| {r['deck']} | {r['opponent']} | {r['nComplete']} | {num(r['flow_interaction'])} | {num(r['win_interaction'],2)} |")
        add()
    length=[r for r in profiles if r["opponent"]=="gesamt" and r["group"] in ("B","C","D","C+D") and r.get("nLength") not in ("","0",None)]
    if length:
        add("## Längenkontrolle")
        add()
        add("Nur Partien mit zehn vollen eigenen Zügen. Früher und später Fluss werden je Partie berechnet und dann über dieselben Partien gemittelt.")
        add()
        add("| Gruppe | Deck | n | Fluss Züge 1–5 | Fluss Züge 6–10 |")
        add("|---|---|---:|---:|---:|")
        for r in length:
            add(f"| {r['group']} | {r['deck']} | {r['nLength']} | {num(r['early'])} | {num(r['late'])} |")
        add()
    add("## Strategie und Messgrenzen")
    add()
    for g in ("B","C","D","X","Y","HB","HC"):
        rr=[r for r in deck if r["deck"]=="ZZ" and r["group"]==g]
        if rr:
            add(f"- **ZZ {g} (n={len(rr)}):** {count(rr,'gainWithAgenda10')} Geldklicks bei legalem Agendaangebot ab zehn Credits; darin {count(rr,'matchingIceAlternative')} mit gleichgerichtetem legalem ICE-Angebot; {count(rr,'threeGainWithAgenda10')} komplette Dreierfolgen, davon {count(rr,'threeGainWithSameFortIce')} mit zusätzlicher Schutzdiagnose. Agendaeinbauten: {count(rr,'newRemoteAgenda')} neues und {count(rr,'existingRemoteAgenda')} bestehendes Fort; {count(rr,'agendaDiscards')} Agendaabwürfe aus HQ, {count(rr,'agendaFromArchives')} Archivverluste.")
    for g in ("B","C","D","X","Y","HB","HC"):
        rr=[r for r in deck if r["deck"]=="ZZ" and r["group"]==g]
        if rr:
            n=len(rr)
            add(f"- **ZZ {g}, Wertungstrichter:** In {sum(bool(r['firstAgendaOffer']) for r in rr)}/{n} Partien mindestens ein legales Einbauangebot, in {sum(bool(r['firstAgendaInstall']) for r in rr)}/{n} tatsächlich eingebaut, in {sum(bool(r['firstAgendaAdvance']) for r in rr)}/{n} entwickelt und in {sum(bool(r['firstAgenda']) for r in rr)}/{n} mindestens einmal selbst gewertet. In der Hand blieben zum Spielende zusammen {count(rr,'endHandAgendas')} Agenden.")
    for r in deck:
        if r["deck"]=="ZZ" and r["group"] in ("B","C") and r["seed"] in {"fluss-1812-1-7","fluss-1812-7-1","fluss-1812-7-7","fluss-1812-7-3","fluss-1812-7-6"}:
            add(f"- **{r['group']} / {r['seed']}:** erstes legales Agendaangebot Zug {r.get('firstAgendaOffer') or 'nicht beobachtet'}, Einbau {r.get('firstAgendaInstall') or 'nicht beobachtet'}, Entwicklung {r.get('firstAgendaAdvance') or 'nicht beobachtet'}, erste eigene Wertung {r.get('firstAgenda') or 'nicht beobachtet'}.")
    for d,ids in {"UA":[1323,1327],"RE":[1222,1224,1326],"NT":[688,1319,1321],"GF":[1322],"SW":[722]}.items():
        rr=[r for r in deck if r["deck"]==d and r["group"] in {"C","D"}]
        if not rr: continue
        cards=Counter()
        for r in rr:
            for id in ids:
                for k,v in json.loads(r["cards"]).get(str(id),{}).items():
                    cards[(id,k)]+=v
        facts="; ".join(f"{id}: {', '.join(k+'='+str(v) for (a,k),v in sorted(cards.items()) if a==id) or 'kein gezählter Fall'}" for id in ids)
        add(f"- **{d}, Feld C+D (n={len(rr)}):** {facts}. Handzugänge, Angebotsfenster, gewählte Aktionen und aufgelöste Effekte sind nicht gleichzusetzen.")
        if d=="GF":
            add(f"- **Prometheus:** {count(rr,'prometheusDoubleWear')} gemeinsame Verschleißereignisse, {count(rr,'prometheusPartialCompleted')} beobachtete endende Teilbrüche, {count(rr,'prometheusFullWithoutCompletion')} volle Brüche ohne beobachteten Verschleißabschluss. Kein isolierter Vorher-Nachher-Vergleich dieser Mechanik.")
    add()
    add("Für Prometheus sind die Pump-Credits in der Gesamtmessung nicht belastbar: Der gebundene Beobachter erfasste den nativen Befehl `pump_breaker` nicht. Deshalb bleibt die Spalte leer. Die Zähler für Teilbruch und volle Brüche ohne Abschluss gelten nur für erkennbar gebundene Begegnungsprofile; die Einzelfälle in [Diagnose](../diagnose.md) prüfen die konkreten Aktionen und beide Karten gesondert.")
    add()
    add("Bei ZZ ist ein legales Angebot keine geeignete oder finanzierbare Schutzlinie. Die enge Messung zählt nur den belegten Schnitt aus Ziel, Angebot und Schutzdiagnose; weder automatisch ein KI-Fehler noch eine Einbaupflicht. Eine nicht erfasste Quellenbindung ist kein Nullwert. Feld C+D ist nicht dieselbe Stichprobe wie der alte Vierervergleich.")
    add()
    add("## Nächste Schritte")
    add()
    if pending:
        add("1. Fehlende Schlüssel auf derselben Version nachholen. `partien.csv` weist jeden offenen Versuch aus; [Start und Resume](../messbetrieb.md).")
        add("2. Erst nach geprüften B/C- und Kreuzpaaren belastbare Deckänderungen empfehlen.")
    else:
        add("1. Auffällige B/C-Effekte zuerst am festen Gegner, dann in den Kreuzspielen prüfen; bei Widerspruch keine pauschale Deckänderung.")
        add("2. ZZ zuerst anhand bestätigter Entscheidungen und getrennter HB/HC-Stichprobe untersuchen, statt Geldklicks pauschal abzuwerten.")
        add("3. Unzuordenbare Wirtschaftsübergänge und ungesicherte Kombinationen als gezielte Messaufgaben vor weiteren Kartenänderungen klären.")
    add()
    add("Daten: [Partien](partien.csv), [Deckwerte](deckwerte.csv), [Profile](profile.csv), [Paare](paarvergleich.csv), [Prüfmanifest](pruefung.json). Keine Rohtraces, Datenbanken oder privaten Protokolle.")
    return "\n".join(L)+"\n"

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("folder",type=Path)
    args=p.parse_args()
    (args.folder/"bericht.md").write_text(render(args.folder),encoding="utf-8")
