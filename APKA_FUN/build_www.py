from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
WWW = ROOT / "www"
STATIC_SRC = ROOT / "static"
TEMPLATE_SRC = ROOT / "templates" / "index.html"


def main() -> None:
    (WWW / "static").mkdir(parents=True, exist_ok=True)
    shutil.copy2(STATIC_SRC / "app.js", WWW / "static" / "app.js")
    shutil.copy2(STATIC_SRC / "style.css", WWW / "static" / "style.css")

    html = TEMPLATE_SRC.read_text(encoding="utf-8")
    html = html.replace("{{ url_for('static', filename='style.css') }}", "./static/style.css")
    html = html.replace("{{ url_for('static', filename='app.js') }}", "./static/app.js")
    (WWW / "index.html").write_text(html, encoding="utf-8")
    print("OK: www/ je připravena.")


if __name__ == "__main__":
    main()
