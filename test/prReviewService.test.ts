import { strict as assert } from "node:assert";
import { parseDiffStats, parseStatusChangedFiles } from "../src/workflows/prReviewService";

describe("prReviewService parsers", () => {
  it("parses git status porcelain lines without truncating unstaged paths", () => {
    const output = [
      " M src/unstaged.ts",
      "M  src/staged.ts",
      "?? src/new-file.ts",
      "R  src/old-name.ts -> src/new-name.ts",
      "",
    ].join("\n");

    const files = parseStatusChangedFiles(output);

    assert.deepEqual(files, ["src/unstaged.ts", "src/staged.ts", "src/new-file.ts", "src/new-name.ts"]);
  });

  it("parses quoted paths with spaces from git status porcelain", () => {
    const output = [
      " M \"src/file with spaces.ts\"",
      "R  \"src/old path.ts\" -> \"src/new path.ts\"",
      "",
    ].join("\n");

    const files = parseStatusChangedFiles(output);

    assert.deepEqual(files, ["src/file with spaces.ts", "src/new path.ts"]);
  });

  it("parses numstat output including rename and binary rows", () => {
    const output = [
      "10\t2\tsrc/file.ts",
      "5\t1\tsrc/old.ts\tsrc/new.ts",
      "-\t-\tsrc/binary.bin",
      "",
    ].join("\n");

    const stats = parseDiffStats(output);

    assert.deepEqual(stats.get("src/file.ts"), { added: 10, deleted: 2 });
    assert.deepEqual(stats.get("src/new.ts"), { added: 5, deleted: 1 });
    assert.deepEqual(stats.get("src/binary.bin"), { added: 0, deleted: 0 });
  });
});
