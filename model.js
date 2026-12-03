const DEFAULT_SETTINGS = Object.freeze({
  mode: "chapter",
  chapterCount: 12,
  pageCount: 240,
});

const EMPTY_SECTION = Object.freeze({
  title: "",
  summary: "",
  notes: Object.freeze([]),
});

const STORAGE_KEY = "booklog-v1";

function createInitialState() {
  return {
    defaults: { ...DEFAULT_SETTINGS },
    activeBookId: "the-secret-garden",
    books: [
      {
        id: "the-secret-garden",
        title: "The Secret Garden",
        author: "Frances Hodgson Burnett",
        settings: { chapterCount: 27 },
        positions: { chapter: 1, page: 1 },
        sections: {
          chapter: {
            1: {
              title: "There Is No One Left",
              summary:
                "Mary Lennox grows up in India with little attention from her parents. When cholera strikes the household, she wakes to find herself alone. The chapter introduces a child accustomed to being cared for but almost entirely unknown to the people around her.",
              notes: [
                {
                  id: "sample-note",
                  title: "An unlikable beginning",
                  body: "Mary's blunt introduction leaves room to watch her change. I want to notice when she first takes an interest in something beyond herself.",
                },
              ],
            },
          },
          page: {},
        },
      },
    ],
  };
}

function createId() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function createBook(state, { title, author }, id = createId()) {
  const book = {
    id,
    title: title.trim(),
    author: author.trim(),
    settings: {},
    positions: { chapter: 1, page: 1 },
    sections: { chapter: {}, page: {} },
  };
  return {
    ...state,
    books: [...state.books, book],
    activeBookId: book.id,
  };
}

function resolveSettings(defaults, overrides = {}) {
  const mode = overrides.mode ?? defaults.mode ?? DEFAULT_SETTINGS.mode;
  const chapterCount = overrides.chapterCount ?? defaults.chapterCount ?? DEFAULT_SETTINGS.chapterCount;
  const pageCount = overrides.pageCount ?? defaults.pageCount ?? DEFAULT_SETTINGS.pageCount;
  return {
    mode,
    chapterCount,
    pageCount,
    count: mode === "chapter" ? chapterCount : pageCount,
    sources: {
      mode: overrides.mode == null ? "app" : "book",
      chapterCount: overrides.chapterCount == null ? "app" : "book",
      pageCount: overrides.pageCount == null ? "app" : "book",
    },
  };
}

function currentSection(book, defaults) {
  const { mode, count } = resolveSettings(defaults, book.settings);
  const index = Math.min(Math.max(book.positions[mode] ?? 1, 1), count);
  return { mode, count, index, section: readSection(book, mode, index) };
}

function readSection(book, mode, index) {
  return book.sections[mode][index] ?? EMPTY_SECTION;
}

function updateBook(state, bookId, transform) {
  return {
    ...state,
    books: state.books.map((book) => (book.id === bookId ? transform(book) : book)),
  };
}

function openBook(state, bookId) {
  return { ...state, activeBookId: bookId };
}

function updateAppSettings(state, settings) {
  return { ...state, defaults: { ...DEFAULT_SETTINGS, ...settings } };
}

function updateBookSettings(state, bookId, settings, details) {
  return updateBook(state, bookId, (book) => ({
    ...book,
    ...details,
    settings: { ...settings },
  }));
}

function navigateTo(state, bookId, mode, index) {
  return updateBook(state, bookId, (book) => {
    const settings = resolveSettings(state.defaults, book.settings);
    const count = mode === "chapter" ? settings.chapterCount : settings.pageCount;
    return {
      ...book,
      positions: { ...book.positions, [mode]: Math.min(Math.max(index, 1), count) },
    };
  });
}

function updateSection(state, bookId, mode, index, changes) {
  return updateBook(state, bookId, (book) => ({
    ...book,
    sections: {
      ...book.sections,
      [mode]: {
        ...book.sections[mode],
        [index]: { ...readSection(book, mode, index), ...changes },
      },
    },
  }));
}

function saveNote(state, bookId, mode, index, { id, title, body }) {
  const book = state.books.find((entry) => entry.id === bookId);
  const { notes } = readSection(book, mode, index);
  const note = { id: id ?? createId(), title: title.trim(), body: body.trim() };
  const entries = id
    ? notes.map((entry) => (entry.id === id ? note : entry))
    : [...notes, note];
  return updateSection(state, bookId, mode, index, { notes: entries });
}

function deleteNote(state, bookId, mode, index, noteId) {
  const book = state.books.find((entry) => entry.id === bookId);
  const { notes } = readSection(book, mode, index);
  return updateSection(state, bookId, mode, index, {
    notes: notes.filter((note) => note.id !== noteId),
  });
}

function parseCount(value) {
  if (!/^\d+$/.test(value.trim())) return undefined;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 1 ? count : undefined;
}

function parseStoredState(value) {
  if (value == null) return createInitialState();
  const state = JSON.parse(value);
  if (!Array.isArray(state?.books) || !state.defaults) {
    throw new Error("Invalid Booklog data");
  }
  return state;
}

module.exports = {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  createInitialState,
  createBook,
  resolveSettings,
  currentSection,
  readSection,
  openBook,
  updateAppSettings,
  updateBookSettings,
  navigateTo,
  updateSection,
  saveNote,
  deleteNote,
  parseCount,
  parseStoredState,
};
