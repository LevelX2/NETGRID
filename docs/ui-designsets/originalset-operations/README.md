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

## Aktueller Rahmenvorschlag

Die [lokale Gegenüberstellung](../../../data/card-assets/localized/de/rendered/review/operations-frame-proposal/index.html)
zeigt Forderungseinzug und Verbindungsdatenprüfung mit einer asymmetrischen
Kupferfassung: hochgezogene Ecke links, durchgehender beiger Hintergrund
bis zum linken und unteren Rand, eine kurze linke Metallzunge und ein
größeres rechtes Technikmodul mit Übergang in warmes gebürstetes Metall.
Die Unterkante bleibt offen; schwarze Hintergrundflächen entfallen. Sie ist eine
eigenständige Vorschau; die zehn Laufzeitbilder führen weiterhin den zuvor
gesetzten Rahmen. Titel, Kosten, Regeln und deren Schriftgrößen bleiben in
der Vorschau erhalten. Die reproduzierbare Quelle ist
[`frame-proposal.mjs`](frame-proposal.mjs).
