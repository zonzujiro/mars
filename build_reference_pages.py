"""Publish the supplied rulebook and encyclopedia as navigable HTML."""

from html import escape
from pathlib import Path
from shutil import copyfile

from docx import Document
import pdfplumber
from pypdf import PdfReader


ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
SOURCES = Path.home() / "Downloads" / "38833FF26BA1D.UnigramPreview_g9c9v27vpyspw!App"
RULES = SOURCES / "Проєкт_МАРС_ _механіки_та_правила_13.docx"
ENCYCLOPEDIA = SOURCES / "М.А.Р.С.   Енциклопедія Сектора (1).pdf"


def document_page(slug, title, subtitle, intro, sections, source, artwork=""):
    """Use the same reading layout for both reference works."""
    nav = "".join(
        f'<li><a href="#section-{i}">{escape(heading)}</a></li>'
        for i, (heading, _) in enumerate(sections, 1)
    )
    body = "\n".join(
        f'<section id="section-{i}"><h2>{escape(heading)}</h2>{"".join(blocks)}</section>'
        for i, (heading, blocks) in enumerate(sections, 1)
    )
    banner = ('    <img class="reference-banner" src="./assets/rules-banner.webp" '
              'width="1600" height="533" alt="">\n') if slug == "rules" else ""
    header_class = "reference-head reference-head-banner" if banner else "reference-head"
    title_attribute = ' class="visually-hidden"' if banner else ""
    html = f"""<!doctype html>
<html lang="uk">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#171812">
  <meta name="description" content="{escape(title)} — М.А.Р.С.">
  <title>{escape(title)} · М.А.Р.С.</title>
  <link rel="icon" href="./favicon.ico" sizes="16x16 32x32 48x48 64x64">
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  <a class="skip" href="#reference">До основного вмісту</a>
  <header class="top">
    <a class="brand" href="./"><span class="brand-mark" aria-hidden="true">▥</span> М.А.Р.С.</a>
    <nav aria-label="Розділи сайту">
      <a href="./games.html">Ігри</a><a href="./#factions">Фракції</a><a href="./#map">Мапа</a><a href="./#artifacts">Артефакти</a>
      <a href="./rules.html"{' aria-current="page"' if slug == "rules" else ""}>Правила</a>
      <a href="./encyclopedia.html"{' aria-current="page"' if slug == "encyclopedia" else ""}>Енциклопедія</a>
    </nav>
  </header>
  <main id="reference" class="wrap reference">
{banner}    <div class="{header_class}">
      <div><p class="kicker">{escape(subtitle)}</p><h1{title_attribute}>{escape(title)}</h1>{intro}
      <a class="button" href="./assets/{source[0]}" download>Завантажити оригінал · {source[1]}</a></div>
      {artwork}
    </div>
    <div class="reading-layout">
      <aside><nav aria-label="Зміст документа" class="contents"><h2>Зміст</h2><ul>{nav}</ul></nav></aside>
      <article class="reference-body">{body}</article>
    </div>
  </main>
  <footer><div class="wrap utility-row"><a class="brand" href="./">М.А.Р.С.</a><a href="#reference">До початку сторінки</a></div></footer>
</body>
</html>
"""
    (DIST / f"{slug}.html").write_text(html, encoding="utf-8")


def rules_page():
    doc = Document(RULES)
    sections = []
    intro = []
    for p in doc.paragraphs:
        value = p.text.strip()
        if not value:
            continue
        if p.style.name == "Heading 1":
            sections.append((value, []))
        elif sections:
            tag = "h3" if p.style.name == "Heading 2" else "p"
            sections[-1][1].append(f"<{tag}>{escape(value)}</{tag}>")
        else:
            intro.append(value)
    assert len(sections) == 12 and len(intro) == 3
    document_page("rules", "Правила гри", intro[0], f"<p>{escape(intro[1])}</p><p>{escape(intro[2])}</p>",
                  sections, ("mars-rules.docx", "DOCX"))


def join_text(value):
    return " ".join((value or "").split())


def encyclopedia_events():
    reader = PdfReader(ENCYCLOPEDIA)
    with pdfplumber.open(ENCYCLOPEDIA) as doc:
        for number, page in enumerate(doc.pages, 1):
            tables = page.find_tables()
            regions = [(table.bbox[1], table.bbox[3]) for table in tables]
            events = [(table.bbox[1], "table", table.extract()) for table in tables]
            for diagram in page.images:
                data = next(image.data for image in reader.pages[number - 1].images
                            if image.name.split(".")[0] == diagram["name"])
                name = f"archive-diagram-{number}.png"
                (DIST / "assets" / name).write_bytes(data)
                events.append((diagram["top"], "diagram", name))
            for line in page.extract_text_lines(return_chars=True):
                if any(top <= (line["top"] + line["bottom"]) / 2 < bottom for top, bottom in regions):
                    continue
                events.append((line["top"], "line", line))
            for _, kind, item in sorted(events, key=lambda event: event[0]):
                yield number, kind, item


def render_table(rows):
    headers, *body = rows
    head = "".join(f'<th scope="col">{escape(col)}</th>' for col in headers)
    table_rows = "".join("<tr>" + "".join(f"<td>{escape(col)}</td>" for col in row) + "</tr>" for row in body)
    return (f'<div class="table-wrap" tabindex="0" role="region" aria-label="{" · ".join(map(escape, headers))}">'
            f"<table><thead><tr>{head}</tr></thead><tbody>{table_rows}</tbody></table></div>")


def encyclopedia_page():
    sections = []
    pending = []
    mode = "p"
    previous = None
    source_title = ""
    table_rows = []

    def flush():
        nonlocal pending, table_rows
        if pending:
            if mode == "list":
                markup = "<ul>" + "".join(f"<li>{escape(value)}</li>" for value in pending) + "</ul>"
            else:
                markup = f"<{mode}>{escape(' '.join(pending))}</{mode}>"
            sections[-1][1].append(markup)
            pending = []
        if table_rows:
            sections[-1][1].append(render_table(table_rows))
            table_rows = []

    for page, kind, item in encyclopedia_events():
        if kind == "table":
            rows = [[join_text(value) for value in row] for row in item]
            if table_rows and rows[0] == table_rows[0]:
                for row in rows[1:]:
                    if not row[0]:
                        table_rows[-1] = [join_text(f"{before} {after}") for before, after in zip(table_rows[-1], row)]
                    else:
                        table_rows.append(row)
            else:
                flush()
                table_rows = rows
            previous = None
            continue
        if kind == "diagram":
            flush()
            sections[-1][1].append(f'<figure><img src="./assets/{escape(item)}" loading="lazy" decoding="async" '
                                   'alt="Схема відносин між чотирма фракціями Сектора"></figure>')
            previous = None
            continue

        value = join_text(item["text"])
        if not value:
            continue
        font = item["chars"][0]
        size = font["size"]
        if size >= 15:
            source_title = value
            continue
        if size >= 12.5:
            flush()
            sections.append((value, []))
        elif size >= 11.5:
            flush()
            sections[-1][1].append(f"<h3>{escape(value)}</h3>")
        elif value.startswith("•"):
            if mode != "list" or table_rows:
                flush()
            mode = "list"
            pending.append(value[1:].strip())
        elif pending and mode == "list" and item["x0"] > 98 and "Italic" not in font["fontname"]:
            pending[-1] = f"{pending[-1]} {value}"
        else:
            tag = "blockquote" if "Italic" in font["fontname"] else "p"
            gap = previous is None or (page == previous[0] and item["top"] - previous[1] > 17)
            if mode != tag or gap or table_rows:
                flush()
            mode = tag
            pending.append(value)
        previous = (page, item["top"])
    flush()
    assert len(sections) >= 12
    assert source_title
    copyfile(ENCYCLOPEDIA, DIST / "assets" / "mars-encyclopedia.pdf")
    document_page("encyclopedia", "Енциклопедія Сектора", "М.А.Р.С.", f"<p>{escape(source_title)}</p>",
                  sections, ("mars-encyclopedia.pdf", "PDF"),
                  '<img class="reference-cover" src="./assets/archive.webp" alt="Обкладинка енциклопедії Сектора">')


rules_page()
encyclopedia_page()
