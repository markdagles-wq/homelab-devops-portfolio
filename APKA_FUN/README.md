# Undersea Bubble Hunt

Mini-hra **Undersea Bubble Hunt** s podmořskou tematikou a přechodem na celoobrazovkový režim po chycení zlaté rybky.

## Struktura složky

* `app.py`, `templates/`, `static/` – zdrojový kód a šablony aplikace
* `build_www.py` – sestavení statického balíčku do složky `www/`
* `www/` – vygenerovaná webová verze (využívá se i při balení do Android APK přes Capacitor a GitHub Actions)
* `Dockerfile`, `requirements.txt`, `run.sh` – spuštění a prostředí aplikace

## Spuštění a sestavení

* Lokální spuštění: `./run.sh` (nebo podle nastavení v `app.py` / `Dockerfile`)
* Generování statické verze `www`: `python3 build_www.py`
* Sestavení Android APK: běží přes workflow **Build Android APK** v GitHub Actions (artefakt `undersea-bubble-hunt-apk` obsahuje `app-debug.apk`)

## Poznámka k vývoji

Návrh rozhraní, mobilní responzivita a ladění sestavení vznikly ve spolupráci s AI asistentem.

---

# Undersea Bubble Hunt (English)

An underwater mini-game, **Undersea Bubble Hunt**, featuring a transition to a full-screen mode after catching the golden fish.

## Directory Structure

* `app.py`, `templates/`, `static/` – application source code and templates
* `build_www.py` – builds the static bundle into the `www/` directory
* `www/` – generated web bundle (also used when packaging into an Android APK via Capacitor and GitHub Actions)
* `Dockerfile`, `requirements.txt`, `run.sh` – application runtime and setup

## Running and Building

* Local run: `./run.sh` (or as configured in `app.py` / `Dockerfile`)
* Generate static `www` bundle: `python3 build_www.py`
* Android APK build: runs via the **Build Android APK** workflow in GitHub Actions (the `undersea-bubble-hunt-apk` artifact contains `app-debug.apk`)

## Development Note

UI design, mobile responsiveness, and build tuning were developed in collaboration with an AI assistant.
