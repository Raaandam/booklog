const STANDARD_CHARACTER_TEMPLATE = {
  id: "standard",
  name: "Standard",
  fields: [
    { id: "role", label: "Role in the story" },
    { id: "motivations", label: "Motivations" },
    { id: "traits", label: "Personality and traits" },
    { id: "relationships", label: "Relationships" },
    { id: "background", label: "Background" },
    { id: "arc", label: "Character arc" },
  ],
};

function createCharacterId() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function readCharacterTemplates(state, book) {
  const standard = STANDARD_CHARACTER_TEMPLATE;
  const appTemplates = new Map([[standard.id, { ...standard, source: "app" }]]);
  for (const template of state.characterTemplates?.templates ?? []) {
    appTemplates.set(template.id, { ...template, source: "app" });
  }

  const templates = new Map(appTemplates);
  for (const template of book?.characterTemplates?.templates ?? []) {
    const source = appTemplates.has(template.id) ? "override" : "book";
    templates.set(template.id, { ...template, source });
  }

  const appDefault = appTemplates.get(state.characterTemplates?.defaultId) ?? appTemplates.get(standard.id);
  const bookDefault = templates.get(book?.characterTemplates?.defaultId);
  return {
    templates: [...templates.values()],
    defaultId: bookDefault?.id ?? appDefault.id,
    appDefaultId: appDefault.id,
    usesAppDefault: Boolean(book && !bookDefault),
  };
}

function updateScope(state, bookId, transform) {
  if (bookId == null) return transform(state);

  const book = state.books.find((entry) => entry.id === bookId);
  if (!book) return state;
  const updated = transform(book);
  if (updated === book) return state;
  return { ...state, books: state.books.map((entry) => entry === book ? updated : entry) };
}

function characterTemplateError({ name, fields }) {
  if (!name.trim()) return "Enter a template name.";
  if (!fields.length) return "Add at least one field.";
  if (fields.some((field) => !field.label.trim())) return "Enter a label for each field.";
  const labels = fields.map((field) => field.label.trim().toLowerCase());
  if (new Set(labels).size !== labels.length) return "Use a different label for each field.";
  return "";
}

function saveCharacterTemplate(state, bookId, { id, name, fields }) {
  if (characterTemplateError({ name, fields })) return state;
  const template = {
    id: id ?? createCharacterId(),
    name: name.trim(),
    fields: fields.map((field) => ({ id: field.id, label: field.label.trim() })),
  };
  return updateScope(state, bookId, (scope) => {
    const config = scope.characterTemplates ?? {};
    const templates = [...(config.templates ?? [])];
    const index = templates.findIndex((entry) => entry.id === template.id);
    if (index === -1) templates.push(template);
    else templates[index] = template;
    return { ...scope, characterTemplates: { ...config, templates } };
  });
}

function revertCharacterTemplate(state, bookId, templateId) {
  if (bookId == null || !readCharacterTemplates(state).templates.some(({ id }) => id === templateId)) {
    return state;
  }
  return updateScope(state, bookId, (book) => {
    const config = book.characterTemplates;
    if (!config?.templates?.some(({ id }) => id === templateId)) return book;
    return {
      ...book,
      characterTemplates: { ...config, templates: config.templates.filter(({ id }) => id !== templateId) },
    };
  });
}

function setDefaultCharacterTemplate(state, bookId, templateId) {
  return updateScope(state, bookId, (scope) => {
    const config = scope.characterTemplates ?? {};
    if (templateId == null) {
      if (bookId == null || config.defaultId == null) return scope;
      const { defaultId, ...inherited } = config;
      return { ...scope, characterTemplates: inherited };
    }
    const { templates } = readCharacterTemplates(state, bookId == null ? undefined : scope);
    if (templateId === config.defaultId || !templates.some(({ id }) => id === templateId)) return scope;
    return { ...scope, characterTemplates: { ...config, defaultId: templateId } };
  });
}

function mergeCharacterAnswers(answers = [], changes = []) {
  const merged = new Map(answers.map((answer) => [answer.fieldId, answer]));
  for (const answer of changes) merged.set(answer.fieldId, answer);
  return [...merged.values()];
}

function readCharacterProfile(character, templates) {
  const template = templates.find(({ id }) => id === character.templateId);
  const answers = new Map((character.answers ?? []).map((answer) => [answer.fieldId, answer]));
  const fields = (template?.fields ?? []).map(({ id, label }) => {
    const value = answers.get(id)?.value ?? "";
    answers.delete(id);
    return { fieldId: id, label, templateId: template.id, templateName: template.name, value };
  });
  const otherAnswers = [...answers.values()].map((answer) => {
    const previous = templates.find(({ id }) => id === answer.templateId);
    const field = previous?.fields.find(({ id }) => id === answer.fieldId);
    return { ...answer, label: field?.label ?? answer.label, templateName: previous?.name ?? answer.templateName };
  });
  return { template, fields, otherAnswers };
}

function saveCharacter(state, bookId, { id, name, templateId, answerChanges }) {
  if (bookId == null || !name.trim()) return state;
  return updateScope(state, bookId, (book) => {
    if (!readCharacterTemplates(state, book).templates.some(({ id }) => id === templateId)) return book;
    const characters = [...(book.characters ?? [])];
    const index = characters.findIndex((character) => character.id === id);
    const previous = index === -1 ? undefined : characters[index];
    const character = {
      ...previous,
      id: id ?? createCharacterId(),
      name: name.trim(),
      templateId,
      answers: mergeCharacterAnswers(previous?.answers, answerChanges).filter(({ value }) => value.trim()),
    };
    if (index === -1) characters.push(character);
    else characters[index] = character;
    return { ...book, characters };
  });
}

module.exports = {
  createCharacterId,
  readCharacterTemplates,
  characterTemplateError,
  saveCharacterTemplate,
  revertCharacterTemplate,
  setDefaultCharacterTemplate,
  mergeCharacterAnswers,
  readCharacterProfile,
  saveCharacter,
};
