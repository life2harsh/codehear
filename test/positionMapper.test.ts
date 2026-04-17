import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { toTreeSitterPoint, toVscodePosition, toVscodeRange } from "../src/semantic/positionMapper";

describe("positionMapper", () => {
  it("maps VS Code position to Tree-sitter point", () => {
    const point = toTreeSitterPoint(new vscode.Position(4, 12));
    assert.deepEqual(point, { row: 4, column: 12 });
  });

  it("maps point back to VS Code position", () => {
    const position = toVscodePosition({ row: 8, column: 3 });
    assert.equal(position.line, 8);
    assert.equal(position.character, 3);
  });

  it("creates VS Code ranges from point coordinates", () => {
    const range = toVscodeRange({ row: 1, column: 2 }, { row: 6, column: 9 });
    assert.equal(range.start.line, 1);
    assert.equal(range.start.character, 2);
    assert.equal(range.end.line, 6);
    assert.equal(range.end.character, 9);
  });
});
