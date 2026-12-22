#!/usr/bin/env python3
import argparse
import getpass
import json
import os
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

API_BASE = "https://api.github.com"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def api_get(url: str, token: str, accept: str = "application/vnd.github+json") -> bytes:
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": accept,
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "homelab-artifact-downloader",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def download_artifact_zip(url: str, token: str) -> bytes:
    opener = urllib.request.build_opener(NoRedirect())
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "homelab-artifact-downloader",
        },
    )
    try:
        with opener.open(req, timeout=60) as resp:
            return resp.read()
    except urllib.error.HTTPError as e:
        if e.code in (301, 302, 303, 307, 308):
            signed_url = e.headers.get("Location")
            if not signed_url:
                raise
            signed_req = urllib.request.Request(
                signed_url,
                headers={"User-Agent": "homelab-artifact-downloader"},
            )
            with urllib.request.urlopen(signed_req, timeout=120) as resp:
                return resp.read()
        raise


def main() -> int:
    parser = argparse.ArgumentParser(description="Stáhne poslední artefakty z GitHub Actions.")
    parser.add_argument("--repo", default="markdagles-wq/homelab-devops-portfolio")
    parser.add_argument("--out", default="downloads/artifacts")
    parser.add_argument("--name-contains", default="", help="Filtr názvu artefaktu, např. apk nebo gelato")
    parser.add_argument("--unzip", action="store_true", help="Rozbalí stažené ZIP archivy")
    args = parser.parse_args()

    default_owner = args.repo.split("/")[0] if "/" in args.repo else "markdagles-wq"
    username = (
        os.environ.get("GITHUB_USER")
        or input(f"GitHub username [{default_owner}]: ").strip()
        or default_owner
    )

    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:
        token = getpass.getpass(f"Token pro {username}: ").strip()
    if not token:
        print("[CHYBA] Token nebyl zadán.")
        return 1

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    url = f"{API_BASE}/repos/{args.repo}/actions/artifacts?per_page=30"
    try:
        data = json.loads(api_get(url, token).decode("utf-8"))
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="ignore")
        print(f"[CHYBA] GitHub API vrátilo {e.code} pro uživatele {username}: {detail}")
        return 1

    artifacts = [a for a in data.get("artifacts", []) if not a.get("expired")]
    if args.name_contains:
        needle = args.name_contains.lower()
        artifacts = [a for a in artifacts if needle in a.get("name", "").lower()]

    if not artifacts:
        print("[INFO] Žádné platné (neexpirované) artefakty neodpovídají filtru.")
        return 0

    for art in artifacts[:5]:
        name = art["name"]
        art_id = art["id"]
        zip_path = out_dir / f"{name}-{art_id}.zip"
        dl_url = f"{API_BASE}/repos/{args.repo}/actions/artifacts/{art_id}/zip"

        print(f"[*] Stahuji '{name}' (id={art_id})...")
        try:
            content = download_artifact_zip(dl_url, token)
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", errors="ignore")
            print(f"[CHYBA] Stažení '{name}' selhalo ({e.code}): {detail}")
            continue

        zip_path.write_bytes(content)
        print(f"[OK] Uloženo: {zip_path}")

        if args.unzip:
            extract_dir = out_dir / f"{name}-{art_id}"
            with zipfile.ZipFile(zip_path, "r") as zf:
                zf.extractall(extract_dir)
            print(f"[OK] Rozbaleno do: {extract_dir}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
