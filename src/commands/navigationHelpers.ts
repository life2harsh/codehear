import { Node } from "web-tree-sitter";

export type Direction = "next" | "previous";

export const getNamedSiblings = (node: Node): Node[] => {
  const parent = node.parent;
  if (!parent) {
    return [node];
  }

  const siblings: Node[] = [];
  for (let i = 0; i < parent.namedChildCount; i += 1) {
    const child = parent.namedChild(i);
    if (child) {
      siblings.push(child);
    }
  }

  return siblings;
};

export const findSibling = (node: Node, direction: Direction): Node | undefined => {
  const siblings = getNamedSiblings(node);
  const index = siblings.findIndex((candidate) => candidate.id === node.id);
  if (index < 0) {
    return undefined;
  }

  if (direction === "next") {
    return siblings[index + 1];
  }

  return siblings[index - 1];
};
