import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createTestRun, getDb } from "../dist/test-support/database.js";

const { claimStep, completeStep } = await import("../dist/installer/step-ops.js");

function state(runId: string) {
  const db = getDb();
  const run = db.prepare("SELECT status, context FROM runs WHERE id = ?").get(runId);
  const steps = db.prepare("SELECT status, output FROM steps WHERE run_id = ? ORDER BY step_index").all(runId);
  return { run, steps };
}

describe("terminal run states", () => {
  it("skips failed runs and claims the next eligible step for the same agent", () => {
    const steps = [{ stepId: "fix", status: "pending" }];
    createTestRun({ runId: "failed", workflowId: "fix", status: "failed", steps });
    const before = state("failed");
    assert.equal(claimStep("test-agent").found, false);
    createTestRun({ runId: "active", workflowId: "fix", steps });
    assert.equal(claimStep("test-agent").runId, "active");
    assert.deepEqual(state("failed"), before);
  });

  for (const next of [false, true]) {
    it(`ignores a late completion on a failed run ${next ? "with" : "without"} a waiting step`, () => {
      const steps = [{ stepId: "verify", status: "running" }];
      if (next) steps.push({ stepId: "publish", status: "waiting" });
      const [id] = createTestRun({ runId: "failed", workflowId: "fix", status: "failed", steps });
      const before = state("failed");
      assert.deepEqual(completeStep(id, "STATUS: done"), { advanced: false, runCompleted: false });
      assert.deepEqual(state("failed"), before);
    });
  }

  it("refuses to advance a cancelled run when the last worker reports back", () => {
    const [id] = createTestRun({
      runId: "cancelled", workflowId: "fix", status: "cancelled",
      steps: [{ stepId: "verify", status: "running" }, { stepId: "publish", status: "waiting" }],
    });
    assert.deepEqual(completeStep(id, "STATUS: done"), { advanced: false, runCompleted: false });
    const { run, steps } = state("cancelled");
    assert.equal(run.status, "cancelled");
    assert.equal(steps[1].status, "waiting");
  });

  it("advances a running workflow after the same completion", () => {
    const [id] = createTestRun({
      runId: "active", workflowId: "fix",
      steps: [{ stepId: "verify", status: "running" }, { stepId: "publish", status: "waiting" }],
    });
    assert.deepEqual(completeStep(id, "STATUS: done"), { advanced: true, runCompleted: false });
    assert.equal(state("active").steps[1].status, "pending");
  });
});
