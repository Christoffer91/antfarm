import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { after, afterEach } from "node:test";
import { temporaryHome } from "./home.js";

const { home, restore } = temporaryHome();
const { getDb, getDbPath } = await import("../db.js");
// Fail closed if an earlier import cached a path outside this test process.
assert.equal(getDbPath(), join(home, ".openclaw", "antfarm", "antfarm.db"));
export { getDb, home };

afterEach(() => {
  getDb().exec("DELETE FROM stories; DELETE FROM steps; DELETE FROM runs;");
});

after(() => {
  try {
    getDb().close();
  } finally {
    restore();
  }
});

export function createTestRun(opts: {
  runId: string;
  workflowId: string;
  status?: string;
  context?: Record<string, string>;
  steps?: Array<{ stepId: string; agentId?: string; status: string; output?: string; template?: string }>;
}) {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO runs (id, workflow_id, task, status, context, created_at, updated_at) VALUES (?, ?, 'test task', ?, ?, ?, ?)"
  ).run(opts.runId, opts.workflowId, opts.status ?? "running", JSON.stringify(opts.context ?? {}), now, now);

  return (opts.steps ?? []).map(({ stepId, agentId, status, output, template }, index) => {
    const id = randomUUID();
    db.prepare(
      `INSERT INTO steps (id, run_id, step_id, agent_id, step_index, input_template, expects, status, output, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?)`
    ).run(id, opts.runId, stepId, agentId ?? "test-agent", index, template ?? "", status, output ?? null, now, now);
    return id;
  });
}
