import path from "node:path";
import { it } from "node:test";
import assert from "node:assert/strict";
import { loadWorkflowSpec } from "../dist/installer/workflow-spec.js";

// Regression #121. Check each shipped workflow independently through the loader.
for (const name of ["bug-fix", "feature-dev", "security-audit"]) {
  it(`${name} gives the default polling model 120 seconds`, async () => {
    const spec = await loadWorkflowSpec(path.resolve(import.meta.dirname, "..", "workflows", name));
    assert.equal(spec.polling?.timeoutSeconds, 120);
    assert.equal(spec.polling.model, "default");
  });
}
