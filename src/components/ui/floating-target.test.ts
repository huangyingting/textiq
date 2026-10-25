import assert from "node:assert/strict";
import { test } from "node:test";

import { containsFloatingTarget } from "./floating-target";

function containerWith(child: Node, owner = "parent"): HTMLElement {
  return {
    contains: (node: Node) => node === child,
    getAttribute: () => "true",
    closest: () => ({ getAttribute: () => owner }),
  } as unknown as HTMLElement;
}

function portaledNode(owners: string): Node {
  return {
    nodeType: 1,
    closest: () => ({
      getAttribute: () => owners,
    }),
  } as unknown as Node;
}

test("floating target containment handles absent surfaces and direct children", () => {
  const child = {} as Node;
  const container = containerWith(child);
  assert.equal(containsFloatingTarget(null, child), false);
  assert.equal(containsFloatingTarget(container, null), false);
  assert.equal(containsFloatingTarget(container, child), true);
});

test("floating target containment follows explicit nested owners and text targets", () => {
  const trigger = {} as Node;
  const innerMenu = portaledNode("parent child grandchild");
  const text = { nodeType: 3, parentElement: innerMenu } as unknown as Node;
  assert.equal(containsFloatingTarget(containerWith(trigger), text), true);
});

test("floating target containment rejects unrelated and missing owners", () => {
  const container = containerWith({} as Node);
  assert.equal(
    containsFloatingTarget(container, portaledNode("unrelated child")),
    false,
  );
  const unrelated = { nodeType: 1, closest: () => null } as unknown as Node;
  assert.equal(containsFloatingTarget(container, unrelated), false);
  assert.equal(containsFloatingTarget(container, portaledNode("")), false);
});
