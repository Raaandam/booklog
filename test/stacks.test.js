const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  addPageRange, createBook, createInitialState, deleteBook, deleteEntry, navigateTo, openBook,
  parseStoredState, readingLog, saveEntry, saveNote, updateBookSettings, updateBookSummary, updateSection,
} = require("../model");

const reload = (state) => parseStoredState(JSON.stringify(state));
const notebook = () => createBook(createInitialState(), { title: "North", author: "" }, "north");

test("editing another book on the shelf keeps the current book and its writing", () => {
  const state = openBook(notebook(), null);
  const original = state.books[0];
  const updated = reload(updateBookSettings(state, original.id, original.settings, { title: "Garden", author: "Burnett" }));
  assert.deepEqual(updated.books[0], { ...original, title: "Garden", author: "Burnett" });
  assert.equal(updated.activeBookId, null);
  assert.equal(updated.lastBookId, "north");
  assert.equal(deleteBook(updated, original.id).lastBookId, "north");
});

test("deleting a book keeps its dated journal entries and the other books", () => {
  let state = navigateTo(notebook(), "north", "chapter", 4);
  state = saveEntry(state, { bookId: "north", body: "A new idea" }, 123);
  state = saveEntry(state, { body: "Personal" }, 456);
  const next = reload(deleteBook(openBook(state, null), "north"));
  assert.deepEqual(next.books, [state.books[0]]);
  assert.equal(next.lastBookId, state.books[0].id);
  assert.equal(next.activeBookId, null);
  assert.deepEqual(next.journal[0], state.journal[0]);
  assert.deepEqual(next.journal[1], {
    id: state.journal[1].id, body: "A new idea", createdAt: 123, formerBookTitle: "North", mode: "chapter", index: 4,
  });
  assert.equal(deleteBook(next, "north"), next);
});

test("deleting the last book survives a reload without restoring the sample", () => {
  const state = createInitialState();
  const empty = reload(deleteBook(state, state.activeBookId));
  assert.deepEqual(empty.books, []);
  assert.equal(empty.activeBookId, null);
  assert.equal(empty.lastBookId, null);
  assert.equal(createBook(empty, { title: "New", author: "" }, "new").lastBookId, "new");
});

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
