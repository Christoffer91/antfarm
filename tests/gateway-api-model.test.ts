import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { after, describe, it, mock } from "node:test";
import { temporaryHome } from "../dist/test-support/home.js";
import { createAgentCronJob } from "../dist/installer/gateway-api.js";

const { restore } = temporaryHome();
after(restore);

const job = {
  name: "test/agent",
  schedule: { kind: "every", everyMs: 300_000 },
  sessionTarget: "isolated",
  agentId: "test-agent",
  payload: { kind: "agentTurn", message: "test prompt" },
  enabled: true,
};
const model = "test-provider/test-model";

describe("gateway-api model parameter support", () => {
  for (const [label, input] of [
    ["a work model", { ...job, payload: { ...job.payload, model, timeoutSeconds: 60 } }],
    ["no model", job],
    ["a delivery policy and model", { ...job, delivery: { mode: "none" }, payload: { ...job.payload, model } }],
  ] as const) {
    it(`sends a cron add request with ${label}`, async (t) => {
      const request = t.mock.method(globalThis, "fetch", async () =>
        Response.json({ ok: true, result: { id: "test-job" } })
      );
      assert.deepEqual(await createAgentCronJob(input), { ok: true, id: "test-job" });
      assert.equal(request.mock.callCount(), 1);
      const [, init] = request.mock.calls[0].arguments;
      const body = JSON.parse(init.body);
      assert.equal(body.tool, "cron");
      assert.equal(body.args.action, "add");
      assert.deepEqual(body.args.job, input);
    });
  }

  it("falls back to CLI with --model flag when HTTP fails", async (t) => {
    const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
    // Stub both binary discovery and invocation. Never schedule a real job.
    const commands: string[][] = [];
    const exec = mock.method(childProcess, "execFile", (file: string, args: string[], ...rest: unknown[]) => {
      const done = rest.at(-1) as (err: null, stdout: string, stderr: string) => void;
      if (file === "which") return done(null, "/fake/openclaw\n", "");
      commands.push([file, ...args]);
      done(null, JSON.stringify({ id: "cli-job" }), "");
    });
    syncBuiltinESMExports();
    try {
      const result = await createAgentCronJob({ ...job, payload: { ...job.payload, model } });
      assert.deepEqual(result, { ok: true, id: "cli-job" });
      assert.equal(request.mock.callCount(), 1);
      assert.equal(commands.length, 1);
      assert.deepEqual(commands[0].slice(0, 3), ["/fake/openclaw", "cron", "add"]);
      const flag = commands[0].indexOf("--model");
      assert.ok(flag > 0);
      assert.equal(commands[0][flag + 1], model);
    } finally {
      exec.mock.restore();
      syncBuiltinESMExports();
    }
  });
});
