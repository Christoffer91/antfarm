import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { temporaryHome } from "../test-support/home.js";

const { home, restore } = temporaryHome();
after(restore);

function run(...args: string[]) {
  const result = spawnSync(process.execPath, [join(import.meta.dirname, "cli.js"), ...args], {
    env: { ...process.env, HOME: home, USERPROFILE: home },
    encoding: "utf-8", timeout: 10_000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  return result;
}

describe("workflow stop CLI", () => {
  it("lists stop after resume and hides the easter egg in help", () => {
    const { stdout, stderr } = run();
    const help = stdout + stderr;
    assert.match(help, /workflow resume[\s\S]*workflow stop/);
    assert.match(help, /Stop\/cancel a running workflow/);
    assert.doesNotMatch(help, /antfarm ant/);
  });

  it("reports a missing run ID", () => {
    assert.match(run("workflow", "stop").stderr, /Missing run-id/);
  });

  it("reports an unknown run in a fresh database", () => {
    assert.match(run("workflow", "stop", "missing").stderr, /No workflow runs found/);
  });
});
