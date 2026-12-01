#!/usr/bin/env node
/**
 * check-conventions.mjs · vibe-purchase 跨包规范校验
 *
 * 能被脚本判定的规则都在这里。任何一条失败都 exit 1。
 * 规则来源：AGENTS.md §一（风格） + §二（依赖方向） + project_rules.md
 */

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

// ────────────── 依赖方向白名单（只写内部包名） ──────────────
// key = 当前包（不含 @vibe-purchase 前缀）
// value = 允许依赖的内部包数组；"*" 表示所有内部包都允许
// 外部依赖不在这里校验（pnpm 会拦）。
const DEP_WHITELIST = {
  types: [],
  utils: [], // utils 不许引 types
  log: [],
  "env-config": [],
  contracts: ["types"],
  "model-core": [], // 只允许 zod（外部依赖）
  model: ["model-core"],
  "db-core": ["types", "utils", "log", "env-config", "model-core"],
  request: ["log"],
  "request-react": ["request"],
  mock: ["request", "contracts", "db-core", "types", "model", "model-core"],
  repo: ["db-core", "contracts", "types", "log", "model", "model-core", "mock"],
  "runtime-core": ["log", "env-config"],
  "runtime-mock": [
    "runtime-core", "db-core", "mock", "request",
    "log", "env-config", "types", "contracts", "model",
  ],
  "hooks-business": [
    "request", "request-react", "model", "model-core",
    "utils", "mock", "contracts", "env-config", "log",
    "runtime-core", "runtime-mock",
  ],
  components: ["utils"],
  "biz-components": ["hooks-business", "model", "utils", "mock", "request", "components"],
  api: [
    "repo", "model", "model-core", "contracts", "types",
    "log", "env-config", "db-core", "mock",
  ],
  pdf: ["utils", "contracts"],
  // apps 下的包不参与依赖方向校验（但会拦 apps/server 被包引用）
};

// 每个包目录名 → 它的内部包短名
function discoverInternalPackages() {
  const map = new Map(); // shortName -> { dir, name, isApp }

  // packages/*
  if (existsSync(join(ROOT, "packages"))) {
    for (const entry of readdirSync(join(ROOT, "packages"))) {
      const dir = join(ROOT, "packages", entry);
      if (!statSync(dir).isDirectory()) continue;
      const pkgJsonPath = join(dir, "package.json");
      if (!existsSync(pkgJsonPath)) continue;
      const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf-8"));
      const m = pkg.name?.match(/^@vibe-purchase\/(.+)$/);
      if (m) map.set(m[1], { dir, name: pkg.name, isApp: false });
    }
  }

  // apps/*
  if (existsSync(join(ROOT, "apps"))) {
    for (const entry of readdirSync(join(ROOT, "apps"))) {
      const dir = join(ROOT, "apps", entry);
      if (!statSync(dir).isDirectory()) continue;
      const pkgJsonPath = join(dir, "package.json");
      if (!existsSync(pkgJsonPath)) continue;
      const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf-8"));
      const m = pkg.name?.match(/^@vibe-purchase\/(.+)$/);
      if (m) map.set(m[1], { dir, name: pkg.name, isApp: true });
    }
  }

  return map;
}

// 递归列出 src 下所有 ts/tsx 文件
function listSrcFiles(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  const walk = (d) => {
    for (const e of readdirSync(d)) {
      const full = join(d, e);
      const s = statSync(full);
      if (s.isDirectory()) walk(full);
      else if (/\.(ts|tsx|mts|cts)$/.test(e)) out.push(full);
    }
  };
  walk(dir);
  return out;
}

// 从源码中提取所有 import/export from 路径
const IMPORT_RE = /(?:import|export)\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g;
function extractImports(source) {
  const paths = [];
  let m;
  while ((m = IMPORT_RE.exec(source)) !== null) paths.push(m[1]);
  return paths;
}

// ────────────── 校验项 ──────────────

const errors = [];
const packages = discoverInternalPackages();

function fail(msg) { errors.push(msg); }

// C1: 包名必须 @vibe-purchase/*
for (const [short, info] of packages) {
  if (!info.name.startsWith("@vibe-purchase/")) {
    fail(`[C1] 包名不规范：${info.name}（应为 @vibe-purchase/*）`);
  }
}

// 收集所有 src 文件，做跨包相对引用 + 依赖方向 + 禁用导入 校验
for (const [short, info] of packages) {
  const srcFiles = listSrcFiles(join(info.dir, "src"));

  for (const file of srcFiles) {
    const source = readFileSync(file, "utf-8");
    const imports = extractImports(source);
    const relFile = file.replace(ROOT + "/", "");

    for (const imp of imports) {
      // C3: 禁止跨包相对引用（以 ../ 开头且离开当前包目录）
      if (imp.startsWith("..")) {
        const resolved = resolve(dirname(file), imp);
        if (!resolved.startsWith(info.dir)) {
          fail(`[C3] 禁止跨包相对引用：${relFile} → ${imp}`);
        }
      }

      // 解析 workspace 包导入
      const wsMatch = imp.match(/^@vibe-purchase\/(.+)$/);
      if (wsMatch) {
        const targetShort = wsMatch[1];

        // C5: 任何包不许依赖 apps/*
        const target = packages.get(targetShort);
        if (target?.isApp) {
          // apps/web 例外：web 本身可以引用兄弟 app 的类型（但 apps 间也尽量不引）
          // 规则是"包不许依赖 apps"，apps 之间暂不拦
          if (!info.isApp) {
            fail(`[C5] 包不能依赖 apps：${short} → apps/${targetShort} (${relFile})`);
          }
        }

        // apps/server 不许被包引用（已被 C5 覆盖，因为 server 在 apps 下）

        // C4: 依赖方向白名单
        if (DEP_WHITELIST[short] && !DEP_WHITELIST[short].includes(targetShort)) {
          fail(`[C4] 依赖方向违规：@vibe-purchase/${short} → @vibe-purchase/${targetShort} (${relFile})`);
        }
      }

      // C6: apps/web 不许出现 @supabase/*、mock、runtime-mock
      if (short === "web") {
        if (imp.startsWith("@supabase/")) {
          fail(`[C6] apps/web 禁止导入 @supabase/*：${relFile} → ${imp}`);
        }
        // 只拦 workspace 里的 mock / runtime-mock，外部包名不算
        if (imp === "@vibe-purchase/mock" || imp === "@vibe-purchase/runtime-mock") {
          fail(`[C6] apps/web 禁止导入 mock/runtime-mock：${relFile} → ${imp}`);
        }
      }
    }
  }
}

// ────────────── 输出 ──────────────

if (errors.length > 0) {
  console.error(`\n✗ check-conventions 发现 ${errors.length} 条违规：\n`);
  for (const e of errors) console.error(`  ${e}`);
  console.error();
  process.exit(1);
} else {
  console.log(`✓ check-conventions 通过（检查了 ${packages.size} 个包）`);
}
