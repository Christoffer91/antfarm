import { after, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createTestRun, getDb } from "../test-support/database.js";

const { stopWorkflow } = await import("./status.js");

describe("stopWorkflow", () => {
  const cronCalls: unknown[] = [];
  // Exercise real idle-run cleanup without contacting the gateway or starting a CLI.
  const gateway = mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    cronCalls.push(JSON.parse(String(init.body)).args);
    const jobs = [
      { id: "ours", name: "antfarm/test-wf-1/worker" },
      { id: "other", name: "antfarm/test-wf-10/worker" },
    ];
    return Response.json({ ok: true, result: { jobs } });
  });
  after(() => gateway.mock.restore());
  beforeEach(() => { cronCalls.length = 0; });

  it("stops a running workflow with mixed step statuses and returns correct cancelled count", async () => {
    const runId = crypto.randomUUID();
    createTestRun({
      runId,
      workflowId: "test-wf-1",
      status: "running",
      steps: [
        { stepId: "plan", status: "done", output: "plan output" },
        { stepId: "design", status: "done", output: "design output" },
        { stepId: "implement", status: "running" },
        { stepId: "verify", status: "waiting" },
        { stepId: "deploy", status: "pending" },
      ],
    });

    const result = await stopWorkflow(runId);
    assert.equal(result.status, "ok");
    assert.equal(result.runId, runId);
    assert.equal(result.workflowId, "test-wf-1");
    assert.equal(result.cancelledSteps, 3); // running + waiting + pending

    assert.deepEqual(cronCalls, [{ action: "list" }, { action: "remove", id: "ours" }]);

    // Verify DB state
    const db = getDb();
    const run = db.prepare("SELECT status FROM runs WHERE id = ?").get(runId) as { status: string };
    assert.equal(run.status, "cancelled");

    const steps = db.prepare("SELECT status, output FROM steps WHERE run_id = ? ORDER BY step_index").all(runId);
    assert.deepEqual(steps.map(({ status, output }) => [status, output]), [
      ["done", "plan output"],
      ["done", "design output"],
      ["failed", "Cancelled by user"],
      ["failed", "Cancelled by user"],
      ["failed", "Cancelled by user"],
    ]);
  });

  it("reports an empty history when no runs exist", async () => {
    assert.deepEqual(await stopWorkflow("missing"), {
      status: "not_found",
      message: "No workflow runs found.",
    });
  });

  it("shows the missing ID and recent runs when history exists", async () => {
    createTestRun({ runId: "existing-run", workflowId: "test-wf" });
    const result = await stopWorkflow("nonexistent-run-id-12345");
    assert.equal(result.status, "not_found");
    assert.ok(result.message.includes("nonexistent-run-id-12345"));
    assert.ok(result.message.includes("existing"));
  });

  it("returns already_done for an already completed run", async () => {
    const runId = crypto.randomUUID();
    createTestRun({
      runId,
      workflowId: "test-wf-2",
      status: "completed",
      steps: [{ stepId: "plan", status: "done" }],
    });

    const result = await stopWorkflow(runId);
    assert.equal(result.status, "already_done");
    assert.ok(result.message.includes("completed"));
  });

  it("returns already_done for an already cancelled run", async () => {
    const runId = crypto.randomUUID();
    createTestRun({
      runId,
      workflowId: "test-wf-3",
      status: "cancelled",
      steps: [{ stepId: "plan", status: "failed" }],
    });

    const result = await stopWorkflow(runId);
    assert.equal(result.status, "already_done");
    assert.ok(result.message.includes("cancelled"));
  });

  it("supports prefix matching with first 8 chars of UUID", async () => {
    const runId = crypto.randomUUID();
    createTestRun({
      runId,
      workflowId: "test-wf-4",
      status: "running",
      steps: [{ stepId: "plan", status: "waiting" }],
    });

    const prefix = runId.slice(0, 8);
    const result = await stopWorkflow(prefix);
    assert.equal(result.status, "ok");
    assert.equal(result.runId, runId);
    assert.equal(result.cancelledSteps, 1);
  });

  it("keeps polling while a sibling run is still active", async () => {
    createTestRun({ runId: "first", workflowId: "test-wf-1" });
    createTestRun({ runId: "second", workflowId: "test-wf-1" });
    const result = await stopWorkflow("first");
    assert.equal(result.status, "ok");
    assert.deepEqual(cronCalls, []);
    assert.equal(getDb().prepare("SELECT status FROM runs WHERE id = 'second'").get()?.status, "running");
  });
});
