#!/usr/bin/env python3
import argparse
import getpass
import io
import os
import shutil
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

API_BASE = "https://api.github.com"


def download_zipball(repo: str, ref: str, token: str) -> bytes:
    url = f"{API_BASE}/repos/{repo}/zipball/{ref}"
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "homelab-repo-sync",
        },
    )
    with urllib.request.urlopen(req, timeout=180) as resp:
        return resp.read()


def sync_into_folder(zip_bytes: bytes, dest_dir: Path, keep_names: set[str]) -> int:
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        members = zf.infolist()
        if not members:
            return 0

        # GitHub zipball má kořenovou složku typu "owner-repo-sha/"
        root_prefix = members[0].filename.split("/", 1)[0] + "/"

        # Smaž staré soubory/složky v cíli kromě chráněných (např. .git, downloads)
        for item in list(dest_dir.iterdir()):
            if item.name in keep_names:
                continue
            if item.is_dir():
                shutil.rmtree(item)
            else:
                item.unlink()

        copied = 0
        for member in members:
            if member.is_dir():
                continue
            rel_path = member.filename
            if rel_path.startswith(root_prefix):
                rel_path = rel_path[len(root_prefix):]
            if not rel_path:
                continue

            target = dest_dir / rel_path
            if target.parts and target.parts[len(dest_dir.parts)] in keep_names:
                continue

            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(member, "r") as src, target.open("wb") as dst:
                shutil.copyfileobj(src, dst)
            copied += 1

        return copied


def main() -> int:
    parser = argparse.ArgumentParser(description="Stáhne obsah repozitáře z GitHubu přímo do cílové složky.")
    parser.add_argument("--repo", default="markdagles-wq/homelab-devops-portfolio")
    parser.add_argument("--ref", default="main", help="Větev, tag nebo commit")
    parser.add_argument("--dest", default=".", help="Cílová složka (výchozí: aktuální repozitář)")
    parser.add_argument(
        "--keep",
        nargs="*",
        default=[".git", "downloads", "download_repo.py"],
        help="Názvy položek v cílové složce, které se nemají mazat",
    )
    args = parser.parse_args()

    owner = args.repo.split("/")[0] if "/" in args.repo else "markdagles-wq"
    username = (
        os.environ.get("GITHUB_USER")
        or input(f"GitHub username [{owner}]: ").strip()
        or owner
    )
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:
        token = getpass.getpass(f"Token pro {username}: ").strip()
    if not token:
        print("[CHYBA] Token nebyl zadán.")
        return 1

    dest_dir = Path(args.dest).resolve()
    dest_dir.mkdir(parents=True, exist_ok=True)

    print(f"[*] Stahuji '{args.repo}' ({args.ref}) do '{dest_dir}'...")
    try:
        zip_bytes = download_zipball(args.repo, args.ref, token)
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="ignore")
        print(f"[CHYBA] GitHub API vrátilo {e.code}: {detail}")
        return 1

    count = sync_into_folder(zip_bytes, dest_dir, set(args.keep))
    print(f"[OK] Synchronizováno {count} souborů přímo do {dest_dir}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
