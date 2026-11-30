// errors.ts · db-core 专属错误
import type { ModelCoreError } from "@vibe-purchase/model-core";

export class DbError extends Error {
  public kind: string;
  public pgCode?: string;
  public details?: unknown;
  constructor(kind: string, message: string, opts?: { pgCode?: string; details?: unknown }) {
    super(message);
    this.kind = kind;
    this.pgCode = opts?.pgCode;
    this.details = opts?.details;
    this.name = "DbError";
  }
}

export class QueryError extends DbError {
  constructor(message: string, opts?: { pgCode?: string; details?: unknown }) {
    super("query", message, opts);
    this.name = "QueryError";
  }
}

export class MigrationError extends DbError {
  constructor(message: string, opts?: { details?: unknown }) {
    super("migration", message, opts);
    this.name = "MigrationError";
  }
}

export interface IDestructiveChange {
  kind: "dropTable" | "dropColumn" | "alterType" | "alterNullableRemove";
  table: string;
  column?: string;
  message: string;
}

export class DestructiveChangeError extends MigrationError {
  public changes: IDestructiveChange[];
  constructor(changes: IDestructiveChange[]) {
    const msg = `检测到 ${changes.length} 项破坏性变更，需人工确认：`
      + changes.map((c) => `\n  - [${c.kind}] ${c.table}${c.column ? "." + c.column : ""}: ${c.message}`).join("");
    super(msg, { details: changes });
    this.changes = changes;
    this.name = "DestructiveChangeError";
  }
}
