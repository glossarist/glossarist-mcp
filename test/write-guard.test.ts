import { describe, expect, it } from "vitest";
import type { Backend } from "../src/backend.js";
import { MCP_TOOL_SCHEMAS } from "../src/jsonrpc.js";
import { WRITE_TOOL_NAMES, WriteGuard, WriteGuardError, type WriteAuditRow, type WriteIdentity } from "../src/write-guard.js";

const AT = "2026-12-19T00:00:00.000Z";

function guardWith(roles: Record<string, string>, audit: WriteAuditRow[]) {
  return new WriteGuard({ roles, audit: (row) => audit.push(row), now: () => AT });
}

describe("WriteGuard governance (#23)", () => {
  it("denies a write tool that has no declared required role and audits the denial", () => {
    const audit: WriteAuditRow[] = [];
    const guard = guardWith({}, audit);
    expect(() => guard.authorize("create_concept", { subject: "alice", roles: ["editor"] })).toThrow(WriteGuardError);
    expect(audit).toEqual([{
      at: AT,
      tool: "create_concept",
      subject: "alice",
      roles: ["editor"],
      decision: "denied",
      reason: "no role is declared for write tool create_concept",
    }]);
  });

  it("checks the caller's roles explicitly and audits both denial and allowance", () => {
    const audit: WriteAuditRow[] = [];
    const guard = guardWith({ create_concept: "register-manager" }, audit);
    expect(() => guard.authorize("create_concept", { subject: "alice", roles: ["viewer"] })).toThrow("requires role register-manager");
    expect(audit[0]).toMatchObject({ decision: "denied", subject: "alice", reason: "role register-manager required" });
    expect(() => guard.authorize("create_concept", null)).toThrow("requires role register-manager");
    expect(audit[1]).toMatchObject({ decision: "denied", subject: null, roles: [] });
    guard.authorize("create_concept", { subject: "bob", roles: ["register-manager", "editor"] });
    expect(audit[2]).toEqual({
      at: AT,
      tool: "create_concept",
      subject: "bob",
      roles: ["register-manager", "editor"],
      decision: "allowed",
    });
  });

  it("wrap does not invoke the handler when refused, and records every attempt", async () => {
    const audit: WriteAuditRow[] = [];
    const guard = guardWith({ accept_proposal: "control-body" }, audit);
    const seen: WriteIdentity[] = [];
    const call = guard.wrap<{ id: string }, string>("accept_proposal", async (identity, args) => {
      seen.push(identity);
      return `${identity.subject}:${args.id}`;
    });
    const backend = {} as Backend;
    await expect(call({ subject: "alice", roles: ["editor"] }, { id: "p1" }, backend)).rejects.toThrow(WriteGuardError);
    expect(seen).toEqual([]);
    await expect(call({ subject: "carol", roles: ["control-body"] }, { id: "p1" }, backend)).resolves.toBe("carol:p1");
    expect(seen.map((identity) => identity.subject)).toEqual(["carol"]);
    expect(audit.map((row) => row.decision)).toEqual(["denied", "allowed"]);
  });

  it("exposes no write-capable MCP tool without the guard", () => {
    expect(WRITE_TOOL_NAMES).toEqual([]);
    const writeLike = /^(add|create|delete|edit|issue|patch|propose|put|record|remove|reject|set|submit|transition|update|withdraw)[_-]/i;
    expect(MCP_TOOL_SCHEMAS.map((tool) => tool.name).filter((name) => writeLike.test(name))).toEqual([]);
  });
});
