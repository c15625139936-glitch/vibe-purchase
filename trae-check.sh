#!/usr/bin/env bash
# 按阶段跑验收命令。Trae 说“完成”不算，脚本全绿才算。
# 用法：./trae-check.sh 01  或  ./trae-check.sh all
set -euo pipefail

STAGE="${1:-all}"
if [[ "${STAGE}" =~ ^[0-9]+$ ]]; then
  STAGE="${STAGE#0}"
  if [[ -z "${STAGE}" ]]; then STAGE="0"; fi
  if [[ ${#STAGE} -eq 1 ]]; then STAGE="0${STAGE}"; fi
fi

step() {
  echo
  echo "▶ $*"
  "$@"
}

pkg() {
  local name="$1"
  shift
  step pnpm --filter "@vibe-purchase/${name}" "$@"
}

check_conventions() {
  if [[ -f scripts/check-conventions.mjs ]]; then
    step pnpm check:conventions
  fi
}

case "${STAGE}" in
  00)
    test -s docs/domain.md || { echo "✗ 缺少 docs/domain.md"; exit 1; }
    echo "✓ S00 通过：docs/domain.md 已存在"
    ;;

  01)
    step pnpm install
    step pnpm -r build
    check_conventions
    ;;

  02)
    for p in utils log env-config; do
      pkg "${p}" typecheck
      pkg "${p}" test
      pkg "${p}" build
    done
    check_conventions
    ;;

  03)
    pkg contracts typecheck
    pkg contracts test
    pkg contracts build
    check_conventions
    ;;

  04)
    pkg model-core typecheck
    pkg model-core test
    pkg model-core build
    check_conventions
    ;;

  05)
    pkg model typecheck
    pkg model test
    pkg model build
    check_conventions
    ;;

  06)
    pkg db-core typecheck
    pkg db-core test
    pkg db-core build
    if grep -R "from '@vibe-purchase/model'" packages/db-core/src >/dev/null 2>&1; then
      echo "✗ db-core 不允许运行时 import model"
      exit 1
    fi
    check_conventions
    ;;

  07)
    for p in runtime-core request; do
      pkg "${p}" typecheck
      pkg "${p}" test
      pkg "${p}" build
    done
    check_conventions
    ;;

  08)
    pkg mock typecheck
    pkg mock test
    pkg mock build
    check_conventions
    ;;

  09)
    pkg repo typecheck
    pkg repo test
    pkg repo build
    check_conventions
    ;;

  10)
    for p in runtime-mock request-react; do
      pkg "${p}" typecheck
      pkg "${p}" test
      pkg "${p}" build
    done
    check_conventions
    ;;

  11)
    pkg hooks-business typecheck
    pkg hooks-business test
    pkg hooks-business build
    check_conventions
    ;;

  12)
    pkg api typecheck
    pkg api test
    pkg api build
    pkg api docs:openapi
    test -s docs/openapi.json || { echo "✗ 缺少 docs/openapi.json"; exit 1; }
    node -e "const d=require('./docs/openapi.json'); console.log('OpenAPI paths:', Object.keys(d.paths||{}).length)"
    check_conventions
    ;;

  13)
    pkg server typecheck
    pkg server test
    pkg server build
    check_conventions
    ;;

  14)
    for p in components biz-components; do
      pkg "${p}" typecheck
      pkg "${p}" test
      pkg "${p}" build
    done
    check_conventions
    ;;

  15)
    pkg web typecheck
    pkg web test
    pkg web build
    check_conventions
    ;;

  16)
    pkg storybook build
    pkg pdf typecheck
    pkg pdf test
    pkg pdf build
    check_conventions
    ;;

  17)
    pkg e2e typecheck
    pkg e2e test:e2e
    check_conventions
    ;;

  all)
    step pnpm typecheck
    step pnpm test
    check_conventions
    step pnpm -r build
    step pnpm test:e2e
    ;;

  *)
    echo "用法: ./trae-check.sh <00|01|...|17|all>"
    exit 1
    ;;
esac

echo
echo "✓ S${STAGE} 验收命令全部通过"
