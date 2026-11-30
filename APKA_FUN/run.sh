#!/usr/bin/env bash
set -euo pipefail

APP_NAME="undersea-bubble-hunt"
IMAGE_NAME="undersea-bubble-hunt:local"
PORT="8000"
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cleanup() {
  echo ""
  echo "Zachycen signál ukončení – zastavuji a mažu kontejner $APP_NAME..."
  podman rm -f "$APP_NAME" >/dev/null 2>&1 || true
  echo "Kontejner $APP_NAME odstraněn."
  exit 0
}

run_common_flags() {
  echo \
    --name "$APP_NAME" \
    --memory=512m \
    --cpus=1.0 \
    -p "127.0.0.1:${PORT}:8000" \
    --tmpfs /run:rw,noexec,nosuid,size=16m \
    -v "${PROJECT_DIR}:/app:Z" \
    -w /app
}

prepare_www() {
  python3 "${PROJECT_DIR}/build_www.py"
}

start_mode() {
  local mode="$1"
  prepare_www

  if [[ ! -f "${PROJECT_DIR}/requirements.txt" ]]; then
    echo "flask>=3.0.0" > "${PROJECT_DIR}/requirements.txt"
  fi

  podman build -t "$IMAGE_NAME" -f "${PROJECT_DIR}/Dockerfile" "$PROJECT_DIR"
  podman rm -f "$APP_NAME" >/dev/null 2>&1 || true

  if [[ "$mode" == "dev" ]]; then
    trap cleanup INT TERM
    # shellcheck disable=SC2046
    podman run --rm $(run_common_flags) "$IMAGE_NAME" &
    PODMAN_PID=$!
    echo "Spuštěno [1 - TEST / DEV]: http://127.0.0.1:${PORT} (ukončení a smazání: Ctrl+C)"
    wait "$PODMAN_PID" || true
    cleanup
  elif [[ "$mode" == "prod" ]]; then
    # shellcheck disable=SC2046
    podman run -d --restart=always $(run_common_flags) "$IMAGE_NAME" >/dev/null
    echo "Spuštěno [2 - TRVALÝ / PROD]: http://127.0.0.1:${PORT}"
  else
    echo "Neplatný režim: $mode" >&2
    exit 1
  fi
}

show_menu() {
  echo ""
  echo "=== Undersea Bubble Hunt – volba režimu ==="
  echo "  1) Testovací běh v Podmanu (smaže se při Ctrl+C)"
  echo "  2) Trvalý běh na pozadí v Podmanu"
  echo "  3) Jen vygenerovat složku www/ pro sestavení .apk"
  echo "  0) Ukončit bez sestavení a spuštění"
  echo ""
  read -r -p "Vyber možnost [1/2/3/0]: " choice

  case "$choice" in
    1) start_mode "dev" ;;
    2) start_mode "prod" ;;
    3) prepare_www ;;
    0) echo "Ukončeno."; exit 0 ;;
    *) echo "Neplatná volba: '$choice'." >&2; exit 1 ;;
  esac
}

cmd="${1:-menu}"
case "$cmd" in
  menu) show_menu ;;
  up) start_mode "${2:-dev}" ;;
  www) prepare_www ;;
  down) podman rm -f "$APP_NAME" >/dev/null 2>&1 || true; echo "Kontejner $APP_NAME zastaven a odstraněn." ;;
  logs) podman logs -f "$APP_NAME" ;;
  status) podman ps -a --filter "name=$APP_NAME" ;;
  *) echo "Použití: $0 {menu|up [dev|prod]|www|down|logs|status}" >&2; exit 1 ;;
esac
