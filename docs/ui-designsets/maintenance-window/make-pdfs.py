"""Build the print sheet and the illustrated name guide from the render manifest."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph


HERE = Path(__file__).resolve().parent
PAPER_W, PAPER_H = A4
INK = colors.HexColor("#20382f")
MUTED = colors.HexColor("#64736a")
LINE = colors.HexColor("#c4cec2")
GREEN = colors.HexColor("#3e644d")


def register_fonts(font_dir: Path) -> None:
    for name, filename in [("Study", "arial.ttf"), ("StudyBold", "arialbd.ttf")]:
        font = font_dir / filename
        if not font.is_file():
            raise FileNotFoundError(f"Required font is absent: {font}")
        pdfmetrics.registerFont(TTFont(name, str(font)))
    pdfmetrics.registerFontFamily("Study", normal="Study", bold="StudyBold")


STYLES = {
    "body": ParagraphStyle(
        "body", fontName="Study", fontSize=10.3, leading=14.6,
        textColor=INK, alignment=TA_LEFT, splitLongWords=False,
    ),
    "small": ParagraphStyle(
        "small", fontName="Study", fontSize=9.2, leading=12.7,
        textColor=MUTED, splitLongWords=False,
    ),
    "source": ParagraphStyle(
        "source", fontName="Study", fontSize=8.5, leading=12,
        textColor=MUTED, splitLongWords=False,
    ),
}


def paragraph(pdf: canvas.Canvas, text: str, x: float, top: float,
              width: float, style: str = "body", *, markup: bool = False) -> float:
    p = Paragraph(text if markup else escape(text), STYLES[style])
    _, height = p.wrap(width, PAPER_H)
    if top - height < 25 * mm:
        raise ValueError(f"Paragraph exceeds the safe page area: {text[:85]}")
    p.drawOn(pdf, x, top - height)
    return top - height


def label(pdf: canvas.Canvas, text: str, x: float, top: float) -> float:
    pdf.setFillColor(GREEN)
    pdf.setFont("StudyBold", 8.2)
    pdf.drawString(x, top - 8, text.upper())
    return top - 16


def base_page(pdf: canvas.Canvas, draft: str, page: int, total: int,
              *, guide: bool) -> None:
    pdf.setFillColor(INK)
    pdf.setFont("StudyBold", 12)
    pdf.drawString(16 * mm, 282 * mm, "Maintenance Window")
    pdf.setFillColor(MUTED)
    pdf.setFont("Study", 9)
    pdf.drawRightString(194 * mm, 282 * mm, f"Entwurf {draft} / 27.11.2026")
    pdf.setStrokeColor(LINE)
    pdf.setLineWidth(.6)
    pdf.line(16 * mm, 278 * mm, 194 * mm, 278 * mm)
    pdf.line(16 * mm, 18 * mm, 194 * mm, 18 * mm)
    pdf.setFont("Study", 7.8)
    if guide:
        footer = "Eigene Namensdeutungen und Bildmotive; Bezüge zum bestehenden Kartenpool."
    else:
        footer = "Bei 100 % / tatsächlicher Größe drucken. Kartenformat: 63 x 88 mm."
    pdf.drawString(16 * mm, 13 * mm, footer)
    pdf.drawRightString(194 * mm, 13 * mm, f"{page} / {total}")


def crop_marks(pdf: canvas.Canvas, x: float, y: float, w: float, h: float) -> None:
    gap, length = .55 * mm, 1.25 * mm
    pdf.setStrokeColor(colors.HexColor("#7b877e"))
    pdf.setLineWidth(.35)
    for cx in [x, x + w]:
        for cy, direction in [(y, -1), (y + h, 1)]:
            pdf.line(cx, cy + direction * gap, cx, cy + direction * (gap + length))
    for cy in [y, y + h]:
        for cx, direction in [(x, -1), (x + w, 1)]:
            pdf.line(cx + direction * gap, cy, cx + direction * (gap + length), cy)


def print_cards(output: Path, manifest: dict) -> None:
    filename = output / "maintenance-window-cards-a4.pdf"
    pdf = canvas.Canvas(str(filename), pagesize=A4, pageCompression=1)
    pdf.setTitle("Maintenance Window - Pilotkarten zum Ausdrucken")
    pdf.setAuthor("NETGRID - eigene Kartenstudie")
    cards = manifest["cards"]
    if len(cards) != 12:
        raise ValueError("The pilot print layout requires exactly twelve cards.")
    width, height, gap = 63 * mm, 88 * mm, 4 * mm
    start_x = (PAPER_W - 3 * width - 2 * gap) / 2
    top = 263 * mm
    for page, side in enumerate(["corp", "runner"], 1):
        group = [card for card in cards if card["side"] == side]
        if len(group) != 6:
            raise ValueError(f"Expected six {side} cards, found {len(group)}.")
        base_page(pdf, manifest["draft"], page, 2, guide=False)
        pdf.setFillColor(INK)
        pdf.setFont("StudyBold", 12)
        pdf.drawString(16 * mm, 270 * mm, "Korp" if side == "corp" else "Runner")
        pdf.setFillColor(MUTED)
        pdf.setFont("Study", 8.5)
        pdf.drawRightString(194 * mm, 270 * mm, "Vorderseiten / sechs Pilotkarten")
        for i, card in enumerate(group):
            x = start_x + (i % 3) * (width + gap)
            y = top - height - (i // 3) * (height + gap)
            pdf.drawImage(str(output / "preview" / f"{card['id'].lower()}.png"),
                          x, y, width=width, height=height, mask="auto")
            crop_marks(pdf, x, y, width, height)
        y = 70 * mm
        pdf.setFont("StudyBold", 9)
        pdf.setFillColor(GREEN)
        pdf.drawString(16 * mm, y, "Notizen aus der Beurteilung")
        pdf.setFont("Study", 9)
        pdf.setFillColor(MUTED)
        pdf.drawString(16 * mm, y - 5 * mm,
                       "Lesbarkeit, Regelverständnis, Merklast, auffällige Kartenkombinationen:")
        pdf.setStrokeColor(LINE)
        for line_y in [55, 44, 33]:
            pdf.line(16 * mm, line_y * mm, 194 * mm, line_y * mm)
        pdf.showPage()
    pdf.save()


def name_guide(output: Path, manifest: dict) -> None:
    filename = output / "maintenance-window-names-and-cards.pdf"
    pdf = canvas.Canvas(str(filename), pagesize=A4, pageCompression=1)
    pdf.setTitle("Maintenance Window - Namen, Effekte und Netrunner-Bezüge")
    pdf.setAuthor("NETGRID - eigene Kartenstudie")
    cards = manifest["cards"]
    for number, card in enumerate(cards, 1):
        note = card["note"]
        base_page(pdf, manifest["draft"], number, len(cards), guide=True)
        pdf.bookmarkPage(card["id"])
        pdf.addOutlineEntry(card["title"], card["id"], level=0)
        pdf.setFillColor(INK)
        pdf.setFont("StudyBold", 22)
        pdf.drawString(16 * mm, 264 * mm, card["title"])
        pdf.setFillColor(MUTED)
        pdf.setFont("Study", 9)
        pdf.drawString(16 * mm, 255 * mm, f"{card['id']} / {card['typeLabel']}")
        image_w, image_h = 78 * mm, 78 * 88 / 63 * mm
        image_top = 243 * mm
        pdf.drawImage(str(output / "preview" / f"{card['id'].lower()}.png"),
                      16 * mm, image_top - image_h,
                      width=image_w, height=image_h, mask="auto")
        left_top = image_top - image_h - 8 * mm
        left_top = label(pdf, "Bildidee", 16 * mm, left_top)
        left_top = paragraph(pdf, note["motif"], 16 * mm, left_top, image_w, "small")
        left_top -= 7 * mm
        left_top = label(pdf, "Bezüge zum Kartenpool", 16 * mm, left_top)
        paragraph(pdf, "; ".join(note["references"]), 16 * mm, left_top, image_w, "small")
        x, width, top = 104 * mm, 90 * mm, 243 * mm
        for heading, key in [
            ("Warum dieser Name?", "literal"),
            ("Wie passt er zum Effekt?", "effect"),
            ("Einordnung in Netrunner", "world"),
        ]:
            top = label(pdf, heading, x, top)
            top = paragraph(pdf, note[key], x, top, width)
            top -= 7 * mm
        if note["sources"]:
            top = label(pdf, "Namensquelle", x, top)
            for source in note["sources"]:
                link = f'<link href="{escape(source["url"], {chr(34): "&quot;"})}" color="#315e45"><u>{escape(source["label"])}</u></link>'
                top = paragraph(pdf, link, x, top, width, "source", markup=True) - 3 * mm
        pdf.showPage()
    pdf.save()


def package_templates(output: Path, manifest: dict) -> None:
    """Keep editable vectors, illustrations and their exact sources together."""
    readme = """# Maintenance Window - bearbeitbare Kartenmuster

Öffne gallery.html für alle zwölf Karten, ihre Namensbegründungen und die
zehn beschrifteten Blueprints. Diese Ansicht funktioniert ohne Server.

- frames/: leere SVG-Hintergründe.
- blueprints/: SVG-Muster mit benannten Einsetzfeldern.
- cards/: die zwölf ausgefüllten SVG-Karten.
- artwork/: zwölf Illustrationen, PNG-Originale und Zuordnungsmanifest.
- illustration-prompts.json: vollständige Prompts der Bildgenerierung.
- name-explanations.md: ausführliche Begründungen zu Namen und Netrunner-Bezügen.
- render-manifest.json: Werte, vollständige Texte und Feldkoordinaten.

Die Rahmen sind eigene Zeichnungen; die Illustrationen wurden mit dem
integrierten Imagegen-Werkzeug für diese Karten erzeugt. Englische Namen und
deutsche Regeln entsprechen Pilotentwurf 0.2. Regeln und Balance sind Entwürfe.
Die Schriften sind Impact, Arial und Georgia; sie sind nicht im Paket enthalten.

Die Generatorquellen liegen bei. Für einen Neuaufbau den Paketordner innerhalb
des NETGRID-Checkouts verwenden, damit dessen Playwright-Abhängigkeit aufgelöst
wird. Aus diesem Ordner starten:

```powershell
node build-study.mjs --pilot pilot.md --notes name-notes.json --output .
python make-pdfs.py
```

Der erste Befehl erzeugt auch PNGs. Der zweite benötigt ReportLab und erzeugt
den A4-Druckbogen sowie das Begleitheft. Die PDFs werden separat bereitgestellt;
dieses Paket enthält die bearbeitbaren Vektoren, Illustrationen und Quellen.

Für neue Karten das gleiche Markdown-Format und passende Namensnotizen
verwenden. --illustrations placeholder lässt die Bildflächen ausdrücklich frei;
der Standardmodus verwendet die zwölf zugeordneten Illustrationen.
"""
    source = (output / manifest["sourceRelativePath"]).resolve()
    portable_manifest = {**manifest, "sourceRelativePath": "pilot.md"}
    notes = {
        "schemaVersion": 1, "setTitle": manifest["setTitle"],
        "draft": manifest["draft"], "cards": [c["note"] for c in manifest["cards"]],
    }
    with ZipFile(output / "maintenance-window-templates.zip", "w", ZIP_DEFLATED) as archive:
        archive.writestr("README.md", readme)
        archive.writestr("render-manifest.json", json.dumps(portable_manifest, ensure_ascii=False, indent=2) + "\n")
        archive.writestr("name-notes.json", json.dumps(notes, ensure_ascii=False, indent=2) + "\n")
        archive.write(source, "pilot.md")
        for filename in ["frames.mjs", "build-study.mjs", "make-pdfs.py"]:
            archive.write(HERE / filename, filename)
        for filename in ["gallery.html", "name-explanations.md"]:
            archive.write(output / filename, filename)
        for folder in ["frames", "blueprints", "cards"]:
            for filename in sorted((output / folder).glob("*.svg")):
                archive.write(filename, f"{folder}/{filename.name}")
        if manifest.get("illustrationMode") == "generated":
            artwork_manifest = (output / manifest["artworkManifest"]).resolve()
            artwork_root = artwork_manifest.parent
            artwork = json.loads(artwork_manifest.read_text(encoding="utf-8"))
            archive.write(artwork_manifest, "artwork/manifest.json")
            prompt_file = (artwork_root / artwork["promptFile"]).resolve()
            archive.write(prompt_file, "illustration-prompts.json")
            for art in artwork["cards"]:
                for key in ["original", "file"]:
                    archive.write(artwork_root / art[key], f"artwork/{art[key]}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=HERE)
    parser.add_argument("--font-dir", type=Path, default=Path("C:/Windows/Fonts"))
    args = parser.parse_args()
    output = args.output.resolve()
    manifest = json.loads((output / "render-manifest.json").read_text(encoding="utf-8"))
    register_fonts(args.font_dir)
    print_cards(output, manifest)
    name_guide(output, manifest)
    package_templates(output, manifest)
    print("Created 2-page A4 print sheet, 12-page name guide and editable SVG package.")


if __name__ == "__main__":
    main()
