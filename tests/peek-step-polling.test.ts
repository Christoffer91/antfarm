import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createTestRun } from "../dist/test-support/database.js";

const { peekStep } = await import("../dist/installer/step-ops.js");
const { buildPollingPrompt } = await import("../dist/installer/agent-cron.js");

// Regression #123. Finished agents should stop polling while other agents have work.
describe("peekStep", () => {
  it("reports work only to pending and waiting agents in an active run", () => {
    const steps = [
      { stepId: "triage", agentId: "triager", status: "done" },
      { stepId: "investigate", agentId: "investigator", status: "done" },
      { stepId: "setup", agentId: "setup", status: "done" },
      { stepId: "fix", agentId: "fixer", status: "pending" },
      { stepId: "verify", agentId: "verifier", status: "waiting" },
      { stepId: "pr", agentId: "publisher", status: "waiting" },
    ];
    createTestRun({ runId: "active", workflowId: "bug-fix", steps });
    assert.equal(peekStep("unassigned"), "NO_WORK");
    assert.equal(peekStep("triager"), "NO_WORK");
    assert.equal(peekStep("investigator"), "NO_WORK");
    assert.equal(peekStep("setup"), "NO_WORK");
    assert.equal(peekStep("fixer"), "HAS_WORK");
    assert.equal(peekStep("verifier"), "HAS_WORK");
    assert.equal(peekStep("publisher"), "HAS_WORK");
  });

  for (const status of ["failed", "completed", "cancelled"]) {
    it(`ignores pending work when a run is ${status}`, () => {
      createTestRun({
        runId: "inactive", workflowId: "bug-fix", status,
        steps: [{ stepId: "fix", agentId: "fixer", status: "pending" }],
      });
      assert.equal(peekStep("fixer"), "NO_WORK");
    });
  }
});

it("asks the right agent to peek before claiming and stop on NO_WORK", () => {
  const prompt = buildPollingPrompt("bug-fix", "fixer");
  assert.match(prompt, /step peek "bug-fix_fixer"[\s\S]*step claim "bug-fix_fixer"/);
  assert.match(prompt, /NO_WORK/);
  assert.match(prompt, /HEARTBEAT_OK/);
  assert.match(prompt, /Do NOT run step claim|stop immediately/);
});
