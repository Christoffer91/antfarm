import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildPollingPrompt, buildWorkPrompt } from "../dist/installer/agent-cron.js";

describe("two-phase integration", () => {
  it("keeps phase one concise and embeds the work prompt between delimiters", () => {
    const polling = buildPollingPrompt("feature-dev", "developer");
    const work = buildWorkPrompt("feature-dev", "developer");
    const start = polling.indexOf("---START WORK PROMPT---");
    const end = polling.indexOf("---END WORK PROMPT---");
    assert.ok(start > 0 && start < 2000, `Phase 1 length: ${start}`);
    assert.ok(polling.length < 5000, `Prompt length: ${polling.length}`);
    assert.ok(end > start && polling.slice(start, end).includes(work));
    assert.doesNotMatch(polling, /Acceptance Criteria|COMPLETED STORIES|MEMORY\.md/);
    assert.doesNotMatch(polling, /feature-dev\/developer|feature-dev-developer/);
  });

  it("keeps claiming with the polling agent across all bundled workflows", () => {
    const workflows = {
      "feature-dev": ["planner", "developer", "reviewer", "verifier"],
      "security-audit": ["scanner", "analyst", "remediator"],
      "bug-fix": ["triager", "fixer", "verifier"],
    };
    for (const [id, agents] of Object.entries(workflows)) {
      for (const agent of agents) {
        const polling = buildPollingPrompt(id, agent);
        const work = buildWorkPrompt(id, agent);
        assert.ok(polling.includes(`step claim "${id}_${agent}"`));
        assert.match(polling, /sessions_spawn/);
        assert.match(work, /step complete/);
        assert.match(work, /step fail/);
        assert.doesNotMatch(work, /step claim/);
      }
    }
  });
});
