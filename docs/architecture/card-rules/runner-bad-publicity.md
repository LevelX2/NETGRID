# Schlechte Publicity durch den Runner

## Regelgrundlage

Die [Originalregeln](https://www.arasaka.de/content/introduction/playingrules/playingrules.html)
beschreiben unter „Card Effects and Costs“ die Ausführung der Kartenanweisungen
und lassen Prävention zum jeweils passenden Zeitpunkt zu. Die lokale
Archivfassung `original-netrunner-rulebook-v1.txt` enthält beide Passagen
in den Zeilen 191 und 272.

- [Faked Hit, Proteus 108](../../../packages/cards/src/specs/proteus/onr_proteus_108_faked-hit.card-spec.ts)
  gibt der Korp zuerst einen Punkt schlechte Publicity. Danach erleidet der
  Runner zwei Punkte unverhinderbaren Hirnschaden. Bei sieben Punkten verliert die
  Korp auch bei gleichzeitig erfüllter eigener Siegbedingung.
- Die [Abteilung für glaubhafte Dementis, CM-C014](../../spoiler/chrysalid-matrix.md#cm-c014--abteilung-für-glaubhafte-dementis--department-of-plausible-deniability)
  aus Chrysalid Matrix darf die Korp für einen Credit rezzen, wenn der Runner
  ihr schlechte Publicity geben würde. Um einen Punkt zu verhindern, muss
  sie gesondert einen Credit bezahlen und einen gerezzten Sysop trashen.

## Auslegung für NETGRID

Für das Zusammenspiel der beiden Karten ist keine historische Einzelentscheidung
belegt. Die Reihenfolge folgt aus den beiden Kartentexten und dem Zeitpunkt
der Prävention. Die Abteilung darf auch ohne Sysop rezzen. Die Korp erhält
nach Verzicht oder ausgeschöpfter Abwehr den unverhinderten Rest. Erst dann
führt die Engine die folgenden Anweisungen der bereits bezahlten Karte aus.

| Korp startet mit sechs Punkten, Runner hat nur Faked Hit auf der Hand | Ergebnis |
| --- | --- |
| Keine Reaktion, Verzicht oder nur Rezzen | Siebter Punkt und Flatline. Der Runner gewinnt. |
| Der Punkt wird tatsächlich verhindert | Sechs Punkte und Flatline. Die Korp gewinnt. |

Mit fünf Ausgangspunkten reicht ein weiterer Punkt bei Flatline nicht zum
Sieg. Überlebt der Runner, kann die Apotheke auf den Erstschaden reagieren,
solange die Partie weiterläuft.

## Ablauf und Nachweise

Die [Publicity-Wahl](../../../packages/engine/src/game/choices/runner-bad-publicity-prevention.ts)
unterbricht die bezahlte Vorbereitung. Das [Journal](../maintenance/action-persistence-contract.md#unterbrochene-aktionen)
bindet die Fortsetzung. Beim [verstärkten Halt](../engine/hidden-information-architecture.md#persönlicher-fensterhalt)
muss die Korp auch ohne Abwehr passen. Solange nach einer Reaktion noch
Punkte offen sind, gilt der Schutz erneut. Ein Verzicht erledigt den
aktuellen Auftrag. Bei bereits ausgelösten gleichzeitigen Treffern von
Scaldan werden ab dem siebten Punkt die übrigen Treffer mit ihren Quellen
verbucht. Danach gibt es keine weitere Wahl.

Die [Regelfälle](../../../tests/chrysalid-matrix/plausible-deniability/publicity-timing.test.ts)
prüfen die Sieger, identische Runner-Sichten bei gleicher öffentlicher Lage
und Replay. Die [SQLite-Probe](../../../tests/project-lion/stack-persistence.test.ts)
prüft Wiederaufnahme und beschädigte Kopien. Die
[Scaldan-Probe](../../../packages/engine/src/game/counters/proteus-purge-foundation.test.ts)
vergleicht Punkte und Zufallsziehungen mit und ohne Halt.
