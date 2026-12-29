import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { it } from "node:test";
import { home } from "../dist/test-support/database.js";

const { uninstallWorkflow } = await import("../dist/installer/uninstall.js");
const { resolveOpenClawConfigPath, resolveOpenClawStateDir } = await import("../dist/installer/paths.js");

it("uninstalls the workflow agent and its sessions while preserving other agents", async (t) => {
  const state = path.join(home, ".openclaw");
  const config = path.join(state, "openclaw.json");
  assert.equal(resolveOpenClawStateDir(), state);
  assert.equal(resolveOpenClawConfigPath(), config);
  const agent = path.join(state, "agents", "bug-fix_triager");
  const other = path.join(state, "agents", "main", "agent");
  await fs.mkdir(path.join(agent, "agent"), { recursive: true });
  await fs.mkdir(path.join(agent, "sessions"));
  await fs.mkdir(other, { recursive: true });
  await fs.writeFile(path.join(agent, "sessions", "session.json"), "{}");
  await fs.writeFile(config, JSON.stringify({ agents: { list: [
    { id: "bug-fix_triager", agentDir: path.join(agent, "agent") },
    { id: "main", agentDir: other },
  ] } }));
  t.mock.method(globalThis, "fetch", async () => Response.json({ ok: true, result: { jobs: [] } }));

  await uninstallWorkflow({ workflowId: "bug-fix", removeGuidance: false });

  await assert.rejects(fs.access(agent), { code: "ENOENT" });
  await fs.access(other);
  assert.deepEqual(JSON.parse(await fs.readFile(config, "utf8")).agents.list, [{ id: "main", agentDir: other }]);
});
