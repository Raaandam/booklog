const { findPageRange, makePageRange, validatePageRange, withSummaryText } = require("./summary");

const { findBackground, getBackground } = require("./appearance");

const DEFAULT_SETTINGS = Object.freeze({
  mode: "chapter",
  chapterCount: 12,
  pageCount: 240,
  background: getBackground().id,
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
        summary: "Mary Lennox discovers a locked garden on her uncle's estate. With help from Dickon and her cousin Colin, she brings it back to life. The children grow stronger together, and Colin surprises his father by walking unaided.",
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
    lastBookId: book.id,
  };
}

function resolveSettings(defaults, overrides = {}) {
  const mode = overrides.mode ?? defaults.mode ?? DEFAULT_SETTINGS.mode;
  const chapterCount = overrides.chapterCount ?? defaults.chapterCount ?? DEFAULT_SETTINGS.chapterCount;
  const pageCount = overrides.pageCount ?? defaults.pageCount ?? DEFAULT_SETTINGS.pageCount;
  const bookBackground = findBackground(overrides.background);
  const background = bookBackground ?? getBackground(defaults.background);
  return {
    mode,
    chapterCount,
    pageCount,
    background: background.id,
    count: mode === "chapter" ? chapterCount : pageCount,
    sources: {
      mode: overrides.mode == null ? "app" : "book",
      chapterCount: overrides.chapterCount == null ? "app" : "book",
      pageCount: overrides.pageCount == null ? "app" : "book",
      background: bookBackground ? "book" : "app",
    },
  };
}

function currentSection(book, defaults) {
  const { mode, count } = resolveSettings(defaults, book.settings);
  const index = Math.min(Math.max(book.positions[mode] ?? 1, 1), count);
  return { mode, count, index, section: readSection(book, mode, index) };
}

function readSection(book, mode, index) {
  const section = book.sections[mode][index] ?? EMPTY_SECTION;
  const range = mode === "page" ? findPageRange(book, index) : undefined;
  return range ? {
    ...section,
    summary: range.summary,
    summaryAddedAt: range.summaryAddedAt,
    summaryEditedAt: range.summaryEditedAt,
  } : section;
}

function updateBook(state, bookId, transform) {
  return {
    ...state,
    books: state.books.map((book) => (book.id === bookId ? transform(book) : book)),
  };
}

function openBook(state, bookId) {
  return {
    ...state,
    activeBookId: bookId,
    lastBookId: bookId ?? state.activeBookId ?? state.lastBookId,
  };
}

function deleteBook(state, bookId) {
  const removed = state.books.find((book) => book.id === bookId);
  if (!removed) return state;
  const books = state.books.filter((book) => book.id !== bookId);
  const activeBookId = state.activeBookId === bookId ? null : state.activeBookId;
  return {
    ...state,
    books,
    activeBookId,
    lastBookId: books.find((book) => book.id === state.lastBookId)?.id ?? activeBookId ?? books[0]?.id ?? null,
    journal: (state.journal ?? []).map((entry) => {
      if (entry.bookId !== bookId) return entry;
      const { bookId: formerId, ...rest } = entry;
      return { ...rest, formerBookTitle: removed.title };
    }),
  };
}

function updateBookSummary(state, bookId, summary, now = Date.now()) {
  return updateBook(state, bookId, (book) =>
    withSummaryText({ summary: "", ...book }, summary, now));
}

function readingLog(book) {
  const rows = [];
  for (const mode of ["chapter", "page"]) {
    for (const [key, section] of Object.entries(book.sections[mode])) {
      const index = Number(key);
      const grouped = mode === "page" && findPageRange(book, index);
      if (section.notes.length || (!grouped && section.summary.trim())) {
        rows.push({ ...section, mode, index, summary: grouped ? "" : section.summary });
      }
    }
  }
  for (const range of book.pageRanges ?? []) {
    if (range.summary.trim()) {
      rows.push({ ...range, mode: "page", index: range.start, notes: [] });
    }
  }
  return rows.sort((a, b) => a.mode === b.mode ? a.index - b.index : a.mode === "chapter" ? -1 : 1);
}

function saveEntry(state, { id, body, bookId }, now = Date.now()) {
  const entries = state.journal ?? [];
  const text = body.trim();
  if (!text) return state;
  if (id) {
    return {
      ...state,
      journal: entries.map((entry) => entry.id === id ? { ...entry, body: text } : entry),
    };
  }
  const book = state.books.find((item) => item.id === bookId);
  const entry = { id: createId(), body: text, createdAt: now };
  if (book) {
    const { mode, index } = currentSection(book, state.defaults);
    Object.assign(entry, { bookId, mode, index });
  }
  return { ...state, journal: [entry, ...entries] };
}

function deleteEntry(state, id) {
  return { ...state, journal: (state.journal ?? []).filter((entry) => entry.id !== id) };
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

function addPageRange(state, bookId, start, end, now = Date.now()) {
  return updateBook(state, bookId, (book) => {
    const { pageCount } = resolveSettings(state.defaults, book.settings);
    if (validatePageRange(book, start, end, pageCount)) return book;

    const page = Math.min(Math.max(book.positions.page ?? 1, 1), pageCount);
    return {
      ...book,
      pageRanges: [...(book.pageRanges ?? []), makePageRange(book, start, end, now)],
      positions: page < start || page > end ? { ...book.positions, page: start } : book.positions,
    };
  });
}

function removePageRange(state, bookId, start, end) {
  return updateBook(state, bookId, (book) => {
    const range = book.pageRanges?.find((entry) => entry.start === start && entry.end === end);
    if (!range) return book;

    const updated = { ...book, pageRanges: book.pageRanges.filter((entry) => entry !== range) };
    if (range.summary.trim()) {
      updated.savedPageRanges = [...(book.savedPageRanges ?? []), range];
    }
    return updated;
  });
}

function updateSection(state, bookId, mode, index, { summary, ...changes }, now = Date.now()) {
  return updateBook(state, bookId, (book) => {
    const section = book.sections[mode][index] ?? EMPTY_SECTION;
    const range = mode === "page" ? findPageRange(book, index) : undefined;
    const updated = { ...book };
    let sectionWithSummary = section;

    if (summary !== undefined) {
      if (range) {
        const revised = withSummaryText(range, summary, now);
        if (revised !== range) {
          updated.pageRanges = book.pageRanges.map((entry) => entry === range ? revised : entry);
        }
      } else {
        sectionWithSummary = withSummaryText(section, summary, now);
      }
    }

    if (sectionWithSummary !== section || Object.keys(changes).length) {
      updated.sections = {
        ...book.sections,
        [mode]: {
          ...book.sections[mode],
          [index]: { ...sectionWithSummary, ...changes },
        },
      };
    }
    return updated;
  });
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
  deleteBook,
  updateBookSummary,
  readingLog,
  saveEntry,
  deleteEntry,
  updateAppSettings,
  updateBookSettings,
  navigateTo,
  addPageRange,
  removePageRange,
  updateSection,
  saveNote,
  deleteNote,
  parseCount,
  parseStoredState,
};
