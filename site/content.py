"""Everything the portfolio says, in one place.

Edit this file to change the site, then run `python site/build.py`.
Wrap a word in *asterisks* to show it in the glowing italic style, e.g. "Cumilla to *Busan*".
Each stop is one screen on the night journey; the 3D scene (assets/scene.js) has an object
waiting at each stop, so keep seven stops in this order.
"""

NAME = "Md Taif Rahman Pranto"
EMAIL = "taifrahman2022@gmail.com"
LINKEDIN = "https://www.linkedin.com/in/taif-rahman-751898335"
GITHUB = "https://github.com/taifrahman2022-maker"

# The opening globe zooms to "from", then flies to "to". Set GLOBE = None to turn it off.
GLOBE = {
    "from": {"place": "Cumilla", "lat": 23.46, "lon": 91.18},
    "to": {"place": "Busan", "lat": 35.18, "lon": 129.08, "note": "home since 2024"},
}

# Your cut-out photo in site/assets/ (transparent background). Set to "" to hide it.
PHOTO = ""

TITLE = f"{NAME} | AI and Computer Engineering student"
DESCRIPTION = (
    f"{NAME}, AI and Computer Engineering student at Tongmyong University in Busan. "
    "A night journey from Cumilla to Busan through the apps I've built."
)

INTRO = {
    "headline": "I build web apps that real people *use.*",
    "sub": "AI and Computer Engineering student at Tongmyong University, Busan.",
}

JOURNEY = {
    "year": "2024",
    "title": "Cumilla to *Busan*",
    "text": (
        "I grew up in Cumilla, Bangladesh. In 2024 I crossed the sea to Busan to study AI and "
        "Computer Engineering at Tongmyong University, and I've been building ever since."
    ),
}

PROJECTS = [
    {
        "id": "faff",
        "title": "Friends And Family *Funding*",
        "text": (
            "A private web app that runs my family's savings group in Bangladesh. Members pay a "
            "monthly share in taka, one accountant records every payment, and the group votes "
            "together on where to invest."
        ),
        "facts": [
            "Edit-proof ledger: mistakes are fixed with a visible reversal",
            "Monthly dues, booster months and advance credit for each member",
            "Investment voting, document folders and a photo gallery",
            "Bangla and English, light and dark",
        ],
        "stack": ["Python", "Flask", "PostgreSQL", "React", "Tailwind", "Render"],
        "live": "https://faff-web.onrender.com",
        "code": "https://github.com/taifrahman2022-maker/Friends-And-Family-Funding",
    },
    {
        "id": "innovexa",
        "title": "INNOVEXA *Smart Campus*",
        "text": (
            "A team capstone for reporting maintenance problems around Tongmyong University. "
            "Students describe an issue or attach a photo; the system suggests a category, sends "
            "it to the right department and lets staff track the fix."
        ),
        "facts": [
            "Naive Bayes text classifier, written from scratch",
            "Photo category suggestions with a CLIP model on Hugging Face",
            "Safety checklist, department routing and private tracking codes",
        ],
        "stack": ["Python", "FastAPI", "PostgreSQL", "React", "Hugging Face", "Render"],
        "live": "https://team-innovexa.onrender.com",
        "code": "https://github.com/taifrahman2022-maker/Portfolio/tree/main/innovexa",
    },
]

NUMBERS = {
    "title": "By the *numbers*",
    "items": [
        ("2", "live apps, used by real people"),
        ("11", "members whose money my app keeps track of"),
        ("6", "issue categories INNOVEXA sorts reports into"),
        ("2", "languages in one app: Bangla and English"),
    ],
}

SKILLS = {
    "title": "What I *work with*",
    "items": [
        ("Programming", "Python, JavaScript, SQL"),
        ("Web", "React, Flask, FastAPI, Tailwind CSS, REST APIs"),
        ("AI and data", "Text classification, image models with Hugging Face, PostgreSQL"),
        ("Shipping", "Git and GitHub, automated tests, deploying on Render"),
    ],
}

CONTACT = {
    "title": "Let's build something *together.*",
    "text": "I'm open to internships, projects and study collaborations.",
}
