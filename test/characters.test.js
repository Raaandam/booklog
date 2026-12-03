const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createBook, parseStoredState, updateAppSettings, updateBookSettings, updateSection } = require("../model");
const {
  characterTemplateError,
  readCharacterProfile,
  readCharacterTemplates,
  revertCharacterTemplate,
  saveCharacter,
  saveCharacterTemplate,
  setDefaultCharacterTemplate,
} = require("../characterProfiles");

function legacyState() {
  let state = { books: [], defaults: { mode: "chapter", chapterCount: 12, pageCount: 250 } };
  state = createBook(state, { title: "First book", author: "" }, "first");
  state = createBook(state, { title: "Second book", author: "" }, "second");
  return state;
}

function book(state, id = "first") {
  return state.books.find((entry) => entry.id === id);
}

function templatesFor(state, bookId = "first") {
  return readCharacterTemplates(state, book(state, bookId));
}

function profileFor(state, id = "mary", bookId = "first") {
  const character = book(state, bookId).characters.find((entry) => entry.id === id);
  return readCharacterProfile(character, templatesFor(state, bookId).templates);
}

function answer(template, fieldId, value) {
  return {
    fieldId,
    label: template.fields.find(({ id }) => id === fieldId).label,
    templateId: template.id,
    templateName: template.name,
    value,
  };
}

test("older notebooks inherit Standard and character profiles stay book-wide and book-specific", () => {
  let state = legacyState();
  const { templates, defaultId, usesAppDefault } = templatesFor(state);
  const [standard] = templates;
  assert.equal(defaultId, "standard");
  assert.equal(usesAppDefault, true);
  assert.deepEqual(standard.fields.map(({ id }) => id), ["role", "motivations", "traits", "relationships", "background", "arc"]);
  assert.equal(book(state).characters, undefined);

  state = updateSection(state, "first", "chapter", 1, { summary: "Chapter text" });
  state = saveCharacter(state, "first", {
    id: "mary",
    name: " Mary Lennox ",
    templateId: defaultId,
    answerChanges: [answer(standard, "traits", "Curious and stubborn.")],
  });
  state = updateBookSettings(state, "first", { mode: "page" }, { title: "Renamed book" });
  state = parseStoredState(JSON.stringify(state));

  assert.equal(book(state).characters[0].name, "Mary Lennox");
  assert.equal(profileFor(state).fields.find(({ fieldId }) => fieldId === "traits").value, "Curious and stubborn.");
  assert.equal(book(state).sections.chapter[1].summary, "Chapter text");
  assert.equal(book(state, "second").characters, undefined);
});

test("app templates, book customizations, and book-only templates resolve independently", () => {
  let state = legacyState();
  const [standard] = readCharacterTemplates(state).templates;
  state = saveCharacterTemplate(state, undefined, { ...standard, name: "Main character" });
  state = saveCharacterTemplate(state, "first", { ...standard, name: "First book character" });
  state = saveCharacterTemplate(state, "first", {
    id: "supporting",
    name: " Supporting cast ",
    fields: [{ id: "contribution", label: " Contribution " }],
  });

  assert.deepEqual(templatesFor(state).templates.map(({ name, source }) => [name, source]), [
    ["First book character", "override"],
    ["Supporting cast", "book"],
  ]);
  assert.deepEqual(templatesFor(state, "second").templates.map(({ name, source }) => [name, source]), [
    ["Main character", "app"],
  ]);

  state = saveCharacterTemplate(state, undefined, { ...standard, name: "Updated app template" });
  assert.equal(templatesFor(state).templates[0].name, "First book character");
  assert.equal(templatesFor(state, "second").templates[0].name, "Updated app template");
  state = revertCharacterTemplate(state, "first", "standard");
  assert.equal(templatesFor(state).templates[0].name, "Updated app template");
  assert.equal(templatesFor(state).templates[1].fields[0].label, "Contribution");
  assert.equal(revertCharacterTemplate(state, "first", "supporting"), state);
});

test("book defaults can override and inherit the app selection without changing existing profiles", () => {
  let state = legacyState();
  for (const [scope, id] of [[undefined, "general"], ["first", "local"]]) {
    state = saveCharacterTemplate(state, scope, { id, name: id, fields: [{ id: id + "-field", label: "Notes" }] });
  }
  state = saveCharacter(state, "first", { id: "mary", name: "Mary", templateId: "standard" });
  state = setDefaultCharacterTemplate(state, undefined, "general");
  state = updateAppSettings(state, { mode: "page" });
  assert.equal(templatesFor(state).defaultId, "general");
  assert.equal(templatesFor(state).usesAppDefault, true);

  state = setDefaultCharacterTemplate(state, "first", "local");
  state = setDefaultCharacterTemplate(state, undefined, "standard");
  assert.equal(templatesFor(state).defaultId, "local");
  assert.equal(templatesFor(state).usesAppDefault, false);
  assert.equal(templatesFor(state, "second").defaultId, "standard");
  assert.equal(setDefaultCharacterTemplate(state, "second", "local"), state);

  state = setDefaultCharacterTemplate(state, "first", null);
  assert.equal(templatesFor(state).defaultId, "standard");
  assert.equal(templatesFor(state).usesAppDefault, true);
  assert.equal(book(state).characters[0].templateId, "standard");
});

test("edits, template switches, and reversion preserve answers by field identity", () => {
  let state = legacyState();
  const [standard] = templatesFor(state).templates;
  const motivation = answer(standard, "motivations", "  She wants a place of her own.\nAnd friendship.  ");
  const arc = answer(standard, "arc", "She learns to care for others.");
  state = saveCharacter(state, "first", {
    id: "mary", name: "Mary", templateId: standard.id, answerChanges: [motivation, arc],
  });

  const bookVersion = {
    ...standard,
    fields: [
      { id: "motivations", label: "What they want" },
      { id: "book-appearance", label: "Appearance" },
    ],
  };
  state = saveCharacterTemplate(state, "first", bookVersion);
  let profile = profileFor(state);
  assert.equal(profile.fields[0].label, "What they want");
  assert.equal(profile.fields[0].value, motivation.value);
  assert.deepEqual(profile.otherAnswers, [arc]);

  state = saveCharacterTemplate(state, undefined, {
    id: "cast", name: "Cast", fields: [{ id: "cast-motivations", label: "Motivations" }],
  });
  const cast = readCharacterTemplates(state).templates.find(({ id }) => id === "cast");
  const appearance = answer(bookVersion, "book-appearance", "A red cloak.");
  const castMotivation = answer(cast, "cast-motivations", "Find the garden.");
  state = saveCharacter(state, "first", {
    id: "mary", name: "Mary", templateId: cast.id, answerChanges: [appearance, castMotivation],
  });
  profile = profileFor(state);
  assert.equal(profile.fields[0].value, castMotivation.value);
  assert.deepEqual(profile.otherAnswers.map(({ value }) => value), [motivation.value, arc.value, appearance.value]);

  state = revertCharacterTemplate(state, "first", "standard");
  state = saveCharacter(state, "first", { id: "mary", name: "Mary", templateId: "standard" });
  state = parseStoredState(JSON.stringify(state));
  profile = profileFor(state);
  assert.equal(profile.fields.find(({ fieldId }) => fieldId === "motivations").value, motivation.value);
  assert.equal(profile.fields.find(({ fieldId }) => fieldId === "arc").value, arc.value);
  assert.deepEqual(profile.otherAnswers.map(({ value }) => value), [appearance.value, castMotivation.value]);
});

test("profile updates merge edited answers and only clear answers the user empties", () => {
  let state = legacyState();
  const [standard] = readCharacterTemplates(state).templates;
  state = saveCharacter(state, "first", {
    id: "mary", name: "Mary", templateId: standard.id, answerChanges: [answer(standard, "role", "Protagonist")],
  });
  state = saveCharacter(state, "first", {
    id: "mary", name: "Mary Lennox", templateId: standard.id, answerChanges: [answer(standard, "traits", "Curious")],
  });
  state = saveCharacter(state, "first", {
    id: "mary", name: "Mary Lennox", templateId: standard.id, answerChanges: [answer(standard, "role", " ")],
  });
  assert.equal(book(state).characters.length, 1);
  assert.deepEqual(book(state).characters[0].answers, [answer(standard, "traits", "Curious")]);
});

test("empty or ambiguous template fields and invalid profile submissions are rejected", () => {
  const state = legacyState();
  for (const draft of [
    { name: " ", fields: [{ id: "role", label: "Role" }] },
    { name: "Cast", fields: [] },
    { name: "Cast", fields: [{ id: "role", label: " " }] },
    { name: "Cast", fields: [{ id: "role", label: "Role" }, { id: "other", label: " role " }] },
  ]) {
    assert.ok(characterTemplateError(draft));
    assert.equal(saveCharacterTemplate(state, "first", draft), state);
  }
  assert.equal(saveCharacter(state, "first", { name: " ", templateId: "standard" }), state);
  assert.equal(saveCharacter(state, "first", { name: "Mary", templateId: "missing" }), state);
  assert.equal(saveCharacter(state, "missing", { name: "Mary", templateId: "standard" }), state);
});
