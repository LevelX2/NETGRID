# Programmaustausch

Normale Karte 653, MW-R29, Uncommon Event für 0 Credits. Führender Entwurf:
Studio `card:mw-r29`, Revision `c990c5b4-1e5c-412f-8605-565501fde6dc`,
Hash `5c9a64ca650610cab14938355c18912ad9cebb6155b02764a4e2fea3c71f07ab`.
Der aktive CardSpec bewahrt beide Regeltexte und gehört zum normalen Set
`maintenance-window`.

**Kestrel M-2 (716, MW-R46)** ist die reguläre Rare-Hardware mit Installation 4
und +2 MU je aktiver Kopie. Ihre `runnerProgramSwap`-Fähigkeit verwendet denselben
Austauschowner für eine Aktion und normale Installationskosten. Die Hardware
bleibt installiert; jede weitere Nutzung bezahlt erneut. Die CardSpec bindet
die menschlich freigegebene Studiofassung.

Im eigenen Hauptzug außerhalb eines Runs bindet ein Angebot gleichzeitig ein
eigenes offen installiertes Programm und ein anderes bereits gehaltenes
Handprogramm. Die Engine führt die normale Rücknahme einschließlich Hostfolgen
auf einer Zustandskopie aus. Erst danach erzeugt der gemeinsame normale
Programminstallationsowner die bezahlbaren MU-, Host-, Ziel- und Zahlungsrouten.
Das zurückgenommene Exemplar wird dadurch kein neues Installationsziel.

Die Spiel- beziehungsweise Aktivierungsaktion und Rücknahme werden einmal
bezahlt. Der normale Installer behält sein Ziel und seine Route durch eine tatsächliche Bank- oder MU-Choice;
die bezahlte Fortsetzung erlässt ausschließlich die zusätzliche Installationsaktion.
Eine nötige MU-Auswahl ist verbindlich. Ohne vollständiges legales Angebot gibt
es keine Teilzahlung. Rücknahme verwendet den bestehenden Zonen-/Hostowner,
entfernt die zugehörigen Counter und beendet Wartung beim Verlassen der
Installation. Sie erzeugt keine Reparatur.

Die KI erhält einen privaten Engine-Nachweis der zwei vorgebundenen Programme,
der nach Rücknahme verbleibenden Auslage, MU und normalen Installationskosten.
Eine aktuelle Breaker-Antwort gehört zum bestehenden Coverage-Plan; Quelle des
Events beziehungsweise der Hardware und tatsächlich installiertes Programm
bleiben getrennt. Der private Nachweis und die bezahlte Fortsetzung verwenden
`sourceCardId`; eine installierte Quelle wird weder getrasht noch aus der
Handprojektion entfernt. Ohne aktiven Coverage-Auftrag bewertet Development den
aktuellen Nutzen. Explizite `targetCardRef`-Slots behalten ihre jeweilige Engine-Identität in Invocation und
Executor. Der aktuelle Step bildet das ausgehende Handprogramm, bei einem
Event auch dessen Handabgang, und das zurückkehrende Programm ab. Danach
fordert er eine frische Engine-Beobachtung.
Der anschließende Run bleibt Aufgabe der normalen Runpläne.

Die strategische Projektion ist auf vollständig bekannte gerezzte Pfade und
direkte normale Installationen begrenzt. Weitere MU-Opfer, besondere
Installationsauslöser, Untertypenwahlen, quellenabhängige Modifikatorwechsel
und alternative Creditpools benötigen eigene strategische Projektionen; ihre
normalen Engine-Routen bleiben spielbar. Eine gleich bezahlbare direkte
Installation ohne Rücknahme wird bevorzugt. Kontrollierte Nativefälle belegen
die tatsächliche Planwahl, Anwendung und den Folge-Run, keine Vollpartie.

Die öffentliche Chronik nennt Quelle, Rücknahme, tatsächliche Installation und
Installationspreis. Bei offener Zahlung oder MU-Auswahl bleibt die noch
gehaltene Zielidentität privat; der Abschluss nennt erst das installierte
Programm und die ursprüngliche Austauschquelle. Die gerenderten Menüs und
Chronikvarianten werden in `apps/web/app/kestrel-m-2-presentation.test.tsx` in
DE/EN/FR aus beiden Spielersichten geprüft. Die Engine- und nativen KI-Fälle
liegen in `tests/maintenance-window/kestrel-m-2/` und `module-swap/`.
