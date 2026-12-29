import { after, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { temporaryHome } from "../dist/test-support/home.js";

const { home, restore } = temporaryHome();
after(restore);

it("prints the ant and a quote on the final line", () => {
  const cli = resolve(import.meta.dirname, "..", "dist", "cli", "cli.js");
  const output = execFileSync(process.execPath, [cli, "ant"], {
    encoding: "utf8", timeout: 10_000, env: { ...process.env, HOME: home, USERPROFILE: home },
  });
  assert.ok(output.includes("---"));
  assert.ok(output.includes("\\"));
  assert.ok(output.includes("(___A___)"));
  assert.ok(output.trim().split("\n").at(-1)!.length > 10);
});
