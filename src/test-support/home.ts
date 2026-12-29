import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { mock } from "node:test";

// Set up before importing modules that compute paths at module scope.
export function temporaryHome() {
  const home = mkdtempSync(join(os.tmpdir(), "antfarm-test-"));
  const homedir = mock.method(os, "homedir", () => home);
  const overrides = ["OPENCLAW_STATE_DIR", "OPENCLAW_CONFIG_PATH", "OPENCLAW_GATEWAY_PASSWORD"];
  const previous = overrides.map(key => [key, process.env[key]] as const);
  for (const key of overrides) delete process.env[key];
  return {
    home,
    restore() {
      homedir.mock.restore();
      for (const [key, value] of previous) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      rmSync(home, { recursive: true, force: true });
    },
  };
}
