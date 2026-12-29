#!/usr/bin/env bash
# Gets a fresh cloud environment ready: bun, packages, Eastern time, the
# Lumiverse source, the commit hooks, and a check that dist matches src.
# Only a missing bun stops it; every other step warns and carries on.

set -uo pipefail

note() { echo "$*"; }
warn() { echo "warn: $*" >&2; }

as_root() {
  if [ "$(id -u)" -eq 0 ]; then "$@"
  elif command -v sudo >/dev/null 2>&1; then sudo "$@"
  else warn "root needed for: $*"; return 1
  fi
}

# These answer 403 from a sandbox, and apt stops at a source it cannot reach.
as_root rm -f \
  /etc/apt/sources.list.d/*deadsnakes* \
  /etc/apt/sources.list.d/*ondrej* \
  /etc/apt/sources.list.d/*launchpad* || true

if ! command -v git >/dev/null 2>&1; then
  as_root apt-get update || warn "apt-get update failed, carrying on"
  as_root apt-get install -y git || warn "could not install git"
fi

if ! command -v bun >/dev/null 2>&1; then
  note "Installing bun..."
  # The same version as .github/workflows/checks.yml.
  npm install -g bun@1.4.5 || curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.5" || true

  # Either installer can put bun outside the session's PATH.
  for candidate in "${HOME:-/root}/.bun/bin/bun" "$(npm prefix -g 2>/dev/null)/bin/bun"; do
    if [ -x "$candidate" ] && ! command -v bun >/dev/null 2>&1; then
      as_root ln -sf "$candidate" /usr/local/bin/bun || true
    fi
  done
fi

if ! command -v bun >/dev/null 2>&1; then
  warn "bun is not installed and could not be."
  warn "registry.npmjs.org or bun.sh has to be reachable from here."
  exit 1
fi

if [ -f package.json ]; then
  bun install || warn "bun install did not finish; 'bun run check' will say what is missing"
else
  warn "no package.json in $PWD, so nothing was installed."
  warn "this script expects to run from the repo root."
fi

# The browser checks need Playwright and a browser, and skip without them.
if [ -f test/ui.mjs ]; then
  if bun -e 'import("playwright").then(()=>process.exit(0)).catch(()=>process.exit(1))' 2>/dev/null; then
    found=""
    if [ -n "${CHROMIUM_PATH:-}" ] && [ -x "${CHROMIUM_PATH}" ]; then
      found="$CHROMIUM_PATH"
    elif [ -n "${PLAYWRIGHT_BROWSERS_PATH:-}" ]; then
      found="$(find "$PLAYWRIGHT_BROWSERS_PATH" -maxdepth 3 -type f \
        \( -name chrome -o -name 'Chromium' -o -name 'chrome.exe' \) 2>/dev/null | head -1)"
    fi
    if [ -n "$found" ]; then
      note "Browser checks: ready, using $found"
    else
      note "Browser checks: playwright is here but no browser is."
      note "  bunx playwright install chromium"
    fi
  else
    note "Browser checks: playwright is not installed, so 'bun run test:ui' will skip them."
    note "  bun add -d playwright && bunx playwright install chromium"
  fi
fi

# Commits take their time from TZ, and this project uses US Eastern.
if [ -z "${TZ:-}" ]; then
  for rc in "${HOME:-/root}/.bashrc" "${HOME:-/root}/.profile"; do
    if [ -f "$rc" ] || [ "$rc" = "${HOME:-/root}/.bashrc" ]; then
      grep -q 'export TZ=America/New_York' "$rc" 2>/dev/null || \
        printf '\n# Commits and dates on this project are US Eastern.\nexport TZ=America/New_York\n' >> "$rc"
    fi
  done
  note "Time zone: shells will use America/New_York. Set TZ=America/New_York in the environment's variables to cover every process."
fi

# Lumiverse's source, for checks against the host's own code.
lumi="${LUMIVERSE_SRC:-${HOME:-/root}/lumiverse-src}"
if [ ! -d "$lumi/.git" ]; then
  if git clone -q --depth 1 --branch staging https://github.com/prolix-oc/Lumiverse "$lumi" 2>/dev/null; then
    note "Lumiverse source: cloned to $lumi"
  else
    warn "could not clone the Lumiverse source to $lumi; checks against the host's code will need it cloned by hand"
  fi
else
  # A clone made by something else can be on main. --detach moves no branch in it.
  depth=""
  git -C "$lumi" rev-parse -q --verify refs/remotes/origin/staging >/dev/null || depth="--depth=1"
  if git -C "$lumi" fetch -q $depth origin +refs/heads/staging:refs/remotes/origin/staging 2>/dev/null &&
     git -C "$lumi" checkout -q --detach origin/staging 2>/dev/null; then
    note "Lumiverse source: staging, updated in $lumi"
  else
    warn "$lumi could not be moved to the newest staging, so it may be old or on another branch"
  fi
fi

# The hooks stop a commit that holds something personal.
if git rev-parse --git-dir >/dev/null 2>&1; then
  git config core.hooksPath .githooks && note "Privacy check: runs before every commit"
fi

if command -v git >/dev/null 2>&1 && git rev-parse --git-dir >/dev/null 2>&1; then
  branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null)"
  if [ "$branch" != "testing" ]; then
    warn "on branch '$branch'. Work happens on testing: git checkout testing"
  fi
fi

# Built into a scratch folder and compared, so nothing here changes.
if [ -f tsconfig.frontend.json ] && [ -d dist ] && [ -d node_modules/typescript ]; then
  scratch="$(mktemp -d)"
  if bunx tsc -p tsconfig.frontend.json --noEmit false --rootDir src --outDir "$scratch" >/dev/null 2>&1 &&
     bunx tsc -p tsconfig.backend.json --noEmit false --rootDir src --outDir "$scratch" >/dev/null 2>&1; then
    stale=""
    for f in "$scratch"/*.js; do
      cmp -s "$f" "dist/$(basename "$f")" || stale="$stale $(basename "$f")"
    done
    if [ -n "$stale" ]; then
      warn "dist does not match src ($stale ). Run 'bun run build' and commit both."
    else
      note "dist: matches src."
    fi
  else
    warn "src did not build; 'bun run check' will say why."
  fi
  rm -rf "$scratch"
fi

note "Browser checks: 'bun run test:ui' runs them all, 'bun run test:ui:only \"name\"' runs the sections whose title holds that name."

note "Setup complete. bun $(bun --version)."
