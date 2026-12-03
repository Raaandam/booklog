const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getBackground } = require("../appearance");
const {
  createBook, createInitialState, parseStoredState, resolveSettings, updateAppSettings, updateBookSettings,
} = require("../model");

test("existing notebooks open with the original parchment background", () => {
  const legacy = createInitialState();
  delete legacy.defaults.background;
  const restored = parseStoredState(JSON.stringify(legacy));
  const settings = resolveSettings(restored.defaults, restored.books[0].settings);
  assert.equal(settings.background, "parchment");
  assert.equal(settings.sources.background, "app");
  assert.equal(getBackground(settings.background).paper, "#F6F1E8");
});

test("book backgrounds follow app defaults until overridden and retain the override after a reload", () => {
  let state = createBook(createInitialState(), { title: "Notebook", author: "" }, "notebook");
  const book = () => state.books.find((entry) => entry.id === "notebook");
  const background = () => resolveSettings(state.defaults, book().settings);

  state = updateAppSettings(state, { ...state.defaults, background: "sage" });
  assert.equal(background().background, "sage");
  assert.equal(background().sources.background, "app");

  state = updateBookSettings(state, "notebook", { background: "slate-blue" }, { title: "New title" });
  state = updateBookSettings(state, "notebook", { ...book().settings, chapterCount: 42 });
  state = updateAppSettings(state, { ...state.defaults, background: "rose" });
  state = parseStoredState(JSON.stringify(state));
  assert.equal(background().background, "slate-blue");
  assert.equal(background().sources.background, "book");
  assert.equal(background().chapterCount, 42);
  assert.equal(book().title, "New title");

  state = updateBookSettings(state, "notebook", { chapterCount: 42 });
  assert.equal(background().background, "rose");
  assert.equal(background().sources.background, "app");
  assert.equal(background().chapterCount, 42);
});

test("unknown backgrounds fall back to the available app preset", () => {
  const settings = resolveSettings({ background: "sage" }, { background: "missing" });
  assert.equal(settings.background, "sage");
  assert.equal(settings.sources.background, "app");
  assert.equal(resolveSettings({ background: "missing" }).background, "parchment");
});
