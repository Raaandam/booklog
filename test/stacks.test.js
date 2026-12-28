const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  addPageRange, createBook, createInitialState, deleteEntry, navigateTo, openBook,
  parseStoredState, readingLog, saveEntry, saveNote, updateBookSummary, updateSection,
} = require("../model");

const reload = (state) => parseStoredState(JSON.stringify(state));
const notebook = () => createBook(createInitialState(), { title: "North", author: "" }, "north");

test("the shelf remembers the last book after restart and repeated visits", () => {
  let state = navigateTo(notebook(), "north", "chapter", 4);
  assert.equal(state.lastBookId, "north");
  delete state.lastBookId;
  state = openBook(reload(state), null);
  state = openBook(reload(state), null);
  assert.equal(state.activeBookId, null);
  assert.equal(state.lastBookId, "north");
  assert.equal(state.books[1].positions.chapter, 4);
  assert.equal(openBook(openBook(state, state.books[0].id), null).lastBookId, state.books[0].id);
});

test("book summaries and section summaries save independently on older books", () => {
  let state = updateSection(notebook(), "north", "chapter", 3, { summary: "A storm." });
  state = updateBookSummary(state, "north", "A long voyage.", 10);
  state = updateBookSummary(reload(state), "north", "A winter voyage.", 20);
  const book = reload(state).books[1];
  assert.equal(book.summary, "A winter voyage.");
  assert.equal(book.summaryAddedAt, 10);
  assert.equal(book.summaryEditedAt, 20);
  assert.equal(book.sections.chapter[3].summary, "A storm.");
});

test("the overview lists a combined summary once and preserves page notes", () => {
  let state = updateSection(notebook(), "north", "page", 4, { summary: "Rain." });
  state = saveNote(state, "north", "page", 4, { title: "", body: "Check the map." });
  state = addPageRange(state, "north", 2, 5);
  state = updateSection(state, "north", "chapter", 1, { summary: "Departure." });
  const rows = readingLog(reload(state).books[1]);
  assert.deepEqual(rows.map((row) => [row.index, row.summary]), [[1, "Departure."], [2, "Rain."], [4, ""]]);
  assert.equal(rows[1].end, 5);
  assert.equal(rows[2].notes[0].body, "Check the map.");
});

test("personal and book entries retain their dates and locations after edits", () => {
  let state = saveEntry(notebook(), { bookId: "north", body: "First reading" }, 10);
  const original = state.journal[0];
  state = navigateTo(state, "north", "chapter", 5);
  state = saveEntry(state, { body: "Personal" }, 20);
  state = saveEntry(reload(state), { id: original.id, body: " Revised " }, 30);
  assert.deepEqual(state.journal[1], { ...original, body: "Revised" });
  assert.equal(original.index, 1);
  assert.equal(original.bookId, "north");
  assert.equal(original.createdAt, 10);
  assert.equal(state.journal[0].bookId, undefined);
  assert.equal(saveEntry(state, { body: " " }), state);
  assert.deepEqual(deleteEntry(state, original.id).journal, [state.journal[0]]);
});
