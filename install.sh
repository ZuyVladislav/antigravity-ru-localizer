#!/usr/bin/env bash
set -euo pipefail

REPO="ZuyVladislav/antigravity-ru-localizer"
ACTION="install"
RESOURCES=""
TAG=""

die() {
  printf 'Ошибка: %s\n' "$*" >&2
  exit 1
}

usage() {
  cat <<'EOF'
Установщик русификатора Google Antigravity для macOS и Linux в одну команду.

Использование через curl:
  Установка:
    curl -fsSL https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.sh | bash

  Откат:
    curl -fsSL https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.sh | bash -s -- restore

  Проверка / инспекция:
    curl -fsSL https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.sh | bash -s -- verify
    curl -fsSL https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.sh | bash -s -- inspect

Дополнительные флаги:
  --resources=/absolute/path   явный путь к папке resources / Resources
  --tag=vX.Y.Z-rN              установить конкретный выпуск вместо последнего
  --help, -h                   показать эту справку
EOF
}

PASS_ARGS=()
for argument in "$@"; do
  case "$argument" in
    install|inspect|verify|restore)
      ACTION=$argument
      ;;
    --resources=*)
      RESOURCES=${argument#--resources=}
      ;;
    --tag=*)
      TAG=${argument#--tag=}
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      die "неизвестный аргумент: $argument (используйте --help)"
      ;;
  esac
done

PASS_ARGS+=("$ACTION")
if [[ -n "$RESOURCES" ]]; then
  PASS_ARGS+=("--resources=$RESOURCES")
fi

# Если скрипт запущен локально из распакованного архива — работаем офлайн без сети.
SCRIPT_SOURCE="${BASH_SOURCE[0]:-}"
if [[ -n "$SCRIPT_SOURCE" && -f "$SCRIPT_SOURCE" ]]; then
  LOCAL_DIR=$(CDPATH= cd -- "$(dirname -- "$SCRIPT_SOURCE")" && pwd)
  if [[ -f "$LOCAL_DIR/scripts/install-unix.sh" && -f "$LOCAL_DIR/localize-antigravity-ru.js" && -f "$LOCAL_DIR/package.json" ]]; then
    exec bash "$LOCAL_DIR/scripts/install-unix.sh" "${PASS_ARGS[@]}"
  fi
fi

case "$(uname -s)" in
  Linux)
    STATE_ROOT="${XDG_STATE_HOME:-$HOME/.local/state}/antigravity-ru-localizer"
    ;;
  Darwin)
    STATE_ROOT="$HOME/Library/Application Support/Antigravity RU Localizer"
    ;;
  *)
    die "этот установщик предназначен для Linux и macOS (для Windows используйте install.ps1)"
    ;;
esac

command -v curl >/dev/null 2>&1 || die "не найден curl"
command -v tar >/dev/null 2>&1 || die "не найден tar"
command -v node >/dev/null 2>&1 || die "не найден Node.js 22.12–22.x (установите Node.js 22 LTS и повторите команду)"

NODE_BIN=$(command -v node)
"$NODE_BIN" -e 'const [major,minor]=process.versions.node.split(".").map(Number); if (major !== 22 || minor < 12) process.exit(1)' \
  || die "нужен Node.js версии 22.12–22.x; найдена версия $(node --version)"

if [[ -n "$TAG" ]]; then
  [[ "$TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+-r[1-9][0-9]*$ ]] || die "неверный формат тега: $TAG"
  API_URL="https://api.github.com/repos/$REPO/releases/tags/$TAG"
else
  API_URL="https://api.github.com/repos/$REPO/releases/latest"
fi

printf 'Получаю данные последнего выпуска %s...\n' "$REPO"
RELEASE_JSON=$(curl -fsSL -H "Accept: application/vnd.github+json" -H "User-Agent: antigravity-ru-localizer-installer" "$API_URL")

PARSED=$(printf '%s' "$RELEASE_JSON" | "$NODE_BIN" -e '
const fs = require("fs");
const repo = process.argv[1];
const data = JSON.parse(fs.readFileSync(0, "utf8"));
const tag = String(data.tag_name || "");
if (!/^v[0-9]+\.[0-9]+\.[0-9]+-r[1-9][0-9]*$/.test(tag)) {
  console.error("Unexpected release tag: " + tag);
  process.exit(1);
}
const tarName = `antigravity-ru-localizer-${tag}.tar.gz`;
const assets = Array.isArray(data.assets) ? data.assets : [];
const tarAsset = assets.find(a => a && a.name === tarName);
const sumsAsset = assets.find(a => a && a.name === "SHA256SUMS.txt");
if (!tarAsset || !sumsAsset) {
  console.error("Release is missing required tar.gz or SHA256SUMS.txt");
  process.exit(1);
}
const prefix = `https://github.com/${repo}/releases/download/`;
const tarUrl = String(tarAsset.browser_download_url || "");
const sumsUrl = String(sumsAsset.browser_download_url || "");
if (!tarUrl.startsWith(prefix) || !sumsUrl.startsWith(prefix)) {
  console.error("Unexpected asset download URL");
  process.exit(1);
}
console.log([tag, tarName, tarUrl, sumsUrl].join("\t"));
' "$REPO") || die "не удалось разобрать метаданные выпуска GitHub"

IFS=$'\t' read -r RELEASE_TAG TAR_NAME TAR_URL SUMS_URL <<< "$PARSED"

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/antigravity-ru-dl.XXXXXX")
cleanup() { rm -rf "$TMP_DIR"; }
trap cleanup EXIT

SUMS_PATH="$TMP_DIR/SHA256SUMS.txt"
TAR_PATH="$TMP_DIR/$TAR_NAME"

printf 'Скачиваю контрольные суммы для %s...\n' "$RELEASE_TAG"
curl -fsSL "$SUMS_URL" -o "$SUMS_PATH"

EXPECTED_SHA=$("$NODE_BIN" -e '
const fs = require("fs");
const [sumsPath, fileName] = process.argv.slice(1);
for (const line of fs.readFileSync(sumsPath, "utf8").split(/\r?\n/)) {
  const m = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(line);
  if (m && m[2].trim() === fileName) {
    process.stdout.write(m[1].toLowerCase());
    process.exit(0);
  }
}
process.exit(1);
' "$SUMS_PATH" "$TAR_NAME") || die "в SHA256SUMS.txt не найдена запись для $TAR_NAME"

RELEASE_DIR="$STATE_ROOT/releases/$RELEASE_TAG"
MARKER_PATH="$RELEASE_DIR/.verified-sha256"

if [[ -f "$MARKER_PATH" && -f "$RELEASE_DIR/scripts/install-unix.sh" && "$(cat "$MARKER_PATH")" = "$EXPECTED_SHA" ]]; then
  printf 'Использую проверенный локальный кэш выпуска %s.\n' "$RELEASE_TAG"
else
  printf 'Скачиваю %s...\n' "$TAR_NAME"
  curl -fsSL "$TAR_URL" -o "$TAR_PATH"

  ACTUAL_SHA=$("$NODE_BIN" -e '
const crypto = require("crypto");
const fs = require("fs");
const hash = crypto.createHash("sha256").update(fs.readFileSync(process.argv[1])).digest("hex");
process.stdout.write(hash);
' "$TAR_PATH")

  if [[ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]]; then
    die "контрольная сумма SHA-256 не совпала (ожидалось $EXPECTED_SHA, получено $ACTUAL_SHA)"
  fi
  printf 'SHA-256 проверен: %s\n' "$ACTUAL_SHA"

  EXTRACT_DIR="$TMP_DIR/extracted"
  mkdir -p "$EXTRACT_DIR" "$STATE_ROOT/releases"
  tar -xzf "$TAR_PATH" -C "$EXTRACT_DIR"
  rm -rf "$RELEASE_DIR"
  mv "$EXTRACT_DIR" "$RELEASE_DIR"
  printf '%s' "$ACTUAL_SHA" > "$MARKER_PATH"
  chmod +x "$RELEASE_DIR/scripts/install-unix.sh" "$RELEASE_DIR/scripts/install-linux.sh" "$RELEASE_DIR/scripts/install-macos.command" 2>/dev/null || true
fi

exec bash "$RELEASE_DIR/scripts/install-unix.sh" "${PASS_ARGS[@]}"
