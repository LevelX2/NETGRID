# Meister · Geldzug und Schutz von HQ

[Projektplan](../../docs/architecture/ai/projekt-meister.md#geldzug-und-schutz-von-hq) ·
[Vergleichsregeln der Corp](../../docs/architecture/ai/corp-plan-contracts.md#freie-pläne-gemeinsam-bewerten)

## 1. Entwicklungsfälle finden

Die früheren B2-Gegenproben 50, 66 und 76 sowie der Agenda-Gegenfall 59
bleiben historische Befunde. Der ursprüngliche Versuchsplan mit beiden
Seeds, die Starts und Einzelbelege fehlen im früheren Worktree und an
den geprüften lokalen Sicherungsorten. Die öffentliche Entwicklungswahl
aus `corp-paired-decks.mts` liefert die acht Corp- und vier Runnerlisten.
Sie liefert keine B2-Seeds. Nummern im Folgenden gehören zu **neuen**
Partien auf `644be6a61c`. Der technische Vorlauf zählt nicht mit.

Ein frischer Start je Paarung, dann bei weniger als neun betroffenen
Starts ein zweiter Block von 32 und gegebenenfalls ein letzter Block
von 16. Bei 80 endet die Suche. Alle Treffer des letzten Blocks zählen.
Zu Beginn stehen die 80 Startkennungen, beide Zufallsquellen und die
nativen Prüfsummen fest. Beide Seiten spielen frei auf Hard, Unlimited,
sieben Agendapunkte. Die Corp verwendet Maestro H. Eine Partie am Limit
von 600 Aktionen bleibt separat. Keine Ersatzstarts. Ein technischer
Fehler unterbricht den betroffenen Prozess. Nach Ursachenklärung nur
die fehlenden Kennungen nachholen und den Fehler ausweisen.

Die erste passende Entscheidung einer abgeschlossenen Partie zählt.
Maestro wählt den Basiscredit anstelle einer bereits angebotenen
Geldoperation mit mehr freien Credits in der Vorschau. Einziger Unterschied
der Wertbeiträge ist der geringere bedingte Punktverlust. Obergrenze,
möglicher Zugriffssieg und gemeinsamer Rez-Bedarf müssen gleich sein.
Die ursprünglichen Indizes binden auch Teilbewertungen. Alle Wechsel
werden separat gespeichert. Für den Gegenfall mit Agendaeinbau die erste
passende Wertungsinstallation mit Wechsel zu Grundgeld gesondert untersuchen.
Spielausgang und spätere Neuplanung sind keine Auswahlmerkmale.

Im Worktree unter `docs/Berichte/Projekt-Meister/C3/` bleiben Manifest,
Einzelbelege und Gegenproben lokal. Die folgenden Aufrufe erfolgen vom
Repository-Stamm mit Node 24, installierten Workspace-Abhängigkeiten
und einem unbenutzten Ausgabeort. Bereits vorhandene Belege werden
nicht überschrieben. Das Manifest entsteht vor dem ersten Start.

```powershell
node --import tsx scripts/meister-c3/screen.mts init
node --import tsx scripts/meister-c3/block.mts 1 32 3
node --import tsx scripts/meister-c3/count.mts 32
```

Bei Bedarf `block.mts 33 64 2` und `count.mts 64`, danach gegebenenfalls
`block.mts 65 80 2` und `count.mts 80` anwenden. Für einzelne ausstehende
Kennungen akzeptiert `screen.mts run` die Startnummern als Argumente.
Jede Partie prüft Sicht und tatsächliche Aktion, Eingabe- und
Ausführungsbindung, Replay und Endhash. Der Serienbericht zählt nur
regelgerecht beendete Partien und weist die Ausfälle mit Kennung aus.
