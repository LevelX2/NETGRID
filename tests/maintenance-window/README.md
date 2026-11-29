# Wartungsfenster – mechanische Integrationstests

Diese Tests verwenden die reguläre CardSpec-Discovery, Capability-IDs,
Supportdaten und KI-Hints des aktiven Sets `maintenance-window`. Es gibt keine
Registry-Mocks, besonderen Startflags oder separaten Aufnahmeadapter.

Die fokussierten Fälle prüfen echte Engine-LegalActions und Zustandsänderungen,
Kosten, Choices, deutsche und englische Texte, Hidden-Information-Grenzen, Replay
sowie die jeweils belegten KI-Owner. Ein bestandener Fall ist keine gespielte
Partie und kein allgemeiner Balance- oder Optimalitätsnachweis.
