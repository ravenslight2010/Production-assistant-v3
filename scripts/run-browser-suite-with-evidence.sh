#!/usr/bin/env bash
set -euo pipefail

engine="${1:-}"
case "$engine" in
  chromium|webkit|firefox) ;;
  *)
    echo "Usage: $0 chromium|webkit|firefox" >&2
    exit 2
    ;;
esac

evidence_dir="test-results/browser-failure/${engine}"
log_path="${evidence_dir}/test.log"
temp_screenshots_dir="${V3_BROWSER_TEMP_SCREENSHOTS_DIR:-/tmp}"
browser_test_script="test:browser"

# WebKit tests share a constrained hosted macOS runner; avoid competing file workers.
if [[ "$engine" == "webkit" ]]; then
  browser_test_script="test:browser:webkit"
fi

rm -rf "$evidence_dir" test-results/qc-visual
find "$temp_screenshots_dir" -maxdepth 1 -type f -name 'v3-*.png' -delete
mkdir -p "$evidence_dir"

set +e
set -o pipefail
BROWSER="$engine" \
  BROWSER_ENGINE="$engine" \
  V3_BROWSER_FAILURE_EVIDENCE_DIR="$evidence_dir" \
  pnpm "$browser_test_script" 2>&1 | tee "$log_path"
test_status="${PIPESTATUS[0]}"
set -e

if (( test_status != 0 )); then
  staging_dir="$(mktemp -d "${evidence_dir}.collecting.XXXXXX")"
  cp "$log_path" "$staging_dir/test.log"

  if [[ -d "${evidence_dir}/traces" ]]; then
    while IFS= read -r -d '' trace; do
      mkdir -p "${staging_dir}/traces"
      cp "$trace" "${staging_dir}/traces/"
    done < <(find "${evidence_dir}/traces" -type f -name '*.zip' -print0)
  fi

  if [[ "$engine" == "chromium" && -d test-results/qc-visual ]]; then
    while IFS= read -r -d '' screenshot; do
      relative_path="${screenshot#test-results/qc-visual/}"
      destination="${staging_dir}/screenshots/qc-visual/${relative_path}"
      mkdir -p "$(dirname "$destination")"
      cp "$screenshot" "$destination"
    done < <(
      find test-results/qc-visual -type f \
        \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.webp' \) \
        -print0
    )
  fi

  while IFS= read -r -d '' screenshot; do
    mkdir -p "${staging_dir}/screenshots"
    cp "$screenshot" "${staging_dir}/screenshots/"
  done < <(
    find "$temp_screenshots_dir" -maxdepth 1 -type f -name 'v3-*.png' -print0
  )

  rm -rf "$evidence_dir"
  mv "$staging_dir" "$evidence_dir"
else
  rm -rf "$evidence_dir"
fi

find "$temp_screenshots_dir" -maxdepth 1 -type f -name 'v3-*.png' -delete
rm -rf test-results/qc-visual
exit "$test_status"
