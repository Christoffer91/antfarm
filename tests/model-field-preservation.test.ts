/**
 * Regression test: preserve per-agent model overrides when loading workflow.yml
 *
 * Bug: workflow.yml agent model configs were silently discarded during install.
 */

import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { it } from "node:test";
import assert from "node:assert/strict";
import { loadWorkflowSpec } from "../dist/installer/workflow-spec.js";

const TEST_WORKFLOW_WITH_MODELS = `
id: test-workflow
name: Test Workflow
version: 1

agents:
  - id: planner
    name: Planner Agent
    model: anthropic/claude-opus-4-6
    workspace:
      baseDir: agents/planner
      files:
        AGENTS.md: agents/planner/AGENTS.md

  - id: developer
    name: Developer Agent
    model: openai/gpt-5
    workspace:
      baseDir: agents/developer
      files:
        AGENTS.md: agents/developer/AGENTS.md

  - id: reviewer
    name: Reviewer Agent
    workspace:
      baseDir: agents/reviewer
      files:
        AGENTS.md: agents/reviewer/AGENTS.md

steps:
  - id: plan
    agent: planner
    input: Plan the work
    expects: PLAN

  - id: develop
    agent: developer
    input: Do the work
    expects: STATUS
`;

it("preserves distinct model overrides and leaves the default unset", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "antfarm-test-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.writeFile(path.join(dir, "workflow.yml"), TEST_WORKFLOW_WITH_MODELS);
  const spec = await loadWorkflowSpec(dir);
  assert.deepEqual(Object.fromEntries(spec.agents.map(agent => [agent.id, agent.model])), {
    planner: "anthropic/claude-opus-4-6",
    developer: "openai/gpt-5",
    reviewer: undefined,
  });
});
