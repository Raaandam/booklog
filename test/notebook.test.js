const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  createBook, createInitialState, currentSection, deleteNote, navigateTo,
  parseCount, parseStoredState, readSection, resolveSettings, saveNote,
  updateAppSettings, updateBookSettings, updateSection,
} = require('../model');

function addNotebook(state, id) {
  return createBook(state, { title: id, author: '' }, id);
}

function getBook(state, id) {
  return state.books.find((book) => book.id === id);
}

test('each book inherits or overrides each setting independently', () => {
  let state = addNotebook(addNotebook(createInitialState(), 'A'), 'B');
  state = updateBookSettings(state, 'A', { chapterCount: 7 });
  state = updateAppSettings(state, { mode: 'page', chapterCount: 15, pageCount: 320 });
  const resolved = (id) => resolveSettings(state.defaults, getBook(state, id).settings);
  assert.equal(resolved('A').mode, 'page');
  assert.equal(resolved('A').chapterCount, 7);
  assert.equal(resolved('A').count, 320);
  assert.equal(resolved('B').chapterCount, 15);
  state = updateBookSettings(state, 'A', { mode: 'chapter', chapterCount: 7 });
  assert.equal(resolved('A').count, 7);
  assert.equal(resolved('B').mode, 'page');
  state = updateBookSettings(state, 'A', { mode: 'chapter' });
  assert.equal(resolved('A').count, 15);
  state = updateBookSettings(state, 'A', {});
  assert.deepEqual(resolved('A'), resolved('B'));
});

test('mode switches and smaller section counts preserve writing and reading position', () => {
  let state = addNotebook(createInitialState(), 'A');
  state = navigateTo(state, 'A', 'chapter', 9);
  state = updateSection(state, 'A', 'chapter', 9, { title: 'The letter', summary: 'A letter arrives.' });
  state = saveNote(state, 'A', 'chapter', 9, { title: '', body: 'Watch the postmark.' });
  state = updateBookSettings(state, 'A', { chapterCount: 3 });
  const active = () => currentSection(getBook(state, 'A'), state.defaults);
  assert.equal(active().index, 3);
  state = updateBookSettings(state, 'A', { mode: 'page' });
  state = navigateTo(state, 'A', 'page', 9);
  assert.equal(active().section.summary, '');
  state = updateSection(state, 'A', 'page', 9, { summary: 'Page nine.' });
  state = updateBookSettings(state, 'A', {});
  state = parseStoredState(JSON.stringify(state));
  assert.equal(active().index, 9);
  assert.equal(active().section.title, 'The letter');
  assert.equal(active().section.summary, 'A letter arrives.');
  assert.equal(active().section.notes[0].body, 'Watch the postmark.');
  assert.equal(readSection(getBook(state, 'A'), 'page', 9).summary, 'Page nine.');
});

test('editing and deleting notes only affects the addressed section and book', () => {
  let state = addNotebook(addNotebook(createInitialState(), 'A'), 'B');
  const notes = (id, index) => readSection(getBook(state, id), 'chapter', index).notes;
  for (const [id, index] of [['A', 1], ['A', 2], ['B', 1]]) {
    state = saveNote(state, id, 'chapter', index, { title: 'Initial', body: 'Original note' });
  }
  const noteId = notes('A', 1)[0].id;
  state = saveNote(state, 'A', 'chapter', 1, { id: noteId, title: 'Revised', body: 'New text' });
  assert.equal(notes('A', 1).length, 1);
  assert.equal(notes('A', 1)[0].body, 'New text');
  state = deleteNote(state, 'A', 'chapter', 1, noteId);
  assert.equal(notes('A', 1).length, 0);
  assert.equal(notes('A', 2)[0].body, 'Original note');
  assert.equal(notes('B', 1)[0].body, 'Original note');
});

test('section counts accept positive whole numbers within the safe range', () => {
  assert.equal(parseCount(' 1200 '), 1200);
  for (const value of ['', '0', '-1', '2.5', '1e3', '9007199254740992', 'seven']) {
    assert.equal(parseCount(value), undefined);
  }
});
