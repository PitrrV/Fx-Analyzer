#!/usr/bin/env bash
# Stáhne ze všech obchodních dnů snímek data/analyzer_state.json z gitu (poslední commit do 06:00 UTC = ~07:00 Praha),
# tj. přesně to, co Analyzer ukazoval tehdy (žádný dnešní bias). Použití: extract_snapshots.sh <cílová_složka> [od] [do]
set -e; OUT=${1:?složka}; FROM=${2:-2026-11-16}; TO=${3:-2026-12-18}; mkdir -p "$OUT"
d=$FROM; while [[ ! "$d" > "$TO" ]]; do
  if [ "$(date -d "$d" +%u)" -lt 6 ]; then
    sha=$(gh api "repos/PitrrV/Fx-Analyzer/commits?path=data/analyzer_state.json&until=${d}T06:00:30Z&per_page=1" --jq '.[0].sha')
    [ -n "$sha" ] && [ "$sha" != null ] && gh api -H "Accept: application/vnd.github.raw" "repos/PitrrV/Fx-Analyzer/contents/data/analyzer_state.json?ref=$sha" > "$OUT/$d.json"
  fi; d=$(date -d "$d +1 day" +%F)
done
