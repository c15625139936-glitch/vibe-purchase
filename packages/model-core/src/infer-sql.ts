// infer-sql.ts · zod schema → IColumnSpec 推断
import type { z } from "zod";
import type { IColumnSpec, TColumnType } from "./types.js";
import { InferError } from "./errors.js";

interface IUnwrapResult {
  inner: z.ZodTypeAny;
  nullable: boolean;
  hasDefault: boolean;
  defaultValue?: unknown;
}

/** zod 3.x 的 _def 用 typeName 字段（不是 type） */
type TZodDef = { typeName?: string; type?: string } & Record<string, unknown>;

function getDef(schema: z.ZodTypeAny): TZodDef | undefined {
  return (schema as unknown as { _def?: TZodDef })._def;
}

function defType(def: TZodDef | undefined): string | undefined {
  if (!def) return undefined;
  return def.typeName ?? def.type;
}

function unwrap(schema: z.ZodTypeAny): IUnwrapResult {
  let cur: z.ZodTypeAny = schema;
  let nullable = false;
  let hasDefault = false;
  let defaultValue: unknown = undefined;
  for (let i = 0; i < 20; i++) {
    const def = getDef(cur);
    const t = defType(def);
    if (!t) break;
    const innerType = def?.innerType as z.ZodTypeAny | undefined;
    switch (t) {
      case "ZodOptional":
        if (!innerType) break;
        cur = innerType;
        continue;
      case "ZodNullable":
        nullable = true;
        if (!innerType) break;
        cur = innerType;
        continue;
      case "ZodDefault": {
        hasDefault = true;
        defaultValue = def?.defaultValue;
        if (typeof defaultValue === "function") {
          try { defaultValue = (defaultValue as () => unknown)(); } catch { /* keep undefined */ }
        }
        if (!innerType) break;
        cur = innerType;
        continue;
      }
      case "ZodEffects":
        if (!innerType && !def?.schema) break;
        cur = (def?.schema as z.ZodTypeAny) ?? innerType!;
        continue;
      case "ZodPipeline":
        if (!def?.in) break;
        cur = def.in as z.ZodTypeAny;
        continue;
      default:
        return { inner: cur, nullable, hasDefault, defaultValue };
    }
  }
  return { inner: cur, nullable, hasDefault, defaultValue };
}

function inferInnerType(inner: z.ZodTypeAny): { type: TColumnType; length?: number } {
  const def = getDef(inner);
  const t = defType(def);
  if (!t) throw new InferError("无法识别的 zod schema", { schema: inner });

  const checks = def?.checks as Array<{ kind: string; value?: number }> | undefined;

  switch (t) {
    case "ZodString": {
      // uuid / datetime / date 都是 string 的 check
      const kinds = new Set(checks?.map((c) => c.kind) ?? []);
      if (kinds.has("uuid")) return { type: "uuid" };
      if (kinds.has("datetime")) return { type: "timestamptz" };
      if (kinds.has("date")) return { type: "date" };
      const max = checks?.find((c) => c.kind === "max");
      if (max && typeof max.value === "number") {
        if (max.value <= 255) return { type: "varchar", length: max.value };
        return { type: "text" };
      }
      return { type: "text" };
    }

    case "ZodNumber": {
      const isInt = checks?.some((c) => c.kind === "int");
      if (isInt) return { type: "int" };
      throw new InferError(
        "z.number() 非 int 不支持推断，请改用 z.number().int() 或显式指定 column.type",
      );
    }

    case "ZodBigInt":
      return { type: "bigint" };

    case "ZodBoolean":
      return { type: "boolean" };

    case "ZodEnum":
    case "ZodNativeEnum":
      return { type: "text" };

    case "ZodArray":
      return { type: "jsonb" };

    case "ZodObject":
      return { type: "jsonb" };

    case "ZodUnion":
    case "ZodDiscriminatedUnion":
      throw new InferError(
        "z.union() / z.discriminatedUnion() 不支持自动推断，请显式指定 column.type",
      );

    case "ZodLiteral":
      throw new InferError("z.literal() 不支持自动推断");

    case "ZodTuple":
    case "ZodRecord":
    case "ZodMap":
    case "ZodSet":
      return { type: "jsonb" };

    case "ZodNaN":
      throw new InferError("z.nan() 无对应列类型");

    case "ZodNull":
    case "ZodUndefined":
      throw new InferError(`${t} 无对应列类型`);

    default:
      throw new InferError(`未支持的 zod schema 类型：${t}`, { schema: inner });
  }
}

export function inferColumn(logicalName: string, schema: z.ZodTypeAny): IColumnSpec {
  const { inner, nullable, hasDefault, defaultValue } = unwrap(schema);
  const inferred = inferInnerType(inner);
  const column: IColumnSpec = {
    name: camelToSnake(logicalName),
    logicalName,
    type: inferred.type,
    nullable,
  };
  if (inferred.length !== undefined) column.length = inferred.length;
  if (hasDefault) column.default = defaultValue;
  return column;
}

export function camelToSnake(s: string): string {
  return s.replace(/([A-Z])/g, "_$1").toLowerCase().replace(/^_/, "");
}
