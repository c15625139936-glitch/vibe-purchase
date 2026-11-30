#!/usr/bin/env bash
# 把某一阶段的 Trae 提示词复制到剪贴板。
# 用法：./trae-prompt.sh 01
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "用法: ./trae-prompt.sh <阶段号，如 00/01/.../17>"
  echo
  echo "可用阶段："
  find docs/trae-prompts -maxdepth 1 -name 'S*.md' -print | sort | sed 's#docs/trae-prompts/#  #'
  exit 0
fi

STAGE="${1:-}"
STAGE="${STAGE#0}"
if [[ -z "${STAGE}" ]]; then STAGE="0"; fi
if [[ ${#STAGE} -eq 1 ]]; then STAGE="0${STAGE}"; fi
FILE="$(find docs/trae-prompts -maxdepth 1 -name "S${STAGE}-*.md" -print | sort | head -1)"

if [[ -z "${FILE}" ]]; then
  echo "✗ 找不到阶段 S${STAGE} 的提示词"
  exit 1
fi

if command -v pbcopy >/dev/null 2>&1; then
  pbcopy < "${FILE}"
  echo "✓ 已复制到剪贴板：${FILE}"
elif command -v clip >/dev/null 2>&1; then
  clip < "${FILE}"
  echo "✓ 已复制到剪贴板：${FILE}"
elif command -v wl-copy >/dev/null 2>&1; then
  wl-copy < "${FILE}"
  echo "✓ 已复制到剪贴板：${FILE}"
elif command -v xclip >/dev/null 2>&1; then
  xclip -selection clipboard < "${FILE}"
  echo "✓ 已复制到剪贴板：${FILE}"
else
  echo "未找到剪贴板工具，下面是提示词，请手动复制："
  echo "-----"
  cat "${FILE}"
  echo "-----"
fi
