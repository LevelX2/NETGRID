# Picasso · NETGRID-Kartenbilder verbessern

Picasso ist der Einstieg für jede neue Bildrunde. Wir ersetzen schwache
Illustrationen durch eigenständige Motive, die beim Spielen erkennbar sind
und zur Bedeutung der Karte passen. Die technischen Anleitungen bündelt die
[Bildverwaltung](README.md).

## Aktueller Stand

Die [aktive Auswahl](../../../data/card-assets/delivery-selection.json) verwendet
Spielbilder und Produktionsquellen aus v13. Die Textkorrekturen für Pavit
Bharat und MW-R22 bleiben erhalten. Gegenüber v1 haben 261 von 976 Karten
eine andere Illustration. Für die nächste Auswahl bleiben 715 unveränderte Motive.

| Runde | Paketstand | Ergebnis                                                                       |
| ----- | ---------- | ------------------------------------------------------------------------------ |
| 1     | v2         | 20 Illustrationen. Rücksicherung nach erneutem Cloud-Download geprüft.         |
| 2     | v3         | 20 Illustrationen. Inkrementelle Sicherung mit automatischer Speicherprüfung.  |
| 3     | v4         | 20 neue Motive und zwei Handkorrekturen. Elf Karten mit neuen Stimmungstexten. |
| 4     | v5         | 20 Illustrationen. 14 Karten mit neuen Stimmungstexten.                        |
| 5     | v6         | 20 Illustrationen. 14 Karten mit neuen Stimmungstexten.                        |
| 6     | v7         | 20 Illustrationen, davon vier in früher CGI. Acht neue Stimmungstexte.         |
| 7     | v8         | 20 Illustrationen. Alle Kartentexte und Spielwerte bleiben gleich.             |
| 8     | v9         | 30 Illustrationen. Nuri Fenn trägt auf Deutsch den Untertyp „Kontakt“.         |
| 9     | v10        | 30 Illustrationen. Vier französische Drucke mit größerer Regelschrift.         |
| 10    | v12        | 30 Illustrationen. Größere Regelschrift bei der französischen EBM-Lizenz.      |
| 11    | v13        | 30 Illustrationen und fünf Titelkorrekturen in DE und FR, darunter MIT West Tier. |

Die 262 Änderungen betreffen 261 Karten. „In dieser Reihenfolge“ (MW-R31)
wurde zweimal überarbeitet. Bei v3 bis v10 erfolgte die Rücksicherung aus
dem synchronisierten Ordner. Die
[Veröffentlichungsdaten](../../runbooks/card-asset-publication.md#veröffentlichter-bestand)
enthalten die geprüften Paketstände und die Prüfsummen der veröffentlichten Dateien.

## Woran wir eine Verbesserung erkennen

In Spielgröße soll eine Figur, eine Handlung oder eine markante Form
sofort erkennbar sein. Bei „Gideons Pfandhaus“ lohnt sich etwa die Frage,
ob der Blick zuerst auf das geprüfte Pfand fällt oder im Halbdunkel des
Ladens hängen bleibt. Ein heller Umriss allein hilft wenig, wenn der
interessante Teil des Motivs hinter dem Titel oder einem Symbol liegt.

## Die Welt hinter dem Namen

Das [ursprüngliche Netrunner von 1996](https://www.arasaka.de/content/introduction/whatisnetrunner.html)
greift die Welt von [Cyberpunk 2020](https://sf-encyclopedia.com/entry/cyberpunk_game)
auf. Der [Verlag](https://rtalsoriangames.com/cyberpunk/) ordnet Cyberpunk RED
zeitlich zwischen 2020 und 2077 ein. Diese späteren Epochen können andere
Technik und gesellschaftliche Verhältnisse zeigen. Bei Eigennamen
und Berufsbezeichnungen zuerst nachsehen, welche Rolle sie in der
ursprünglichen Spielwelt spielen. Beispiele aus Runde 6 helfen bei der Auswahl.

- **The Shell Traders** sind unabhängige Runner in Kiribati. Sie handeln
  mit Code und Daten, die auf Datenträgern per Post oder Kurier reisen.
  Der Versand erklärt die Wartezeit bis zur Installation. Auf der Karte wird
  die Muschel zum Siegel auf einem Luftpostbrief.
  [The Top Runners’ Quarterly, AI Advisor, S. 55–56](https://www.arasaka.de/content/articles/trq/ai_advisor/aiadvisor.pdf#page=55)
- **Crash Everett, Inventive Fixer** heißt auf Deutsch „Tüftler“. Ein
  [Fixer](https://deaduplink.com/cyberpunk-2020-knowledge-base/roles/fixer)
  organisiert über seine Kontakte auch schwer beschaffbare Ware. Zwei
  Angebote auf Bildtelefonen erklären, warum Crash mehr Auswahl verschafft.
- **Danshi License** lässt den Runner Tags entfernen.
  [Danshi ID](https://deaduplink.com/cyberpunk-2020-knowledge-base/corporations/danshi-id)
  wird im _Chromebook 1_ mit einem Gerät für Dienstausweise in Verbindung
  gebracht. Die abziehbare Fahndungsfolie auf dem Passbild ist unsere
  Deutung. Ob diese Lizenz mit genau diesem Gerät entstand, bleibt offen.
- **Vienna 22** gibt nach erfolgreichen Runs mehr Einblick ins HQ. Im
  Spiegelbild des Hauses leuchten daher mehr Fenster als in der Fassade.
  Die Herkunft der Zahl 22 ist ungeklärt.

Bei der gemeinsamen Sichtung gezielt auch frühe 3D-Computergrafik prüfen.
Für eine Netzszene eignen sich einfache Polygonkörper, harte Schlagschatten,
Spiegelungen, gerasterte Verläufe und unnatürliche Perspektiven. Leuchtende
Vektorlinien allein erzeugen einen anderen Eindruck. Für eine manipulierte
Pressemeldung kann die sichtbare Schnittkante einer Fotomontage mehr erzählen.

## Von der Auswahl bis zur Abnahme

1. **Auswählen.** Den aktuellen Paketstand und die klein dargestellte
   Karte im Rahmen ansehen. Bereits ersetzte Motive über die Prüfsummen
   der Illustrationen je `printingId` erkennen. Konkrete Funde aus Partien
   haben Vorrang. Üblicherweise 20 Kandidaten mit jeweils einem konkreten
   Mangel und einer neuen Idee zeigen. Frühere Motive bei begründetem
   Korrekturbedarf erneut aufnehmen.
2. **Den Namen verstehen.** Originaltitel, Übersetzung, Funktion und
   Stimmungstext anhand der [Kartenquellen](../card-rules/card-authoring-sources.json)
   gemeinsam lesen. Bei „misc.for-sale“ gibt der Untertyp BBS den Hinweis
   auf digitale Kleinanzeigen. Bei ungeklärten Namen die Bildidee aus der
   Kartenwirkung entwickeln und Vermutungen kenntlich machen.
3. **Entwerfen und vergleichen.** Die [Bildregel](../../set-design/knowledge/set-design-defaults.md#bildsprache-des-klassischen-netrunner)
   anwenden. Je nach Motiv auch Fotomontage, Siebdruck oder die
   Computergrafik der 1970er-Jahre einsetzen.
   Klare Silhouetten, Kontrast, Hände, Proportionen und Beschnitt im
   tatsächlichen Bildfenster prüfen. Bisherige und neue
   Karte in gleicher Größe nebeneinander zeigen. Wo Platz bleibt,
   kurze Stimmungstexte mit einer Pointe oder einem Rätsel vorschlagen.
   Jede Karte lässt sich einzeln annehmen, verwerfen oder nachbessern.
4. **Produzieren.** Nur angenommene Änderungen im
   [Full-Worktree](../../runbooks/card-asset-workspaces.md) umsetzen.
   Für DE, EN und FR Bildzuordnung, Lesbarkeit, vollständige Texte und
   unveränderte Spielregeln prüfen. Die geänderten Dateien mit der
   Freigabe abgleichen.
5. **Sichern und veröffentlichen.** Nach dem
   [Veröffentlichungsablauf](../../runbooks/card-asset-publication.md)
   den konkreten Plan freigeben lassen. Der gesamte Sicherungsordner darf
   einschließlich der neuen Dateien höchstens 100 GB umfassen. Nur fehlende
   Dateien sichern und die lokale Ablage im persönlichen OneDrive-Ordner
   anhand der Größen und Prüfsummen bestätigen. Der Upload läuft unabhängig.
   Die neuen Uploads mit dem Plan abgleichen, veröffentlichen und die
   GitHub-Attestierung prüfen. Nur auf ausdrücklichen Auftrag eine
   Rücksicherung oder einen vollständigen Erstbezug durchführen.
   Die lokale Integration nach `main` braucht eine eigene Freigabe.
6. **Aufräumen.** Nach der Abnahme die [Abschlussprüfung](#nach-jeder-runde-aufräumen)
   durchführen und den freigegebenen Speicherplatz melden.

## Was nach einer Runde bleibt

Den Stand hier aktualisieren und pro abgeschlossener Runde eine kurze
Ergebniszeile ergänzen. Die veröffentlichten Prüfsummen im
[Veröffentlichungs-Runbook](../../runbooks/card-asset-publication.md#abschluss-einer-bildrunde)
festhalten. Die Nachweise für die Wiederherstellung
[privat aufbewahren](../../decisions/documentation-structure.md#private-dokumentation).
Die Bilder, benötigte Vorgängerarchive und privaten Sicherungen bleiben erhalten.
Eine spätere Wiederherstellungsprüfung verwendet die gesicherten Pakete
und die unabhängig dokumentierten Prüfsummen.

## Nach jeder Runde aufräumen

Die Bereinigung gehört zum Abschluss jeder Bildrunde. Schon beim Anlegen
der Arbeitsdateien die Ausgabeorte der Runde festhalten. Dazu zählen auch
Galerien und Prüfkopien außerhalb des Worktrees. Für die nächste Sichtung
reichen die aktive Paketauswahl und der Vergleich der Illustrationsprüfsummen
mit v1. Alte Sichtungsordner werden dafür nicht benötigt.

1. **Übernahme belegen.** Auf lokalem `main` die Integration des Bildcommits,
   die ausgewählten Indizes und die tatsächlich aktive Arbeitsbereichsauswahl
   prüfen. Alle angenommenen Originale und Drucke in DE, EN und FR anhand von
   `printingId` und SHA-256 mit der freigegebenen Produktion abgleichen.
   Die Veröffentlichung, die Attestierungen und die lokal geprüfte private
   Sicherung müssen wie im [Veröffentlichungsablauf](../../runbooks/card-asset-publication.md#abschluss-einer-bildrunde)
   dokumentiert sein. Ein vorhandener Branch oder ein fehlender Worktree
   belegt keine Übernahme.
2. **Bestand abgrenzen.** Nur eigene Ausgaben der Runde erfassen. Größe,
   freien Speicher je Laufwerk, laufende Zugriffe, Verweise und Verknüpfungen
   prüfen. Auch nach mehrfachen Kopien in Hauptcheckout, Worktree und
   Chatablage suchen. Typische Fundorte sind `output/picasso-runde-…`,
   `output/card-asset-draft/`, die zugehörigen Unterordner in
   `generated_images/` und `visualizations/` sowie separate Prüfverzeichnisse.
   Die Ortsangaben dienen der Suche und sind keine pauschalen Löschziele.
   Bei einer offenen Störung die benötigten Originale, Zuordnungen,
   Freigaben und Produktionsdateien erhalten und
   hier festhalten, wofür und bis wann sie gebraucht werden.
3. **Löschumfang bestätigen lassen.** Die konkreten Ziele zusammen mit
   dem Veröffentlichungsplan nennen, damit die Bereinigung gleich für
   den erfolgreichen Abschluss freigegeben werden kann. Eine bereits
   erteilte, passende Freigabe nutzen. Eine Bildfreigabe allein erlaubt
   keine Löschung. Die Schutzregeln im [Cleanup-Runbook](../../runbooks/netgrid-cleanup.md)
   gelten auch für Dateien außerhalb des Repositories.
4. **Entbehrliche Kopien entfernen.** Zuerst eigene Abruf- und
   Aktualisierungsproben mit ihren separaten Downloads, entpackten
   Speichern, Textkopien und Auswahlen entfernen. Danach verworfene
   Varianten, nachweislich doppelte Originale, Kontaktbögen, Screenshots,
   Vergleichsgalerien, Renderzwischenstände, Entwurfsarchive,
   Uploadkopien, lokale Plan- und Indexkopien, temporäre Skripte und
   Prüfprotokolle bereinigen. Die aktive Auswahl, den gemeinsamen
   Paketspeicher, alle benötigten Vorgängerarchive, private Sicherungen
   und dauerhafte Nachweise erhalten. Unter `output/card-asset-selection/`
   die Spiel- und Produktionsordner getrennt mit `output/card-asset-workspace.json`
   abgleichen. Nur ungenutzte Vorgängerauswahlen entfernen, deren Dateien
   vollständig mit dem jeweiligen Index übereinstimmen. Andere Worktrees,
   laufende Prozesse und Verknüpfungen berücksichtigen.
   Bei einem weitergenutzten Worktree nur entbehrliche Rundendaten
   entfernen. Einen freigegebenen
   Arbeits-Worktree erst nach vollständiger Integration entfernen und
   [pnpm-Reste prüfen](../../runbooks/netgrid-cleanup.md#pnpm-reste-nach-der-worktree-entfernung).
5. **Ergebnis prüfen und melden.** Das Fehlen der Löschziele, den
   Git-Status und den Zugriff auf die aktiven Bilder kontrollieren.
   Den Unterschied beim freien Speicher messen. Verknüpfte Dateien
   können sich denselben Speicher teilen. Verbliebene Dateien mit Grund
   nennen und blockierte, freigegebene Reste nach dem Cleanup-Runbook
   zur Nachprüfung übergeben.
