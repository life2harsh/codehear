import { strict as assert } from "node:assert";
import { AliasResolver, normalizeNodeType } from "../src/semantic/aliasResolver";

describe("AliasResolver", () => {
  it("normalizes node type strings", () => {
    assert.equal(normalizeNodeType(" function_declaration "), "function_declaration");
    assert.equal(normalizeNodeType("\n call_expression\t"), "call_expression");
  });

  it("resolves direct aliases", () => {
    const resolver = new AliasResolver({
      javascript: {
        function_declaration: "function",
      },
    });

    assert.equal(resolver.resolve("javascript", "function_declaration"), "function");
  });

  it("uses heuristic mapping when alias is missing", () => {
    const resolver = new AliasResolver({});
    assert.equal(resolver.resolve("python", "while_statement"), "loop");
    assert.equal(resolver.resolve("python", "method_invocation"), "method");
  });

  it("falls back to unknown for unmatched nodes", () => {
    const resolver = new AliasResolver({});
    assert.equal(resolver.resolve("javascript", "opaque_unmapped_node"), "unknown");
  });
});
