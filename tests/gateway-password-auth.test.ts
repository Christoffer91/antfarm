import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { checkCronToolAvailable, createAgentCronJob } from "../dist/installer/gateway-api.js";
import { temporaryHome } from "../dist/test-support/home.js";

const { home, restore } = temporaryHome();
after(restore);
const dir = join(home, ".openclaw");
mkdirSync(dir);

// Regression #116. Password auth used to omit the authorization header entirely.
describe("gateway-api password auth mode (#116)", () => {
  for (const [label, auth, override, expected, preflight] of [
    ["password", { mode: "password", password: "config-pw" }, undefined, "config-pw", false],
    ["token", { mode: "token", token: "config-token" }, undefined, "config-token", false],
    ["environment password", { mode: "password" }, "env-pw", "env-pw", false],
    ["preflight password", { mode: "password", password: "preflight-pw" }, undefined, "preflight-pw", true],
  ] as const) {
    it(`sends a bearer header with the ${label}`, async (t) => {
      writeFileSync(join(dir, "openclaw.json"), JSON.stringify({ gateway: { auth } }));
      if (override) process.env.OPENCLAW_GATEWAY_PASSWORD = override;
      else delete process.env.OPENCLAW_GATEWAY_PASSWORD;
      const request = t.mock.method(globalThis, "fetch", async () =>
        Response.json({ ok: true, result: { id: "test-job" } })
      );
      const result = preflight ? await checkCronToolAvailable() : await createAgentCronJob({
        name: "test/auth",
        schedule: { kind: "every", everyMs: 300_000 },
        sessionTarget: "isolated",
        agentId: "test-agent",
        payload: { kind: "agentTurn", message: "test prompt" },
        enabled: true,
      });
      assert.equal(result.ok, true);
      assert.equal(request.mock.callCount(), 1);
      const [, init] = request.mock.calls[0].arguments;
      assert.equal(init.headers.Authorization, `Bearer ${expected}`);
    });
  }
});
