"""Write a one-page CV as a PDF from content.py, so the CV and the site always agree.

Called by build.py; needs ReportLab (`pip install reportlab`).
"""
from __future__ import annotations

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, ListFlowable, ListItem, Paragraph, SimpleDocTemplate, Spacer

import content as c

INK = colors.HexColor("#13212c")
SOFT = colors.HexColor("#4a5a66")
ACCENT = colors.HexColor("#1b4f7e")

NAME = ParagraphStyle("name", fontName="Helvetica-Bold", fontSize=22, leading=26, textColor=INK)
LINE = ParagraphStyle("line", fontName="Helvetica", fontSize=9.5, leading=13, textColor=SOFT)
HEAD = ParagraphStyle("head", fontName="Helvetica-Bold", fontSize=11, leading=14, textColor=ACCENT, spaceBefore=10, spaceAfter=3)
TITLE = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=10.5, leading=14, textColor=INK, spaceBefore=4)
BODY = ParagraphStyle("body", fontName="Helvetica", fontSize=9.5, leading=13, textColor=INK)


def plain(text: str) -> str:
    return text.replace("*", "")


def link(url: str, label: str | None = None) -> str:
    return f'<link href="{url}" color="#1b4f7e">{label or url.removeprefix("https://")}</link>'


def bullets(items: list[str]) -> ListFlowable:
    return ListFlowable(
        [ListItem(Paragraph(i, BODY), leftIndent=10, value="•") for i in items],
        bulletType="bullet", start="•", leftIndent=10, bulletFontSize=8, spaceBefore=1,
    )


def build_cv(path: Path) -> None:
    e = c.EDUCATION
    story = [
        Paragraph(c.NAME, NAME),
        Paragraph(f"AI and Computer Engineering student, {e['place']}", LINE),
        Paragraph(
            " | ".join([link(f"mailto:{c.EMAIL}", c.EMAIL), link(c.LINKEDIN, "LinkedIn"), link(c.SITE_URL, "Portfolio")]
                       + ([link(c.GITHUB, "GitHub")] if c.GITHUB else [])),
            LINE,
        ),
        Spacer(1, 4),
        HRFlowable(width="100%", thickness=0.8, color=ACCENT),
        Paragraph("Education", HEAD),
        Paragraph(f"<b>{e['school']}</b>, {e['place']}", BODY),
        Paragraph(f"{e['degree']}: {e['status']}, expected graduation {e['graduation']}", BODY),
        Paragraph("Projects", HEAD),
    ]
    for p in c.PROJECTS:
        links = [link(p["live"], "live app")] + ([link(p["code"], "code")] if p.get("code") else [])
        story.append(Paragraph(f"{plain(p['title'])} <font color='#4a5a66' size='9'>({', '.join(links)})</font>", TITLE))
        story.append(Paragraph(p["text"], BODY))
        items = ([p["role"]] if p.get("role") else []) + p["facts"]
        story.append(bullets(items))
        story.append(Paragraph(f"<font color='#4a5a66'>Built with: {', '.join(p['stack'])}</font>", BODY))
    story.append(Paragraph("Skills", HEAD))
    for k, v in c.SKILLS["items"]:
        if k == "Languages":
            continue
        story.append(Paragraph(f"<b>{k}:</b> {v}", BODY))
    story.append(Paragraph("Languages", HEAD))
    story.append(Paragraph(c.LANGUAGES, BODY))

    doc = SimpleDocTemplate(
        str(path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=14 * mm,
        title=f"{c.NAME} CV", author=c.NAME,
    )
    doc.build(story)
