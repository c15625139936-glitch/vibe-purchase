#!/usr/bin/env node
// gen-openapi.mjs · 从已 build 的 @vibe-purchase/api 生成 OpenAPI 3.0.3 JSON
// 只依赖 Node 内置模块（fs/path），不新增运行时依赖
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// 基于脚本自身定位仓库根（不依赖 process.cwd()）
const here = dirname(fileURLToPath(import.meta.url));       // packages/api/scripts
const repoRoot = resolve(here, "../../..");                  // → 仓库根
const apiDist = resolve(repoRoot, "packages/api/dist/index.js");
const target = join(repoRoot, "docs", "openapi.json");

const { registerAllResources, generateOpenAPI } = await import(apiDist);

const registry = registerAllResources();
const spec = generateOpenAPI(registry);

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, JSON.stringify(spec, null, 2));

const pathCount = Object.keys(spec.paths).length;
console.log(`[openapi] 已生成 → ${target}`);
console.log(`[openapi] 路径数: ${pathCount}`);
console.log(`[openapi] resources: ${registry.all().map((r) => r.name).join(", ")}`);
