import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { computeHasFrontendChanges } from "../dist/installer/step-ops.js";
import { branchWithFiles } from "./git-fixture.ts";

describe("computeHasFrontendChanges", () => {
  for (const [file, expected] of [
    ["index.html", "true"],
    ["server.ts", "false"],
    ["styles/main.css", "true"],
    ["button.test.tsx", "false"],
  ]) {
    it(`classifies a diff containing ${file}`, (t) => {
      const { repo, branch } = branchWithFiles(t, [file]);
      assert.equal(computeHasFrontendChanges(repo, branch), expected);
    });
  }

  it("returns false when the repository or branch is missing", (t) => {
    const { repo, branch } = branchWithFiles(t, ["index.html"]);
    assert.equal(computeHasFrontendChanges(join(repo, "missing"), branch), "false");
    assert.equal(computeHasFrontendChanges(repo, "missing"), "false");
  });
});
