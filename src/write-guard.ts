// WriteGuard — governance for write-capable MCP tools (#23).
//
// Every shipped glossarist-mcp tool is read-only. When a write tool appears it
// MUST be registered through a WriteGuard so two guarantees hold:
//
//   1. an explicit role check gates the call — the tool must have a declared
//      required role and the caller's identity must hold it;
//   2. every decision (allowed or denied) is recorded as an audit row.
//
// WRITE_TOOL_NAMES lists the write-capable tools the package exposes — empty
// today; test/write-guard.test.ts fails if a write-like tool is exposed
// without being named here.
import type { Backend } from "./backend.js";

export interface WriteIdentity {
  subject: string;
  roles: readonly string[];
}

export interface WriteAuditRow {
  at: string;
  tool: string;
  subject: string | null;
  roles: readonly string[];
  decision: "allowed" | "denied";
  reason?: string;
}

export type WriteAuditSink = (row: WriteAuditRow) => void;

export interface WriteGuardOptions {
  /** Required role per write tool. A tool with no declared role is always denied. */
  roles: Readonly<Record<string, string>>;
  /** Where audit rows go (a log, an audit table, an injected collector in tests). */
  audit: WriteAuditSink;
  /** Clock override (ISO timestamp); defaults to the wall clock. */
  now?: () => string;
}

export class WriteGuardError extends Error {
  constructor(readonly tool: string, message: string) {
    super(message);
    this.name = "WriteGuardError";
  }
}

export type WriteHandler<TArgs, TResult> = (
  identity: WriteIdentity,
  args: TArgs,
  backend: Backend,
) => Promise<TResult> | TResult;

export class WriteGuard {
  private readonly roles: Readonly<Record<string, string>>;
  private readonly audit: WriteAuditSink;
  private readonly clock: () => string;

  constructor(options: WriteGuardOptions) {
    this.roles = options.roles;
    this.audit = options.audit;
    this.clock = options.now ?? (() => new Date().toISOString());
  }

  /** Gate one write-tool call: role check + audit row, then throw on refusal. */
  authorize(tool: string, identity: WriteIdentity | null): void {
    const role = this.roles[tool];
    const at = this.clock();
    const record = (decision: "allowed" | "denied", reason?: string) => {
      this.audit({
        at,
        tool,
        subject: identity?.subject ?? null,
        roles: identity?.roles ?? [],
        decision,
        ...(reason ? { reason } : {}),
      });
    };

    if (!role) {
      record("denied", `no role is declared for write tool ${tool}`);
      throw new WriteGuardError(tool, `write tool ${tool} has no declared required role`);
    }
    if (!identity || !identity.roles.includes(role)) {
      record("denied", `role ${role} required`);
      throw new WriteGuardError(tool, `write tool ${tool} requires role ${role}`);
    }
    record("allowed");
  }

  /** Wrap a write-tool handler: refusal raises WriteGuardError; every attempt is audited. */
  wrap<TArgs, TResult>(tool: string, handler: WriteHandler<TArgs, TResult>) {
    return async (identity: WriteIdentity | null, args: TArgs, backend: Backend): Promise<TResult> => {
      this.authorize(tool, identity);
      return handler(identity as WriteIdentity, args, backend);
    };
  }
}

/** Write-capable tools exposed by this package. Empty today — all nine tools are
 *  read-only; adding a name requires a WriteGuard role + audit wiring (see #23). */
export const WRITE_TOOL_NAMES: readonly string[] = [];
