/** Tests physical containment or the explicitly registered overlay branch. */
export function containsFloatingTarget(
  container: HTMLElement | null,
  target: Node | null,
): boolean {
  if (!container) return false;
  if (!target) return false;
  if (container.contains(target)) return true;
  if (container.getAttribute("data-floating-panel") !== "true") return false;
  const owner = container
    .closest("[data-ds-overlay-root]")
    ?.getAttribute("data-ds-overlay-root");
  const element =
    target.nodeType === 1 ? (target as Element) : target.parentElement;
  const path = element
    ?.closest("[data-ds-overlay-owners]")
    ?.getAttribute("data-ds-overlay-owners");
  return Boolean(owner && path?.split(" ").includes(owner));
}
