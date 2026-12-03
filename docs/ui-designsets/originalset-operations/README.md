# Deutsche Originalset-Operations

Stand: 03.12.2026

Das erste Paket enthält Originalset Nr. 281–290, Accounts Receivable bis
Efficiency Experts. Die zehn Karten verwenden den gemeinsamen
braun-goldenen Operationsrahmen mit vollständigen deutschen CardSpec-Texten
und den ursprünglichen Spielkosten. Von den 27 Originalset-Operations
bleiben 17 weitere offen.

[Galerie mit allen zehn Karten](../../../data/card-assets/localized/de/rendered/review/operations-originalset-01/index.html)
und [Vollkarten mit Originalwerten](../../../data/card-assets/localized/de/README.md#operations-erstes-zehnerpaket)
binden die Ergebnisse. Die Galerie bietet vergrößerte Einzelkarten und
Navigation per Schaltfläche oder Pfeiltaste.

Die eigenen Illustrationen wurden mit dem eingebauten Imagegen-Werkzeug
erzeugt. Vollständige Prompts und SHA-256-Werte führt das
[Bildmanifest](../../../data/card-assets/localized/de/cards.de.json).
Sie zeigen konkrete Vorgänge in einer industriellen Cyberpunkwelt:
Forderungseinzug, Jahresgespräche, Verbindungsanalyse, eine zufällige
Beobachtung, Kontosperren, Ermittlungen, die Gewinnung von Ortungsdaten,
Schichtbeginn, temporäre Installationsteams und Prozessoptimierung.

Hauptmotive, Gesichter, Hände und wichtige Bauteile erhalten schon im Bild
Abstand zu Titelzeile und Bildrändern. Die Bildfenster bleiben vollständig
mit Illustration gefüllt und verwenden `xMidYMid slice`.

Die vollständigen Texte passen mit 35 bis 36 Pixeln in das normale Bild- und
Textfenster. Schwarze Credit-Münzen und der gemusterte kupferfarbene Rahmen
stammen aus den gemeinsamen Renderquellen. Das Kopfkostenfeld führt die
Spielkosten unter „KOSTEN“. Ein festes CardSpec-`playCost`-Modell und der
numerische Katalogwert müssen übereinstimmen; fehlende oder unbekannte
Kostenmodelle scheitern mit einer konkreten Diagnose.

Die Prüfungen binden alle zehn Texte an CardSpecs und Tooltipkatalog,
Originalkosten und tatsächliche Illustrationsbytes. Vollständiger Satz,
sichtbare Zahlen einschließlich 0, Mindestschriftgrößen und
Galeriebedienung sind geprüft. Alle zehn fertigen Karten wurden zusätzlich
visuell kontrolliert. Engine-Fähigkeiten, Spielbedingungen, Aktionsidentitäten
und öffentliche Ereignisse bleiben durch die Sprach- und Bildfassungen
unverändert. Review-HTML und Kontaktbögen sind lokale Derivate; die
versionierten Laufzeitbilder liegen ausschließlich in `rendered/full/`.

## Aktueller Rahmen- und Bildvorschlag

Die [lokale Galerie](../../../data/card-assets/localized/de/rendered/review/operations-frame-proposal/index.html)
zeigt alle zehn Karten mit neuen Illustrationen und der asymmetrischen
Kupferfassung: hochgezogene Ecke links, durchgehender beiger Hintergrund bis
zum linken und unteren Rand, eine etwas breitere und längere linke
Metallzunge sowie ein größeres rechtes Technikmodul mit Übergang in warmes
gebürstetes Metall. Die Unterkante bleibt offen; schwarze Hintergrundflächen
entfallen. Eine [Gegenüberstellung](../../../data/card-assets/localized/de/rendered/review/operations-frame-proposal/comparison.html)
zeigt Forderungseinzug und Verbindungsdatenprüfung mit dem bisherigen Stand.

Die Bildregie folgt dem Nutzerfeedback: Operations bilden keine fortlaufende
Geschichte mit derselben Hauptfigur. Die Galerie muss bereits vor der
Übernahme auf ähnliche Gesichter, Frisuren, Posen und Bildaufbauten geprüft
werden. Geräte, Architektur, Beobachtung und Arbeitsteams tragen jeweils
den Vorgang der Karte. Wo Personen auftreten, unterscheiden sie sich in
Alter, Erscheinungsbild, Kleidung und Rolle. Wichtige Merkmale erhalten
weiterhin echten Bildraum rundherum, damit der Kartenausschnitt sie erhält.

Die zehn neuen Bilder wurden mit dem eingebauten Imagegen-Werkzeug erzeugt.
Der [gebundene Prompt- und Bildsatz](art-proposal.json) führt Motive, vollständige
Prompts, Dateipfade unter `art/` und SHA-256-Werte. Die Vorschauquelle
[`frame-proposal.mjs`](frame-proposal.mjs) prüft diese Bindungen, vollständigen
Regelsatz, Kosten und Galeriebedienung beim Rendern. Alle zehn Kartenausschnitte
wurden zusätzlich als Galerie visuell geprüft.

Es bleibt eine eigenständige Vorschau; die zehn Laufzeitbilder führen weiterhin
den zuvor gesetzten Stand. Titel, Kosten, Regeln und deren Schriftgrößen sind
in der Vorschau erhalten. Reproduzierbar mit:

```powershell
node docs/ui-designsets/originalset-operations/frame-proposal.mjs
```
