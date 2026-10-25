import assert from "node:assert/strict";
import test from "node:test";

import {
  HEADER_SUPPRESSED_PATH_PREFIXES,
  shouldRenderAppHeader,
  usesWorkspaceFrame,
} from "./header-gate";

test("header gate keeps route-specific suppression explicit", () => {
  assert.deepEqual(HEADER_SUPPRESSED_PATH_PREFIXES, ["/embed", "/present"]);
});

test("header gate suppresses full-screen render/editor routes", () => {
  assert.equal(shouldRenderAppHeader("/embed/share-1"), false);
  assert.equal(shouldRenderAppHeader("/present/share-1"), false);
  assert.equal(shouldRenderAppHeader("/present/share-1/embed"), false);
  assert.equal(shouldRenderAppHeader("/app/documents/doc-1/slides"), false);
  assert.equal(shouldRenderAppHeader("/app/documents/doc-1/slides/"), false);
  assert.equal(shouldRenderAppHeader("/app/documents/doc-1"), false);
});

test("header gate renders the app header on public and app routes", () => {
  assert.equal(shouldRenderAppHeader("/"), true);
  assert.equal(shouldRenderAppHeader("/app"), true);
  assert.equal(shouldRenderAppHeader("/app/settings/billing"), true);
  assert.equal(shouldRenderAppHeader("/share/share-1"), true);
});

test("workspace frame excludes public, embedded, and full-bleed editing routes", () => {
  for (const pathname of [
    "/app",
    "/app/workspaces",
    "/app/settings/billing",
    "/app/trash",
    "/app/brands",
  ]) {
    assert.equal(usesWorkspaceFrame(pathname), true, pathname);
  }
  for (const pathname of [
    "/",
    "/login",
    "/share/share-1",
    "/app/documents/doc-1",
    "/app/documents/doc-1/slides",
    "/present/share-1",
    "/application",
    null,
    undefined,
  ]) {
    assert.equal(usesWorkspaceFrame(pathname), false, String(pathname));
  }
});
