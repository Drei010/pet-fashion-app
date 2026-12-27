#!/bin/sh
# Run once per clone from the project root with Graphify on PATH.
set -eu

if git config --get core.hooksPath >/dev/null; then
  echo "Custom core.hooksPath detected. Leaving the existing hook manager in control." >&2
  exit 1
fi

hook=$(git rev-parse --git-path hooks/post-commit)
# Generate Graphify's native hook without installing its checkout hook or merge driver here.
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
git init --quiet --template= "$scratch"
(cd "$scratch" && graphify hook install >/dev/null)
generated="$scratch/.git/hooks/post-commit"
if [ -e "$hook" ] || [ -L "$hook" ]; then
  if [ -x "$hook" ] && cmp -s "$generated" "$hook"; then
    echo "Graphify post-commit hook is already installed."
    exit 0
  fi
  echo "Leaving existing $hook untouched." >&2
  exit 1
fi

mkdir -p "$(dirname "$hook")"
install -m 755 "$generated" "$hook"
graphify hook status
