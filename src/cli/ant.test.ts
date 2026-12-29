import { it } from "node:test";
import assert from "node:assert/strict";
import { printAnt } from "./ant.js";

it("selects at least eight distinct quotes across the random range", (t) => {
  let value = 0;
  t.mock.method(Math, "random", () => value);
  const quotes = new Set<string>();
  let output = "";
  t.mock.method(process.stdout, "write", (chunk: string) => {
    output += chunk;
    return true;
  });
  for (let i = 0; i < 20; i++) {
    value = i / 20;
    output = "";
    printAnt();
    const quote = output.trim().split("\n").at(-1)!;
    assert.ok(quote.length > 10);
    quotes.add(quote);
  }
  assert.ok(quotes.size >= 8);
});
