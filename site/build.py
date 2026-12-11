"""Build the portfolio site.

Python writes the page from content.py; the 3D night scene stays in JavaScript
(assets/scene.js), because browsers only run JavaScript.
GitHub Pages builds and hosts it (.github/workflows/pages.yml).

    python site/build.py              # writes the finished site to _site/
    python site/build.py --out docs   # or to another folder

Uses the Python standard library, plus ReportLab for the CV (pip install reportlab).
"""
from __future__ import annotations

import argparse
import hashlib
import html
import re
import shutil
from pathlib import Path

import content as c

HERE = Path(__file__).resolve().parent


def esc(text: str) -> str:
    return html.escape(text, quote=True)


def rich(text: str) -> str:
    """Escape text, then turn *word* into the glowing italic <em>."""
    return re.sub(r"\*(.+?)\*", r"<em>\1</em>", esc(text))


def plain(text: str) -> str:
    return text.replace("*", "")


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", plain(text).lower()).strip("-")


def section(stop: int, body: str, *, id_: str | None = None, label: str | None = None, cls: str = "") -> str:
    attrs = f' id="{id_}"' if id_ else ""
    attrs += f' aria-labelledby="{label}"' if label else ""
    return f'<section class="stop{cls}" data-stop="{stop}"{attrs}>\n<div class="panel">\n{body}\n</div>\n</section>'


def portrait() -> str:
    if not c.PHOTO:
        return ""
    if not (HERE / c.PHOTO).exists():
        raise SystemExit(f"content.py points PHOTO at {c.PHOTO}, but that file isn't in site/.")
    return f"""<figure class="portrait">
<div class="halo" aria-hidden="true"></div>
<div class="portrait-cut"><img src="{esc(c.PHOTO)}" alt="Portrait of {esc(c.NAME)}" width="640" height="787" fetchpriority="high"></div>
</figure>"""


def big_name() -> str:
    """The name is the page's headline; the last word gets the glowing italic."""
    *first, last = c.NAME.split()
    return f'{esc(" ".join(first))} <em>{esc(last)}</em>'


def globe() -> str:
    if not c.GLOBE:
        return ""
    a, b = c.GLOBE["from"], c.GLOBE["to"]
    return f"""<figure class="globe" role="button" tabindex="0"
 data-from="{esc(a["place"])}" data-from-lat="{a["lat"]}" data-from-lon="{a["lon"]}"
 data-to="{esc(b["place"])}" data-to-lat="{b["lat"]}" data-to-lon="{b["lon"]}" data-to-note="{esc(b.get("note", ""))}"
 aria-label="Globe zooming to {esc(a["place"])}, where I grew up, then flying to {esc(b["place"])}. Press to play it again.">
<canvas></canvas>
<figcaption class="globe-play">Press to play the journey</figcaption>
</figure>"""


def intro() -> str:
    body = f"""<h1 class="big-name">{big_name()}</h1>
<p class="headline">{rich(c.INTRO["headline"])}</p>
<p class="sub">{esc(c.INTRO["sub"])}</p>
<p class="links intro-links"><a class="btn" href="#work">See my work</a><a class="btn btn-ghost" href="{esc(c.CV_FILE)}" download>Download my CV</a></p>
<p class="hint" aria-hidden="true"><span class="hint-line"></span>Scroll to travel</p>"""
    side = portrait() or globe()
    sec = section(0, body, id_="start", cls=" stop-intro" + (" has-side" if side else ""))
    return sec.replace("\n</div>\n</section>", "\n</div>\n" + side + "\n</section>", 1) if side else sec


def journey() -> str:
    j = c.JOURNEY
    body = f"""<p class="year" aria-hidden="true">{esc(j["year"])}</p>
<h2 id="journey-title">{rich(j["title"])}</h2>
<p>{esc(j["text"])}</p>"""
    return section(1, body, label="journey-title")


def project(stop: int, p: dict, first: bool) -> str:
    title_id = f'{p["id"]}-title'
    facts = "\n".join(f"<li>{esc(f)}</li>" for f in p["facts"])
    tags = "".join(f"<li>{esc(t)}</li>" for t in p["stack"])
    # A code link is shown only if content.py gives one.
    code = f'\n<a class="btn btn-ghost" href="{esc(p["code"])}">Read the code</a>' if p.get("code") else ""
    role = f'\n<p class="role">{esc(p["role"])}</p>' if p.get("role") else ""
    note = f'\n<p class="live-note">{esc(p["live_note"])}</p>' if p.get("live_note") else ""
    gallery = ""
    if p.get("gallery"):
        shots = "\n".join(
            f'<li><a href="assets/{esc(f)}.webp" data-caption="{esc(cap)}"><img src="assets/{esc(f)}-thumb.webp" alt="{esc(cap)}" loading="lazy"></a></li>'
            for f, cap in p["gallery"])
        gallery = f'\n<ul class="shots" aria-label="Screenshots of {esc(plain(p["title"]))}">\n{shots}\n</ul>'
    body = f"""<h2 id="{title_id}">{rich(p["title"])}</h2>
<p>{esc(p["text"])}</p>{role}
<ul class="facts">
{facts}
</ul>
<ul class="tags" aria-label="Built with">{tags}</ul>{gallery}
<p class="links">
<a class="btn" href="{esc(p["live"])}">Open the live app</a>{code}
</p>{note}"""
    return section(stop, body, id_="work" if first else None, label=title_id)


def numbers(stop: int) -> str:
    items = "\n".join(f"<div><dt>{esc(n)}</dt><dd>{esc(d)}</dd></div>" for n, d in c.NUMBERS["items"])
    body = f"""<h2 id="numbers-title">{rich(c.NUMBERS["title"])}</h2>
<dl class="numbers">
{items}
</dl>"""
    return section(stop, body, label="numbers-title").replace('class="panel"', 'class="panel panel-wide"', 1)


def skills(stop: int) -> str:
    items = "\n".join(f"<div><dt>{esc(k)}</dt><dd>{esc(v)}</dd></div>" for k, v in c.SKILLS["items"])
    body = f"""<h2 id="skills-title">{rich(c.SKILLS["title"])}</h2>
<dl class="skills">
{items}
</dl>"""
    return section(stop, body, id_="skills", label="skills-title")


def gmail_url() -> str:
    """A Gmail 'new message' link: opens the Gmail app on phones that have it, Gmail on the web otherwise."""
    return "https://mail.google.com/mail/?view=cm&fs=1&to=" + c.EMAIL


def contact(stop: int) -> str:
    github = f'\n<a class="btn btn-ghost" href="{esc(c.GITHUB)}">GitHub</a>' if c.GITHUB else ""
    body = f"""<h2 id="contact-title">{rich(c.CONTACT["title"])}</h2>
<p>{esc(c.CONTACT["text"])}</p>
<p class="email"><a href="{esc(gmail_url())}" target="_blank" rel="noopener" data-email="{esc(c.EMAIL)}">{esc(c.EMAIL)}</a></p>
<p class="email-alt">Opens Gmail. <a href="mailto:{esc(c.EMAIL)}">Use another mail app</a></p>
<p class="links">
<a class="btn" href="{esc(c.CV_FILE)}" download>Download my CV</a>
<a class="btn btn-ghost" href="{esc(c.LINKEDIN)}">LinkedIn</a>{github}
</p>
<p class="foot">{esc(c.NAME)}, Busan</p>"""
    return section(stop, body, id_="contact", label="contact-title", cls=" stop-end")


def page() -> str:
    stops = [intro(), journey()]
    stops += [project(len(stops) + i, p, i == 0) for i, p in enumerate(c.PROJECTS)]
    stops += [numbers(len(stops)), skills(len(stops) + 1), contact(len(stops) + 2)]
    main = "\n\n".join(stops)
    globe_scripts = ('<script src="assets/globe-data.js"></script>\n<script src="assets/globe.js"></script>\n'
                     if c.GLOBE and not c.PHOTO else "")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(c.TITLE)}</title>
<meta name="description" content="{esc(c.DESCRIPTION)}">
<meta property="og:title" content="{esc(c.NAME)}">
<meta property="og:description" content="{esc(plain(c.INTRO["sub"]))}">
<meta name="theme-color" content="#05080d">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Manrope:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<canvas id="scene" aria-hidden="true"></canvas>
<div class="vignette" aria-hidden="true"></div>
<a class="skip" href="#work">Skip to projects</a>

<header class="top">
<a class="mark" href="#start" aria-label="Back to the start">{esc(c.NAME.split()[1][0])}<span>.</span></a>
<p class="busan-clock" id="busan-clock" title="The sky on this page follows the real time in Busan"><span class="clock-dot" aria-hidden="true"></span><span class="clock-time"></span><span class="clock-phase"></span></p>
<nav aria-label="Sections">
<a href="#work">Work</a>
<a href="#skills">Skills</a>
<a href="#contact">Contact</a>
</nav>
<div class="progress" aria-hidden="true"><span id="progress-bar"></span></div>
</header>

<main>
{main}
</main>

<dialog class="lightbox" aria-label="Screenshot"><figure><img alt=""><figcaption></figcaption></figure>
<button class="lb-prev" type="button" aria-label="Previous screenshot">‹</button><button class="lb-next" type="button" aria-label="Next screenshot">›</button>
<button class="lb-close" type="button" aria-label="Close">×</button></dialog>
<script src="assets/gallery.js"></script>
<script src="assets/sky.js"></script>
{globe_scripts}<script src="assets/scene.js"></script>
</body>
</html>
"""


def bust_cache(doc: str) -> str:
    """Add ?v=<hash> to asset links so browsers fetch new files after every change,
    instead of mixing a fresh page with an old cached script."""
    def stamp(m: re.Match) -> str:
        path = HERE / m.group(2)
        if m.group(2) == c.CV_FILE:
            return m.group(0)
        digest = hashlib.sha1(path.read_bytes()).hexdigest()[:8] if path.exists() else "0"
        return f'{m.group(1)}{m.group(2)}?v={digest}"'
    return re.sub(r'((?:src|href)=")(assets/[^"?]+)"', stamp, doc)


def check(doc: str) -> None:
    """Catch mistakes in content.py before they go live."""
    count = doc.count('class="stop')
    if count != 7:
        raise SystemExit(f"The 3D scene expects 7 stops, but content.py makes {count}. Keep two projects.")
    for anchor in re.findall(r'href="#([\w-]+)"', doc):
        if f'id="{anchor}"' not in doc:
            raise SystemExit(f'Link to #{anchor} has nothing to jump to.')
    if doc.count("*"):
        raise SystemExit("An *asterisk* was left unmatched in content.py.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", default=str(HERE.parent / "_site"), help="folder to write the site to")
    out = Path(parser.parse_args().out)
    doc = bust_cache(page())
    check(doc)
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(HERE / "assets", out / "assets")
    from cv import build_cv
    build_cv(out / c.CV_FILE)
    (out / "index.html").write_text(doc, encoding="utf-8")
    (out / ".nojekyll").touch()
    print(f"Built {out / 'index.html'} ({len(doc):,} characters)")


if __name__ == "__main__":
    main()
