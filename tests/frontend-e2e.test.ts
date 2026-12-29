import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createTestRun } from "../dist/test-support/database.js";
import { branchWithFiles } from "./git-fixture.ts";

const { claimStep } = await import("../dist/installer/step-ops.js");

const VERIFY_TEMPLATE = `Verify the implementation.

## Visual Verification (Frontend Changes)
Has frontend changes: {{has_frontend_changes}}

If {{has_frontend_changes}} is 'true', you MUST also perform visual verification:
1. Use the agent-browser skill to visually inspect the changed UI

If {{has_frontend_changes}} is 'false', skip visual verification entirely.`;

describe("claimStep frontend change detection", () => {
  for (const [label, files, expected] of [
    ["HTML", ["index.html"], "true"],
    ["backend only", ["server.ts", "utils.py"], "false"],
    ["CSS", ["styles/app.css"], "true"],
    ["no repository or branch", [], "false"],
  ] as const) {
    it("resolves the verification template for " + label, (t) => {
      const context = files.length ? branchWithFiles(t, [...files]) : { task: "something" };
      createTestRun({
        runId: "test-run", workflowId: "verify", context,
        steps: [{ stepId: "verify", status: "pending", template: VERIFY_TEMPLATE }],
      });
      const result = claimStep("test-agent");
      assert.ok(result.found);
      assert.ok(result.resolvedInput?.includes("Has frontend changes: " + expected));
      assert.ok(result.resolvedInput.includes("If " + expected + " is 'true', you MUST also perform visual verification"));
      assert.ok(result.resolvedInput.includes("agent-browser"));
      assert.ok(result.resolvedInput.includes("If " + expected + " is 'false', skip visual verification entirely"));
    });
  }
});
