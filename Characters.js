import React, { useEffect, useState } from "react";
import { Alert, BackHandler, Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import {
  characterTemplateError,
  createCharacterId,
  mergeCharacterAnswers,
  readCharacterProfile,
  readCharacterTemplates,
  revertCharacterTemplate,
  saveCharacter,
  saveCharacterTemplate,
  setDefaultCharacterTemplate,
} from "./characterProfiles";
import { styles } from "./styles";

const templateSources = {
  app: "App template",
  book: "Book template",
  override: "Customized for this book",
};

function ErrorMessage({ message }) {
  return message ? <Text accessibilityRole="alert" style={styles.errorText}>{message}</Text> : null;
}

function TemplateOptions({ label, value, options, onChange }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.nearby}>
        {options.map(({ id, name, description }) => {
          const checked = id === value;
          return (
            <Pressable
              key={id ?? "app-default"}
              accessibilityRole="radio"
              accessibilityLabel={description ? name + ", " + description : name}
              accessibilityState={{ checked }}
              onPress={() => onChange(id)}
              style={({ pressed }) => [styles.jumpRow, checked && styles.selectedOption, pressed && styles.pressed]}
            >
              <Text style={styles.jumpLabel}>{name}</Text>
              {description ? <Text style={styles.jumpTitle}>{description}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ProfileEditor({ character, templateSet, Button, Field, onSave }) {
  const { templates, defaultId } = templateSet;
  const [name, setName] = useState(character?.name ?? "");
  const [templateId, setTemplateId] = useState(character?.templateId ?? defaultId);
  const [answerChanges, setAnswerChanges] = useState([]);
  const [choosingTemplate, setChoosingTemplate] = useState(false);
  const [error, setError] = useState("");
  const profile = readCharacterProfile({
    templateId,
    answers: mergeCharacterAnswers(character?.answers, answerChanges),
  }, templates);

  function editAnswer(field, value) {
    setAnswerChanges((changes) => mergeCharacterAnswers(changes, [{ ...field, value }]));
  }

  function submit() {
    if (!name.trim()) {
      setError("Enter a character name.");
      return;
    }
    if (!profile.template) {
      setError("Choose a character template.");
      return;
    }
    onSave({ name, templateId, answerChanges });
  }

  function renderField(field, archived = false) {
    return (
      <Field
        key={field.fieldId}
        label={field.label}
        accessibilityLabel={archived ? field.label + ", other saved answer from " + field.templateName : field.label}
        hint={archived ? field.templateName : undefined}
        value={field.value}
        onChangeText={(value) => editAnswer(field, value)}
        multiline
      />
    );
  }

  return (
    <>
      <Field
        label="Character name"
        value={name}
        onChangeText={(value) => { setName(value); setError(""); }}
      />
      <View style={local.toolbar}>
        <View style={local.grow}>
          <Text style={styles.fieldLabel}>Template</Text>
          <Text style={styles.mutedText}>{profile.template?.name ?? "Choose a template"}</Text>
        </View>
        <Button
          label={choosingTemplate ? "Hide templates" : "Change template"}
          variant="outline"
          onPress={() => { Keyboard.dismiss(); setChoosingTemplate(!choosingTemplate); }}
        />
      </View>
      {choosingTemplate && (
        <TemplateOptions
          label="Character template"
          value={templateId}
          options={templates.map((template) => ({ ...template, description: templateSources[template.source] }))}
          onChange={(id) => {
            setTemplateId(id);
            setChoosingTemplate(false);
            setError("");
          }}
        />
      )}
      {profile.fields.map((field) => renderField(field))}
      {profile.otherAnswers.length > 0 && (
        <View style={local.stack}>
          <Text accessibilityRole="header" style={styles.sectionHeading}>Other saved answers</Text>
          <Text style={styles.formDescription}>Answers from fields outside the selected template.</Text>
          {profile.otherAnswers.map((field) => renderField(field, true))}
        </View>
      )}
      <ErrorMessage message={error} />
      <Button label="Save character" variant="primary" onPress={submit} />
    </>
  );
}

function ProfileAnswers({ title, fields, showTemplate }) {
  if (!fields.length) return null;
  return (
    <View style={[styles.card, local.stack]}>
      <Text accessibilityRole="header" style={styles.sectionHeading}>{title}</Text>
      {fields.map(({ fieldId, label, value, templateName }) => (
        <View key={fieldId} style={styles.field}>
          <Text accessibilityRole="header" style={styles.fieldLabel}>{label}</Text>
          {showTemplate && <Text style={styles.fieldHint}>{templateName}</Text>}
          <Text selectable style={styles.noteBody}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

export function Characters({ state, book, fromDeck, commit, onReturn, onTemplates, onResetScroll, saveStatus, Button, Field, Sheet }) {
  const [selectedId, setSelectedId] = useState(null);
  const [editor, setEditor] = useState(null);
  const characters = book.characters ?? [];
  const selected = characters.find(({ id }) => id === selectedId);
  const templateSet = readCharacterTemplates(state, book);
  const { templates } = templateSet;
  const profile = selected ? readCharacterProfile(selected, templates) : null;
  const answers = profile?.fields.filter(({ value }) => value.trim()) ?? [];
  const closeEditor = () => { Keyboard.dismiss(); setEditor(null); };

  function openProfile(id) {
    onResetScroll?.();
    setSelectedId(id);
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (selectedId) {
        onResetScroll?.();
        setSelectedId(null);
      } else {
        onReturn();
      }
      return true;
    });
    return () => subscription.remove();
  }, [selectedId, onReturn, onResetScroll]);

  return (
    <>
      <View style={[styles.frame, styles.workspace]}>
        {(selected || !fromDeck) && (
          <View style={local.back}>
            <Button
              label={selected ? "All characters" : "Back to reading"}
              icon="back"
              onPress={selected ? () => openProfile(null) : onReturn}
            />
          </View>
        )}
        <View style={local.toolbar}>
          <View style={local.grow}>
            <Text accessibilityRole="header" style={styles.sectionHeading}>{selected?.name ?? "Characters"}</Text>
            <Text style={styles.mutedText}>{selected ? profile.template?.name ?? "Character profile" : book.title}</Text>
          </View>
          <Button
            label={selected ? "Edit character" : "New character"}
            icon={selected ? "edit" : "plus"}
            variant="primary"
            onPress={() => setEditor({ id: selected?.id ?? createCharacterId(), character: selected })}
          />
        </View>
        {saveStatus === "unavailable" && <ErrorMessage message="Changes couldn’t be saved on this device." />}
        {selected ? (
          <>
            <ProfileAnswers title="Profile" fields={answers} />
            <ProfileAnswers title="Other saved answers" fields={profile.otherAnswers} showTemplate />
            {!answers.length && !profile.otherAnswers.length && (
              <View style={styles.emptyNote}><Text style={styles.mutedText}>Edit this character to add profile details.</Text></View>
            )}
          </>
        ) : (
          <>
            <View style={local.back}>
              <Button label="Character templates" variant="outline" onPress={onTemplates} />
            </View>
            {characters.length === 0 && (
              <View style={styles.emptyNote}><Text style={styles.mutedText}>Add a character to track their traits, motivations, and relationships as you read.</Text></View>
            )}
            {characters.map((character) => (
              <Pressable
                key={character.id}
                accessibilityRole="button"
                accessibilityLabel={"Open character " + character.name}
                onPress={() => openProfile(character.id)}
                style={({ pressed }) => [styles.libraryCard, pressed && styles.pressed]}
              >
                <View style={styles.libraryInfo}>
                  <Text style={styles.libraryTitle}>{character.name}</Text>
                  <Text style={styles.mutedText}>
                    {templates.find(({ id }) => id === character.templateId)?.name ?? "Character profile"}
                  </Text>
                </View>
                <Text accessible={false} importantForAccessibility="no" style={[styles.symbol, styles.mutedText]}>›</Text>
              </Pressable>
            ))}
          </>
        )}
      </View>
      {editor && (
        <Sheet title={editor.character ? "Edit character" : "New character"} onClose={closeEditor}>
          <ProfileEditor
            key={editor.id}
            character={editor.character}
            templateSet={templateSet}
            Button={Button}
            Field={Field}
            onSave={(details) => {
              commit((previous) => saveCharacter(previous, book.id, { ...details, id: editor.id }));
              openProfile(editor.id);
              closeEditor();
            }}
          />
        </Sheet>
      )}
    </>
  );
}

function emptyField() {
  return { id: createCharacterId(), label: "" };
}

function TemplateEditor({ template, book, Button, Field, onSave, onRevert, onBack }) {
  const [name, setName] = useState(template?.name ?? "");
  const [fields, setFields] = useState(() => template?.fields ?? [emptyField()]);
  const [error, setError] = useState("");

  function updateFields(transform) {
    setFields(transform);
    setError("");
  }

  function moveField(index, step) {
    updateFields((entries) => {
      const sorted = [...entries];
      const [field] = sorted.splice(index, 1);
      sorted.splice(index + step, 0, field);
      return sorted;
    });
  }

  function submit() {
    const message = characterTemplateError({ name, fields });
    if (message) {
      setError(message);
      return;
    }
    onSave({ id: template?.id, name, fields });
  }

  function confirmRevert() {
    Alert.alert(
      "Use the app version?",
      "This removes the book’s template customization. Character answers remain accessible.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Use app version", onPress: onRevert },
      ],
    );
  }

  return (
    <>
      <View style={local.back}><Button label="Back to templates" icon="back" onPress={onBack} /></View>
      <Text accessibilityRole="header" style={styles.sectionHeading}>
        {template ? "Edit template" : "New template"}
      </Text>
      {book && template?.source === "app" && (
        <Text style={styles.formDescription}>Saving creates a version of this template for {book.title}.</Text>
      )}
      <Field
        label="Template name"
        value={name}
        onChangeText={(value) => { setName(value); setError(""); }}
      />
      <Text accessibilityRole="header" style={styles.fieldLabel}>Profile fields</Text>
      {fields.map((field, index) => {
        const label = field.label.trim() || "field " + (index + 1);
        return (
          <View key={field.id} style={[styles.card, local.stack]}>
            <Field
              label={"Field " + (index + 1) + " label"}
              value={field.label}
              onChangeText={(value) => updateFields((entries) => entries.map((entry) =>
                entry.id === field.id ? { ...entry, label: value } : entry))}
            />
            <View style={local.toolbar}>
              <Button label="Move up" variant="outline" disabled={index === 0} accessibilityLabel={"Move " + label + " up"} onPress={() => moveField(index, -1)} />
              <Button label="Move down" variant="outline" disabled={index === fields.length - 1} accessibilityLabel={"Move " + label + " down"} onPress={() => moveField(index, 1)} />
              <Button label="Remove" accessibilityLabel={"Remove " + label} onPress={() => updateFields((entries) =>
                entries.filter(({ id }) => id !== field.id))} />
            </View>
          </View>
        );
      })}
      <View style={local.back}>
        <Button label="Add field" icon="plus" variant="outline" onPress={() => updateFields((entries) => [...entries, emptyField()])} />
      </View>
      <ErrorMessage message={error} />
      <Button label="Save template" variant="primary" onPress={submit} />
      {book && template?.source === "override" && (
        <Button label="Use app version" onPress={confirmRevert} />
      )}
    </>
  );
}

function DefaultTemplateEditor({ templateSet, book, Button, onSave, onBack }) {
  const { templates, defaultId, appDefaultId, usesAppDefault } = templateSet;
  const [selection, setSelection] = useState(usesAppDefault ? null : defaultId);
  const options = templates.map((template) => ({
    ...template,
    description: book ? templateSources[template.source] : undefined,
  }));
  if (book) {
    options.unshift({ id: null, name: "Use app default", description: templates.find(({ id }) => id === appDefaultId).name });
  }
  return (
    <>
      <View style={local.back}><Button label="Back to templates" icon="back" onPress={onBack} /></View>
      <TemplateOptions label="Default template for new characters" value={selection} options={options} onChange={setSelection} />
      <Button label="Save default template" variant="primary" onPress={() => onSave(selection)} />
    </>
  );
}

export function CharacterTemplates({ state, book, commit, onResetScroll, Button, Field }) {
  const [editor, setEditor] = useState(null);
  const templateSet = readCharacterTemplates(state, book);
  const { templates, defaultId, usesAppDefault } = templateSet;
  const defaultTemplate = templates.find(({ id }) => id === defaultId);

  function showEditor(view) {
    Keyboard.dismiss();
    onResetScroll?.();
    setEditor(view);
  }

  const back = () => showEditor(null);

  if (editor?.kind === "template") {
    return (
      <TemplateEditor
        key={editor.template?.id ?? "new"}
        template={editor.template}
        book={book}
        Button={Button}
        Field={Field}
        onBack={back}
        onSave={(template) => {
          commit((previous) => saveCharacterTemplate(previous, book?.id, template));
          back();
        }}
        onRevert={() => {
          commit((previous) => revertCharacterTemplate(previous, book.id, editor.template.id));
          back();
        }}
      />
    );
  }

  if (editor?.kind === "default") {
    return (
      <DefaultTemplateEditor
        book={book}
        templateSet={templateSet}
        Button={Button}
        onBack={back}
        onSave={(id) => {
          commit((previous) => setDefaultCharacterTemplate(previous, book?.id, id));
          back();
        }}
      />
    );
  }

  return (
    <>
      {book && <Text style={styles.formDescription}>{book.title}</Text>}
      <View style={[styles.card, local.stack]}>
        <Text accessibilityRole="header" style={styles.fieldLabel}>Default for new characters</Text>
        <Text style={styles.noteBody}>{defaultTemplate.name}{usesAppDefault ? " · App default" : ""}</Text>
        <View style={local.back}>
          <Button label="Change default template" variant="outline" onPress={() => showEditor({ kind: "default" })} />
        </View>
      </View>
      <View style={local.toolbar}>
        <Text accessibilityRole="header" style={styles.sectionHeading}>Templates</Text>
        <Button label="New template" icon="plus" variant="primary" onPress={() => showEditor({ kind: "template" })} />
      </View>
      {templates.map((template) => (
        <Pressable
          key={template.id}
          accessibilityRole="button"
          accessibilityLabel={(book && template.source === "app" ? "Customize " : "Edit ") + template.name + (book ? ", " + templateSources[template.source] : "")}
          onPress={() => showEditor({ kind: "template", template })}
          style={({ pressed }) => [styles.libraryCard, pressed && styles.pressed]}
        >
          <View style={styles.libraryInfo}>
            <Text style={styles.libraryTitle}>{template.name}</Text>
            {book && <Text style={styles.mutedText}>{templateSources[template.source]}</Text>}
          </View>
          <Text style={styles.fieldLabel}>{book && template.source === "app" ? "Customize" : "Edit"}</Text>
        </Pressable>
      ))}
    </>
  );
}

const local = StyleSheet.create({
  back: { alignSelf: "flex-start" },
  grow: { flexGrow: 1, flexShrink: 1 },
  stack: { gap: 12 },
  toolbar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
});
