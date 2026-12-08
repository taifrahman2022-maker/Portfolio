# Md Taif Rahman Pranto

AI and Computer Engineering student at Tongmyong University in Busan, originally from Cumilla, Bangladesh.

**Portfolio site:** hosted on Render as a static site (see below).

## Projects

- **Friends And Family Funding**: a private web app that runs a family savings group: monthly dues, payments recorded by an accountant, an edit-proof ledger, investment voting, documents, Bangla and English.
  [Live app](https://faff-web.onrender.com)
- **INNOVEXA Smart Campus**: a team capstone for reporting campus maintenance issues, with text and image classification and department routing.
  [Live app](https://team-innovexa.onrender.com)

## Change the portfolio

```bash
python site/build.py          # builds the site into _site/
python -m http.server -d _site  # preview at http://localhost:8000
```

## Hosting on Render

The repo is private, so the site is hosted on Render (free static sites never sleep).
In Render: **New → Static Site**, pick this repo, then set:

- **Branch:** `main`
- **Build command:** `python3 site/build.py --out _site`
- **Publish directory:** `_site`

Every push to `main` rebuilds and publishes the site.

## What's in this repo

| Path | Contents |
|---|---|
| `site/content.py` | Everything the portfolio says: edit this to change the site |
| `site/build.py` | Python builder: turns `content.py` into the page (standard library only) |
| `site/assets/` | `scene.js` (the 3D night journey, in JavaScript), `style.css`, favicon |
| `innovexa/` | The INNOVEXA Smart Campus project (backend, frontend, docs, database) |
| `render.yaml` | Render deployment for INNOVEXA |

## Contact

taifrahman2022@gmail.com · [LinkedIn](https://www.linkedin.com/in/taif-rahman-751898335) · [GitHub](https://github.com/taifrahman2022-maker)
