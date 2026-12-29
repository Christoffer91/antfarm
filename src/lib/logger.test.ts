import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { join } from "node:path";
import { temporaryHome } from "../test-support/home.js";

const { home, restore } = temporaryHome();
after(restore);
const { log, logger, formatEntry, readRecentLogs } = await import("./logger.js");

describe("logger", () => {
  it("writes context synchronously and returns only the requested tail", async () => {
    const location = join(home, ".openclaw", "antfarm", "logs", "workflow.log");
    log("info", "older entry");
    assert.match(fs.readFileSync(location, "utf8"), /\[INFO\] older entry\n$/);
    for (const level of ["info", "warn", "error", "debug"] as const) {
      logger[level]("message", { workflowId: "build", runId: "12345678-abcd", stepId: "compile" });
    }
    const lines = await readRecentLogs(4);
    assert.deepEqual(lines.map(line => line.slice(line.indexOf("["))), [
      "[INFO] [build] [12345678] [compile] message",
      "[WARN] [build] [12345678] [compile] message",
      "[ERROR] [build] [12345678] [compile] message",
      "[DEBUG] [build] [12345678] [compile] message",
    ]);
  });

  it("keeps a failed write from interrupting the caller", (t) => {
    const write = t.mock.method(fs, "appendFileSync", () => { throw new Error("disk full"); });
    assert.doesNotThrow(() => logger.error("failed run"));
    assert.equal(write.mock.callCount(), 1);
  });

  describe("formatEntry()", () => {
    it("formats a basic entry with timestamp and level", () => {
      const result = formatEntry({
        timestamp: "2026-01-01T00:00:00.000Z",
        level: "info",
        message: "hello world",
      });
      assert.equal(result, "2026-01-01T00:00:00.000Z [INFO] hello world");
    });

    it("includes workflowId when provided", () => {
      const result = formatEntry({
        timestamp: "2026-01-01T00:00:00.000Z",
        level: "warn",
        workflowId: "my-workflow",
        message: "warning msg",
      });
      assert.equal(
        result,
        "2026-01-01T00:00:00.000Z [WARN] [my-workflow] warning msg"
      );
    });

    it("includes runId (truncated to 8 chars) when provided", () => {
      const result = formatEntry({
        timestamp: "2026-01-01T00:00:00.000Z",
        level: "error",
        runId: "abcdef01-2345-6789-abcd-ef0123456789",
        message: "error msg",
      });
      assert.equal(
        result,
        "2026-01-01T00:00:00.000Z [ERROR] [abcdef01] error msg"
      );
    });

    it("includes stepId when provided", () => {
      const result = formatEntry({
        timestamp: "2026-01-01T00:00:00.000Z",
        level: "debug",
        stepId: "step-build",
        message: "debug msg",
      });
      assert.equal(
        result,
        "2026-01-01T00:00:00.000Z [DEBUG] [step-build] debug msg"
      );
    });

    it("includes all context fields in correct order", () => {
      const result = formatEntry({
        timestamp: "2026-01-01T00:00:00.000Z",
        level: "info",
        workflowId: "wf",
        runId: "12345678-xxxx",
        stepId: "step1",
        message: "full context",
      });
      assert.equal(
        result,
        "2026-01-01T00:00:00.000Z [INFO] [wf] [12345678] [step1] full context"
      );
    });
  });
});
