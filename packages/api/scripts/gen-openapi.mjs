#!/usr/bin/env node
// gen-openapi.mjs · 从已 build 的 @vibe-purchase/api 生成 OpenAPI 3.0.3 JSON
// 只依赖 Node 内置模块（fs/path），不新增运行时依赖
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const API_DIST = resolve(__dirname, "../dist/index.js");
const OUTPUT = resolve(__dirname, "../../../docs/openapi.json");

const { registerAllResources, generateOpenAPI } = await import(API_DIST);

const registry = registerAllResources();
const spec = generateOpenAPI(registry);

mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, JSON.stringify(spec, null, 2));

const pathCount = Object.keys(spec.paths).length;
console.log(`[openapi] 已生成 → ${OUTPUT}`);
console.log(`[openapi] 路径数: ${pathCount}`);
console.log(`[openapi] resources: ${registry.all().map((r) => r.name).join(", ")}`);
