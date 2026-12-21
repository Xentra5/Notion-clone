import test from "node:test";
import assert from "node:assert/strict";
import { workspaceStore } from "../store/workspace-store.ts";

test("switching pages clears fields and presence from the previous page", () => {
  workspaceStore.setState({
    activePage: {
      title: "Old page",
      pageId: "old-id",
      blocks: [{ id: "block-1", type: "paragraph", properties: { text: "old" } }],
      isStarred: true,
      permission: "Public",
      parentPageId: "parent-id",
    },
    collaborators: [{ id: "user-1", name: "A", email: "a@example.com", color: "blue" }],
    remoteCursors: [{ id: "user-1", name: "A", color: "blue", x: 1, y: 2 }],
  });

  workspaceStore.getState().setActivePage({ pageId: "new-id" });

  const state = workspaceStore.getState();
  assert.deepEqual(state.activePage, {
    title: "Getting Started with Notion",
    pageId: "new-id",
  });
  assert.deepEqual(state.collaborators, []);
  assert.deepEqual(state.remoteCursors, []);
});

test("partial updates to the current page preserve its other fields", () => {
  workspaceStore.setState({
    activePage: { title: "Current page", pageId: "same-id", permission: "Workspace" },
  });

  workspaceStore.getState().setActivePage({ title: "Renamed page" });

  assert.deepEqual(workspaceStore.getState().activePage, {
    title: "Renamed page",
    pageId: "same-id",
    permission: "Workspace",
  });
});

test("leaving a page resets page details to the workspace home defaults", () => {
  workspaceStore.setState({
    activePage: { title: "Current page", pageId: "same-id", permission: "Public" },
  });

  workspaceStore.getState().setActivePage({
    pageId: undefined,
    blocks: [],
    isStarred: false,
    permission: "Private",
    parentPageId: null,
  });

  assert.deepEqual(workspaceStore.getState().activePage, {
    title: "Getting Started with Notion",
    pageId: undefined,
    blocks: [],
    isStarred: false,
    permission: "Private",
    parentPageId: null,
  });
});
