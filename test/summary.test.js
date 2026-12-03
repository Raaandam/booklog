const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  addPageRange, createBook, createInitialState, currentSection, navigateTo,
  parseStoredState, readSection, removePageRange, saveNote, updateAppSettings,
  updateBookSettings, updateSection,
} = require('../model');
const { savedPageRangesFor, validatePageRange } = require('../summary');

function setup() {
  const state = updateAppSettings(createInitialState(), { mode: 'page', pageCount: 12 });
  return createBook(state, { title: 'Book', author: '' }, 'book');
}

function book(state) {
  return state.books.find((entry) => entry.id === 'book');
}

function page(state, index) {
  return readSection(book(state), 'page', index);
}

test('page ranges share edited summaries while titles and notes stay with their pages', () => {
  let state = setup();
  state = updateSection(state, 'book', 'page', 4, { summary: 'Fourth passage.' }, 100);
  state = updateSection(state, 'book', 'page', 2, { title: 'Opening', summary: 'Second passage.' }, 200);
  state = addPageRange(state, 'book', 2, 4, 300);
  assert.equal(currentSection(book(state), state.defaults).index, 2);
  assert.equal(page(state, 3).summary, 'Page 2\nSecond passage.\n\nPage 4\nFourth passage.');
  assert.equal(page(state, 3).summaryAddedAt, 300);
  assert.equal(page(state, 3).summaryEditedAt, undefined);

  state = navigateTo(state, 'book', 'page', 4);
  state = updateSection(state, 'book', 'page', 4, { summary: 'Revised range.', title: 'Closing' }, 400);
  state = saveNote(state, 'book', 'page', 3, { title: '', body: 'Third passage.' });
  state = parseStoredState(JSON.stringify(state));
  for (const index of [2, 3, 4]) {
    assert.equal(page(state, index).summary, 'Revised range.');
    assert.equal(page(state, index).summaryAddedAt, 300);
    assert.equal(page(state, index).summaryEditedAt, 400);
  }
  assert.equal(page(state, 2).title, 'Opening');
  assert.equal(page(state, 4).title, 'Closing');
  assert.equal(page(state, 3).notes[0].body, 'Third passage.');
  assert.equal(page(state, 4).notes.length, 0);
  assert.equal(page(state, 5).summary, '');
  assert.equal(readSection(book(state), 'chapter', 3).summary, '');
  assert.equal(readSection(state.books[0], 'page', 3).summary, '');

  state = removePageRange(state, 'book', 2, 4);
  assert.equal(page(state, 2).summary, 'Second passage.');
  assert.equal(page(state, 2).summaryAddedAt, 200);
  assert.equal(page(state, 3).summary, '');
  assert.equal(page(state, 3).notes[0].body, 'Third passage.');
  assert.equal(page(state, 4).summary, 'Fourth passage.');
  assert.equal(currentSection(book(state), state.defaults).index, 4);

  const saved = [{ start: 2, end: 4, summary: 'Revised range.', summaryAddedAt: 300, summaryEditedAt: 400 }];
  state = parseStoredState(JSON.stringify(state));
  assert.deepEqual(savedPageRangesFor(book(state), 2), saved);
  assert.deepEqual(savedPageRangesFor(book(state), 4), saved);
  assert.deepEqual(savedPageRangesFor(book(state), 5), []);
});

test('range bounds reject overlap and use the book’s effective page count', () => {
  let state = updateBookSettings(setup(), 'book', { pageCount: 10 });
  state = navigateTo(state, 'book', 'page', 3);
  state = addPageRange(state, 'book', 2, 4, 100);
  assert.equal(currentSection(book(state), state.defaults).index, 3);
  const original = book(state);

  for (const [start, end] of [[2, 2], [2, 1], [0, 3], [1, 11], [1.5, 5], [1, 2], [4, 5], [1, 5], [3, 4]]) {
    assert.notEqual(validatePageRange(original, start, end, 10), '');
    assert.equal(book(addPageRange(state, 'book', start, end, 200)), original);
  }
  state = addPageRange(state, 'book', 5, 10, 200);
  assert.equal(book(state).pageRanges.length, 2);
  assert.equal(currentSection(book(state), state.defaults).index, 5);
  state = removePageRange(state, 'book', 5, 10);
  assert.deepEqual(savedPageRangesFor(book(state), 5), []);
});

test('ranges spanning sparse page counts survive reductions and can still be separated', () => {
  const last = Number.MAX_SAFE_INTEGER;
  let state = updateBookSettings(setup(), 'book', { pageCount: last });
  state = updateSection(state, 'book', 'page', last, { summary: 'End.' }, 100);
  state = updateSection(state, 'book', 'page', last - 1, { summary: 'Before the end.' }, 200);
  state = addPageRange(state, 'book', 2, last, 300);
  const merged = `Page ${last - 1}\nBefore the end.\n\nPage ${last}\nEnd.`;
  assert.equal(page(state, 2).summary, merged);
  assert.equal(Object.keys(book(state).sections.page).length, 2);

  state = updateBookSettings(state, 'book', { pageCount: 3 });
  assert.equal(page(state, 3).summary, merged);
  state = removePageRange(state, 'book', 2, last);
  assert.equal(savedPageRangesFor(book(state), 3)[0].summary, merged);
  state = updateBookSettings(state, 'book', { pageCount: last });
  assert.equal(page(state, last).summary, 'End.');
});

test('dates record actual summary changes without assigning earlier dates to legacy summaries', () => {
  let state = setup();
  state = updateSection(state, 'book', 'chapter', 1, { summary: '  ' }, 100);
  assert.equal(readSection(book(state), 'chapter', 1).summaryAddedAt, undefined);
  state = updateSection(state, 'book', 'chapter', 1, { summary: 'New summary' }, 200);
  state = updateSection(state, 'book', 'chapter', 1, { title: 'New title', summary: 'New summary' }, 300);
  const chapter = () => readSection(book(state), 'chapter', 1);
  assert.equal(chapter().summaryAddedAt, 200);
  assert.equal(chapter().summaryEditedAt, undefined);
  state = updateSection(state, 'book', 'chapter', 1, { summary: 'Edited summary' }, 400);
  state = saveNote(state, 'book', 'chapter', 1, { title: '', body: 'A note' });
  assert.equal(chapter().summaryAddedAt, 200);
  assert.equal(chapter().summaryEditedAt, 400);

  const legacy = () => readSection(state.books[0], 'chapter', 1);
  state = updateSection(state, 'the-secret-garden', 'chapter', 1, { summary: legacy().summary }, 500);
  assert.equal(legacy().summaryAddedAt, undefined);
  assert.equal(legacy().summaryEditedAt, undefined);
  state = updateSection(state, 'the-secret-garden', 'chapter', 1, { summary: 'Legacy summary revised' }, 600);
  assert.equal(legacy().summaryAddedAt, undefined);
  assert.equal(legacy().summaryEditedAt, 600);
});
