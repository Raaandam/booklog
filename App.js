import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  STORAGE_KEY,
  createBook,
  createInitialState,
  currentSection,
  deleteNote,
  navigateTo,
  openBook,
  parseCount,
  parseStoredState,
  readSection,
  resolveSettings,
  saveNote,
  updateAppSettings,
  updateBookSettings,
  updateSection,
} from "./model";
import { colors, styles } from "./styles";

const labels = {
  chapter: { single: "Chapter", plural: "chapters" },
  page: { single: "Page", plural: "pages" },
};

const symbols = {
  back: "‹",
  next: "›",
  plus: "+",
  close: "×",
  edit: "✎",
  down: "⌄",
  delete: "×",
};

function Icon({ name, color = colors.ink }) {
  if (name === "book") {
    return (
      <View importantForAccessibility="no" style={[styles.bookIcon, { borderColor: color }]}>
        <View style={[styles.bookIconSpine, { backgroundColor: color }]} />
        <View style={[styles.bookIconLine, { backgroundColor: color }]} />
      </View>
    );
  }

  if (name === "settings") {
    return (
      <View importantForAccessibility="no" style={styles.settingsIcon}>
        {[3, 10, 6].map((left) => (
          <View key={left} style={[styles.settingsIconLine, { backgroundColor: color }]}>
            <View style={[styles.settingsIconKnob, { left, backgroundColor: color }]} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <Text
      importantForAccessibility="no"
      accessible={false}
      allowFontScaling={false}
      style={[styles.symbol, name === "edit" && styles.smallSymbol, { color }]}
    >
      {symbols[name]}
    </Text>
  );
}

function Button({ label, icon, onPress, variant = "plain", disabled = false, accessibilityLabel }) {
  const primary = variant === "primary";
  const light = variant === "light";
  const foreground = primary ? colors.white : light ? colors.lightInk : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        styles[variant + "Button"],
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {icon && <Icon name={icon} color={foreground} />}
      <Text style={[styles.buttonLabel, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

function IconButton({ name, label, onPress, light = false, disabled = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.iconButton,
        light ? styles.lightIconButton : styles.paperIconButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon name={name} color={light ? colors.lightInk : colors.ink} />
    </Pressable>
  );
}

function Cover({ book, compact = false }) {
  return (
    <View accessible={false} style={[styles.cover, compact && styles.compactCover]}>
      <View style={styles.coverSpine} />
      <View style={[styles.coverFrame, compact && styles.compactCoverFrame]}>
        <View style={[styles.coverSprig, compact && styles.compactSprig]}>
          <View style={styles.sprigStem} />
          <View style={[styles.sprigLeaf, styles.sprigLeft]} />
          <View style={[styles.sprigLeaf, styles.sprigRight]} />
        </View>
        <Text allowFontScaling={false} numberOfLines={4} style={[styles.coverTitle, compact && styles.compactCoverTitle]}>
          {book.title}
        </Text>
        <View style={styles.coverRule} />
      </View>
    </View>
  );
}

function TopBar({ book, onLibrary, onSettings }) {
  return (
    <View style={[styles.topBar, styles.frame]}>
      {book ? (
        <Button label="Library" icon="back" variant="light" onPress={onLibrary} />
      ) : (
        <View style={styles.brand}>
          <View style={styles.brandMark}><Icon name="book" color={colors.gold} /></View>
          <Text style={styles.brandName}>Booklog</Text>
        </View>
      )}
      <IconButton
        name="settings"
        label={book ? "Book settings" : "App defaults"}
        light
        onPress={onSettings}
      />
    </View>
  );
}

function Library({ books, defaults, saveStatus, onNew, onOpen }) {
  return (
    <>
      <View style={styles.hero}>
        <View style={[styles.frame, styles.libraryHero]}>
          <Text accessibilityRole="header" style={styles.heroTitle}>Your library</Text>
          <Text style={styles.heroSubtitle}>Summaries and notes from your reading.</Text>
        </View>
      </View>
      <View style={[styles.frame, styles.workspace]}>
        {saveStatus === "unavailable" && <FormError error="Changes couldn’t be saved on this device." />}
        <View style={styles.sectionRow}>
          <Text accessibilityRole="header" style={styles.sectionHeading}>
            {books.length} {books.length === 1 ? "book" : "books"}
          </Text>
          <Button label="New book" icon="plus" variant="primary" onPress={onNew} />
        </View>
        {books.map((book) => {
          const { mode, count, index } = currentSection(book, defaults);
          return (
            <Pressable
              key={book.id}
              accessibilityRole="button"
              accessibilityLabel={"Open " + book.title}
              onPress={() => onOpen(book.id)}
              style={({ pressed }) => [styles.libraryCard, pressed && styles.pressed]}
            >
              <Cover book={book} compact />
              <View style={styles.libraryInfo}>
                <Text style={styles.libraryTitle}>{book.title}</Text>
                {book.author ? <Text style={styles.mutedText}>{book.author}</Text> : null}
                <Text style={styles.libraryPosition}>
                  {labels[mode].single} {index} of {count}
                </Text>
              </View>
              <Icon name="next" color={colors.muted} />
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

function Workspace({ book, defaults, saveStatus, onNavigate, onSummary, onSheet, onDelete }) {
  const { mode, count, index, section } = currentSection(book, defaults);
  const label = labels[mode].single;
  const savedText = {
    saved: "Saved on device",
    saving: "Saving…",
    unavailable: "Autosave unavailable",
  }[saveStatus];

  return (
    <>
      <View style={styles.hero}>
        <View style={[styles.frame, styles.bookHero]}>
          <Cover book={book} />
          <View style={styles.heroInfo}>
            <Text accessibilityRole="header" style={styles.heroTitle}>{book.title}</Text>
            {book.author ? <Text style={styles.heroSubtitle}>{book.author}</Text> : null}
            <View style={styles.modeBadge}>
              <Text style={styles.modeBadgeText}>
                {count} {count === 1 ? label.toLowerCase() : labels[mode].plural}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={[styles.frame, styles.workspace]}>
        <View style={styles.navigation}>
          <IconButton
            name="back"
            label={"Previous " + label.toLowerCase()}
            disabled={index === 1}
            onPress={() => onNavigate(index - 1)}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label + " " + index + " of " + count + ". Go to another " + label.toLowerCase()}
            onPress={() => onSheet("jump")}
            style={({ pressed }) => [styles.positionButton, pressed && styles.pressed]}
          >
            <Text style={styles.positionLabel}>{label} {index}</Text>
            <Text style={styles.positionCount}> / {count}</Text>
            <Icon name="down" color={colors.muted} />
          </Pressable>
          <IconButton
            name="next"
            label={"Next " + label.toLowerCase()}
            disabled={index === count}
            onPress={() => onNavigate(index + 1)}
          />
        </View>

        {section.title ? (
          <View style={styles.sectionIdentity}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>
            <IconButton name="edit" label={"Edit " + label.toLowerCase() + " title"} onPress={() => onSheet("sectionTitle")} />
          </View>
        ) : (
          <View style={styles.sectionIdentity}>
            <Button label="Add a title" icon="edit" variant="outline" onPress={() => onSheet("sectionTitle")} />
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.summaryHeader}>
            <Text accessibilityRole="header" style={styles.sectionHeading}>Summary</Text>
            <View style={styles.saveBadge}>
              <View style={[styles.saveDot, saveStatus === "unavailable" && styles.errorDot]} />
              <Text style={styles.saveLabel} accessibilityLiveRegion={saveStatus === "unavailable" ? "polite" : "none"}>
                {savedText}
              </Text>
            </View>
          </View>
          <TextInput
            key={book.id + "-" + mode + "-" + index}
            testID="summary-input"
            accessibilityLabel={label + " " + index + " summary"}
            placeholder={"Summarize this " + label.toLowerCase() + " in your own words…"}
            placeholderTextColor={colors.muted}
            selectionColor={colors.selection}
            style={styles.summaryInput}
            value={section.summary}
            onChangeText={onSummary}
            multiline
            scrollEnabled={false}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.notesArea}>
          <View style={styles.sectionRow}>
            <Text accessibilityRole="header" style={styles.sectionHeading}>Notes</Text>
            <Button label="Add note" icon="plus" variant="outline" onPress={() => onSheet("note")} />
          </View>
          {section.notes.length === 0 && (
            <View style={styles.emptyNote}>
              <Text style={styles.mutedText}>Save a question, an observation, or a passage you want to remember.</Text>
            </View>
          )}
          {section.notes.map((note) => (
            <View key={note.id} style={styles.noteCard}>
              <View style={styles.noteTop}>
                <Text style={styles.noteTitle}>{note.title || "Note"}</Text>
                <View style={styles.noteActions}>
                  <IconButton name="edit" label={"Edit " + (note.title || "note")} onPress={() => onSheet("note", note)} />
                  <IconButton name="delete" label={"Delete " + (note.title || "note")} onPress={() => onDelete(note)} />
                </View>
              </View>
              <Text selectable style={styles.noteBody}>{note.body}</Text>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

function Field({ label, hint, multiline, ...inputProps }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        selectionColor={colors.selection}
        {...inputProps}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        style={[styles.input, multiline && styles.multilineInput]}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

function FormError({ error }) {
  return error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null;
}

function BookForm({ onSave }) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [error, setError] = useState("");

  function submit() {
    if (!title.trim()) {
      setError("Enter a book title.");
      return;
    }
    onSave({ title, author });
  }

  return (
    <>
      <Field label="Book title" value={title} onChangeText={setTitle} placeholder="e.g. The Secret Garden" />
      <Field label="Author (optional)" value={author} onChangeText={setAuthor} placeholder="Author’s name" />
      <FormError error={error} />
      <Button label="Create book" variant="primary" onPress={submit} />
    </>
  );
}

function NoteForm({ note, onSave }) {
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [error, setError] = useState("");

  function submit() {
    if (!body.trim()) {
      setError("Write something in your note.");
      return;
    }
    onSave({ id: note?.id, title, body });
  }

  return (
    <>
      <Field label="Title (optional)" value={title} onChangeText={setTitle} placeholder="Give this note a title" />
      <Field label="Note" value={body} onChangeText={setBody} placeholder="Write a note…" multiline />
      <FormError error={error} />
      <Button label="Save note" variant="primary" onPress={submit} />
    </>
  );
}

function SectionTitleForm({ title, onSave }) {
  const [draft, setDraft] = useState(title);
  return (
    <>
      <Field label="Title (optional)" value={draft} onChangeText={setDraft} placeholder="Give this section a title" />
      <Button label="Save title" variant="primary" onPress={() => onSave(draft.trim())} />
    </>
  );
}

function JumpForm({ book, mode, index, count, onJump }) {
  const [entry, setEntry] = useState(String(index));
  const [error, setError] = useState("");
  const label = labels[mode].single;
  const first = Math.max(1, Math.min(index - 2, count - 4));
  const nearby = Array.from({ length: Math.min(count, 5) }, (_, offset) => first + offset);

  function submit() {
    const number = parseCount(entry);
    if (number === undefined || number > count) {
      setError("Enter a number from 1 to " + count + ".");
      return;
    }
    onJump(number);
  }

  return (
    <>
      <View style={styles.jumpField}>
        <View style={styles.flex}>
          <Field
            label={label + " number"}
            value={entry}
            onChangeText={setEntry}
            keyboardType="number-pad"
            selectTextOnFocus
            onSubmitEditing={submit}
          />
        </View>
        <Button label="Go" variant="primary" onPress={submit} />
      </View>
      <FormError error={error} />
      <View style={styles.nearby}>
        {nearby.map((number) => {
          const title = readSection(book, mode, number).title;
          const current = number === index;
          return (
            <Pressable
              key={number}
              accessibilityRole="button"
              accessibilityState={{ selected: current }}
              onPress={() => onJump(number)}
              style={({ pressed }) => [styles.jumpRow, current && styles.selectedOption, pressed && styles.pressed]}
            >
              <Text style={styles.jumpLabel}>{label} {number}</Text>
              {title ? <Text style={styles.jumpTitle}>{title}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

function ModeOptions({ mode, onChange, includeDefault }) {
  const options = includeDefault
    ? [["", "App default"], ["chapter", "Chapters"], ["page", "Pages"]]
    : [["chapter", "Chapters"], ["page", "Pages"]];

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>Organize by</Text>
      <View accessibilityRole="radiogroup" style={styles.modeOptions}>
        {options.map(([value, label]) => (
          <Pressable
            key={label}
            accessibilityRole="radio"
            accessibilityState={{ checked: mode === value }}
            onPress={() => onChange(value)}
            style={({ pressed }) => [styles.modeOption, mode === value && styles.selectedOption, pressed && styles.pressed]}
          >
            <Text style={styles.modeOptionLabel}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function SettingsForm({ defaults, book, onSave, onAppDefaults }) {
  const settings = book ? book.settings : defaults;
  const [mode, setMode] = useState(settings.mode ?? "");
  const [chapterCount, setChapterCount] = useState(String(settings.chapterCount ?? ""));
  const [pageCount, setPageCount] = useState(String(settings.pageCount ?? ""));
  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author ?? "");
  const [error, setError] = useState("");

  function submit() {
    if (book && !title.trim()) {
      setError("Enter a book title.");
      return;
    }
    const chapters = parseCount(chapterCount);
    const pages = parseCount(pageCount);
    if ((!book || chapterCount.trim()) && chapters === undefined) {
      setError("Enter a positive whole number for chapters.");
      return;
    }
    if ((!book || pageCount.trim()) && pages === undefined) {
      setError("Enter a positive whole number for pages.");
      return;
    }
    const nextSettings = {};
    if (mode) nextSettings.mode = mode;
    if (chapters !== undefined) nextSettings.chapterCount = chapters;
    if (pages !== undefined) nextSettings.pageCount = pages;
    onSave(nextSettings, { title: title.trim(), author: author.trim() });
  }

  const inheritedMode = labels[defaults.mode].plural;

  return (
    <>
      <Text style={styles.formDescription}>
        {book ? "Each book setting can use the app default or have its own value." : "These settings apply to books that use app defaults."}
      </Text>
      {book && (
        <>
          <Field label="Book title" value={title} onChangeText={setTitle} />
          <Field label="Author (optional)" value={author} onChangeText={setAuthor} />
        </>
      )}
      <ModeOptions mode={mode} onChange={setMode} includeDefault={Boolean(book)} />
      {book && !mode && <Text style={styles.fieldHint}>Using the app default of {inheritedMode}.</Text>}
      <Field
        label="Number of chapters"
        value={chapterCount}
        onChangeText={setChapterCount}
        keyboardType="number-pad"
        placeholder={book ? String(defaults.chapterCount) : undefined}
        hint={book ? "Leave blank to use the app default of " + defaults.chapterCount + "." : undefined}
      />
      <Field
        label="Number of pages"
        value={pageCount}
        onChangeText={setPageCount}
        keyboardType="number-pad"
        placeholder={book ? String(defaults.pageCount) : undefined}
        hint={book ? "Leave blank to use the app default of " + defaults.pageCount + "." : undefined}
      />
      <FormError error={error} />
      <Button label="Save settings" variant="primary" onPress={submit} />
      {book && <Button label="Open app defaults" variant="plain" onPress={onAppDefaults} />}
    </>
  );
}

function Sheet({ title, onClose, children }) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.sheetBackdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close dialog" style={styles.dismissArea} onPress={onClose} />
        <SafeAreaView edges={["bottom"]} style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>{title}</Text>
            <IconButton name="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Notebook() {
  const [state, setState] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [saveStatus, setSaveStatus] = useState("saved");
  const currentState = useRef(null);
  const pendingWrite = useRef(null);
  const writing = useRef(false);
  const readFailed = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(parseStoredState)
      .then((stored) => {
        if (!active) return;
        currentState.current = stored;
        setState(stored);
      })
      .catch(() => {
        if (!active) return;
        const initial = createInitialState();
        readFailed.current = true;
        currentState.current = initial;
        setState(initial);
        setSaveStatus("unavailable");
      });
    return () => { active = false; };
  }, []);

  async function flushChanges() {
    if (writing.current) return;
    writing.current = true;
    while (pendingWrite.current !== null) {
      const snapshot = pendingWrite.current;
      pendingWrite.current = null;
      try {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
        if (pendingWrite.current === null) setSaveStatus("saved");
      } catch {
        if (pendingWrite.current === null) setSaveStatus("unavailable");
      }
    }
    writing.current = false;
  }

  function commit(transform) {
    const next = transform(currentState.current);
    currentState.current = next;
    setState(next);
    if (readFailed.current) return;
    pendingWrite.current = next;
    setSaveStatus("saving");
    flushChanges();
  }

  const activeBookId = state?.activeBookId;
  useEffect(() => {
    if (!activeBookId || sheet) return undefined;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      commit((previous) => openBook(previous, null));
      return true;
    });
    return () => back.remove();
  }, [activeBookId, sheet]);

  if (!state) {
    return (
      <SafeAreaView style={styles.loading}>
        <StatusBar style="light" />
        <ActivityIndicator color={colors.gold} accessibilityLabel="Loading notebook" />
      </SafeAreaView>
    );
  }

  const book = state.books.find((entry) => entry.id === activeBookId);
  const selected = book ? currentSection(book, state.defaults) : null;
  const close = () => setSheet(null);
  const show = (kind, note) => {
    Keyboard.dismiss();
    setSheet({ kind, note });
  };
  const selectBook = (id) => commit((previous) => openBook(previous, id));
  const navigate = (index) => commit((previous) => navigateTo(previous, book.id, selected.mode, index));
  const changeSection = (changes) => commit((previous) =>
    updateSection(previous, book.id, selected.mode, selected.index, changes));

  function confirmDelete(note) {
    Alert.alert("Delete note?", "This note will be removed from your notebook.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => commit((previous) =>
          deleteNote(previous, book.id, selected.mode, selected.index, note.id)),
      },
    ]);
  }

  const titles = {
    add: "New book",
    note: sheet?.note ? "Edit note" : "Add note",
    sectionTitle: "Section title",
    jump: "Go to " + (selected ? labels[selected.mode].single.toLowerCase() : "section"),
    bookSettings: "Book settings",
    appSettings: "App defaults",
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar style="light" />
      <TopBar
        book={book}
        onLibrary={() => selectBook(null)}
        onSettings={() => show(book ? "bookSettings" : "appSettings")}
      />
      <SafeAreaView edges={["bottom"]} style={styles.paper}>
        <ScrollView key={book?.id ?? "library"} keyboardShouldPersistTaps="handled">
          {book ? (
            <Workspace
              book={book}
              defaults={state.defaults}
              saveStatus={saveStatus}
              onNavigate={navigate}
              onSummary={(summary) => changeSection({ summary })}
              onSheet={show}
              onDelete={confirmDelete}
            />
          ) : (
            <Library
              books={state.books}
              defaults={state.defaults}
              saveStatus={saveStatus}
              onNew={() => show("add")}
              onOpen={selectBook}
            />
          )}
        </ScrollView>
      </SafeAreaView>
      {sheet && (
        <Sheet key={sheet.kind} title={titles[sheet.kind]} onClose={close}>
          {sheet.kind === "add" && (
            <BookForm onSave={(details) => {
              commit((previous) => createBook(previous, details));
              close();
            }} />
          )}
          {sheet.kind === "note" && (
            <NoteForm note={sheet.note} onSave={(note) => {
              commit((previous) => saveNote(previous, book.id, selected.mode, selected.index, note));
              close();
            }} />
          )}
          {sheet.kind === "sectionTitle" && (
            <SectionTitleForm title={selected.section.title} onSave={(title) => {
              changeSection({ title });
              close();
            }} />
          )}
          {sheet.kind === "jump" && (
            <JumpForm {...selected} book={book} onJump={(index) => {
              navigate(index);
              close();
            }} />
          )}
          {(sheet.kind === "bookSettings" || sheet.kind === "appSettings") && (
            <SettingsForm
              defaults={state.defaults}
              book={sheet.kind === "bookSettings" ? book : undefined}
              onAppDefaults={() => show("appSettings")}
              onSave={(settings, details) => {
                commit((previous) => sheet.kind === "bookSettings"
                  ? updateBookSettings(previous, book.id, settings, details)
                  : updateAppSettings(previous, settings));
                close();
              }}
            />
          )}
        </Sheet>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return <SafeAreaProvider><Notebook /></SafeAreaProvider>;
}
