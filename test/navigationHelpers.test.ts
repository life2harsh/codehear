import { strict as assert } from "node:assert";
import { findSibling, getNamedSiblings } from "../src/commands/navigationHelpers";

interface MockNode {
  id: number;
  parent: MockNode | null;
  namedChildCount: number;
  namedChild: (index: number) => MockNode | null;
}

const createTree = (): { root: MockNode; first: MockNode; second: MockNode; third: MockNode } => {
  const root: MockNode = {
    id: 1,
    parent: null,
    namedChildCount: 0,
    namedChild: () => null,
  };

  const first: MockNode = { id: 2, parent: root, namedChildCount: 0, namedChild: () => null };
  const second: MockNode = { id: 3, parent: root, namedChildCount: 0, namedChild: () => null };
  const third: MockNode = { id: 4, parent: root, namedChildCount: 0, namedChild: () => null };

  const children = [first, second, third];
  root.namedChildCount = children.length;
  root.namedChild = (index: number) => children[index] ?? null;

  return { root, first, second, third };
};

describe("navigationHelpers", () => {
  it("returns named siblings from parent", () => {
    const { second } = createTree();
    const siblings = getNamedSiblings(second as never);
    assert.equal(siblings.length, 3);
  });

  it("finds next and previous siblings", () => {
    const { first, second, third } = createTree();

    const next = findSibling(second as never, "next");
    const previous = findSibling(second as never, "previous");

    assert.equal(next?.id, third.id);
    assert.equal(previous?.id, first.id);
  });

  it("returns undefined at sibling boundaries", () => {
    const { first, third } = createTree();

    assert.equal(findSibling(first as never, "previous"), undefined);
    assert.equal(findSibling(third as never, "next"), undefined);
  });
});
