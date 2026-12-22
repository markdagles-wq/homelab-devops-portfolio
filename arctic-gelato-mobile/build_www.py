
#!/usr/bin/env python3
from pathlib import Path
import shutil

SRC_DIR = Path(__file__).resolve().parent
WWW_DIR = SRC_DIR / "www"

EXCLUDE_NAMES = {
    "build_www.py",
    "www",
    "android",
    "node_modules",
    "__pycache__",
    ".git",
}


def main() -> None:
    if WWW_DIR.exists():
        shutil.rmtree(WWW_DIR)
    WWW_DIR.mkdir(parents=True, exist_ok=True)

    copied = 0
    for item in SRC_DIR.iterdir():
        if item.name in EXCLUDE_NAMES or item.name.startswith("."):
            continue
        target = WWW_DIR / item.name
        if item.is_dir():
            shutil.copytree(item, target)
        else:
            shutil.copy2(item, target)
        copied += 1

    print(f"[OK] Generated {WWW_DIR} with {copied} entries.")


if __name__ == "__main__":
    main()
