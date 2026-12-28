import React, { createContext, useContext, useEffect, useRef, useState } from "react";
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
  addPageRange,
  createBook,
  createInitialState,
  currentSection,
  deleteBook,
  deleteNote,
  navigateTo,
  openBook,
  parseCount,
  parseStoredState,
  readSection,
  removePageRange,
  resolveSettings,
  saveNote,
  updateAppSettings,
  updateBookSettings,
  updateSection,
} from "./model";
import { findBackground, getBackground } from "./appearance";
import AppearancePicker from "./AppearancePicker";
import { colors, styles } from "./styles";
import { EntryForm, Journal, Library, Links, Overview } from "./Stacks";
import SummaryCard from "./SummaryCard";
import Mixtape from "./Mixtape";
import { Characters, CharacterTemplates } from "./Characters";

const labels = {
  chapter: { single: "Chapter", plural: "chapters" },
  page: { single: "Page", plural: "pages" },
};

const BackgroundContext = createContext(getBackground());

const symbols = {
  back: "‹",
  next: "›",
  plus: "+",
  close: "×",
  edit: "✎",
  notes: "▤",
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
      style={[styles.symbol, (name === "edit" || name === "notes") && styles.smallSymbol, { color }]}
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

function TopBar({ book, journal, onLibrary, onSettings, onCharacters, onDeck }) {
  return (
    <View style={[styles.topBar, styles.frame]}>
      {book || journal ? (
        <Button label={onDeck ? "Mixtape" : "Library"} icon="back" variant="plain" onPress={onDeck ?? onLibrary} />
      ) : (
        <View style={styles.brand}>
          <View style={styles.brandMark}><Icon name="book" color={colors.ink} /></View>
          <Text style={styles.brandName}>BOOKLOG / LIBRARY</Text>
        </View>
      )}
      {book && onCharacters && (
        <Button label="Characters" variant="plain" onPress={onCharacters} />
      )}
      <IconButton
        name="settings"
        label={book ? "Book settings" : "App defaults"}
        onPress={onSettings}
      />
    </View>
  );
}

function Workspace({ book, state, commit, tab, onTab, defaults, saveStatus, onNavigate, onSummary, onSheet, onDelete, onCreateRange, onRemoveRange }) {
  const { mode, count, index, section } = currentSection(book, defaults);
  const label = labels[mode].single;

  return (
    <View style={[styles.frame, styles.workspace]}>
      <View style={{ gap: 5 }}>
        <Text accessibilityRole="header" style={styles.bookHeading}>{book.title}</Text>
        {!!book.author && <Text style={styles.mutedText}>{book.author}</Text>}
      </View>
      <Links tabs={["Summary", label, "Journal", "Notes"]} selected={tab === "Read" ? label : tab}
        onSelect={(name) => onTab(name === label ? "Read" : name)} />
      {tab === "Journal" ? (
        <Journal state={state} book={book} commit={commit} Button={Button} IconButton={IconButton}
          onWrite={(entry) => onSheet("entry", entry)} />
      ) : tab === "Summary" || tab === "Notes" ? (
        <Overview book={book} notes={tab === "Notes"} commit={commit} saveStatus={saveStatus}
          Button={Button} onAdd={() => { onTab("Read"); onSheet("note"); }} />
      ) : (
        <>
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

          <SummaryCard
            key={book.id + "-" + mode + "-" + index}
            book={book} mode={mode} count={count} index={index} section={section}
            saveStatus={saveStatus} onSummary={onSummary}
            onCreateRange={onCreateRange} onRemoveRange={onRemoveRange}
            Button={Button} Sheet={Sheet} Field={Field}
          />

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
        </>
      )}
    </View>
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

function BookForm({ book, onSave }) {
  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author ?? "");
  const [error, setError] = useState("");

  function submit() {
    if (!title.trim()) {
      setError("Enter a book title.");
      return;
    }
    onSave({ title: title.trim(), author: author.trim() });
  }

  return (
    <>
      <Field label="Book title" value={title} onChangeText={setTitle} placeholder="e.g. The Secret Garden" />
      <Field label="Author (optional)" value={author} onChangeText={setAuthor} placeholder="Author’s name" />
      <FormError error={error} />
      <Button label={book ? "Save changes" : "Create book"} variant="primary" onPress={submit} />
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

function SettingsForm({ defaults, book, onSave, onAppDefaults, onTemplates }) {
  const settings = book ? book.settings : defaults;
  const appBackground = getBackground(defaults.background);
  const [mode, setMode] = useState(settings.mode ?? "");
  const [chapterCount, setChapterCount] = useState(String(settings.chapterCount ?? ""));
  const [pageCount, setPageCount] = useState(String(settings.pageCount ?? ""));
  const [background, setBackground] = useState(book ? (findBackground(settings.background)?.id ?? "") : appBackground.id);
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
    if (background) nextSettings.background = background;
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
      <AppearancePicker value={background} onChange={setBackground} inherited={book ? appBackground : undefined} />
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
      <Button label="Character templates" variant="outline" onPress={onTemplates} />
      {book && <Button label="Open app defaults" variant="plain" onPress={onAppDefaults} />}
    </>
  );
}

function Sheet({ title, onClose, background, scrollRef, contentKey, children }) {
  const currentBackground = useContext(BackgroundContext);
  const palette = background ?? currentBackground;
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.sheetBackdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close dialog" style={styles.dismissArea} onPress={onClose} />
        <SafeAreaView edges={["bottom"]} style={[styles.sheet, { backgroundColor: palette.paper }]}>
          <View style={[styles.sheetHeader, { borderBottomColor: palette.line }]}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>{title}</Text>
            <IconButton name="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView key={contentKey} ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function NotebookScreen({ background, children }) {
  return (
    <BackgroundContext.Provider value={background}>
      <SafeAreaView style={[styles.screen, { backgroundColor: background.paper }]} edges={["top"]}>
        {children}
      </SafeAreaView>
    </BackgroundContext.Provider>
  );
}

function Notebook() {
  const [state, setState] = useState(null);
  const [tab, setTab] = useState("Deck");
  const [bookView, setBookView] = useState("notebook");
  const [templateScope, setTemplateScope] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [saveStatus, setSaveStatus] = useState("saved");
  const readingScroll = useRef(null);
  const sheetScroll = useRef(null);
  useEffect(() => {
    sheetScroll.current?.scrollTo({ y: 0, animated: false });
  }, [templateScope, sheet?.kind]);
  const currentState = useRef(null);
  const pendingWrite = useRef(null);
  const writing = useRef(false);
  const readFailed = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(parseStoredState)
      .then((stored) => openBook(stored, null))
      .then((stored) => {
        if (!active) return;
        currentState.current = stored;
        setState(stored);
      })
      .catch(() => {
        if (!active) return;
        const initial = openBook(createInitialState(), null);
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
    if ((!activeBookId && tab !== "Journal") || sheet || bookView === "characters") return undefined;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setTab("Deck");
      if (activeBookId && tab === "Deck") commit((previous) => openBook(previous, null));
      return true;
    });
    return () => back.remove();
  }, [activeBookId, sheet, bookView, tab]);

  if (!state) {
    return (
      <SafeAreaView style={styles.loading}>
        <StatusBar style="light" />
        <ActivityIndicator color={colors.gold} accessibilityLabel="Loading notebook" />
      </SafeAreaView>
    );
  }

  const book = state.books.find((entry) => entry.id === activeBookId);
  const sheetBook = sheet?.bookId ? state.books.find((item) => item.id === sheet.bookId) : book;
  const deck = book && tab === "Deck" && bookView === "notebook";
  const selected = book ? currentSection(book, state.defaults) : null;
  const appBackground = getBackground(state.defaults.background);
  const paper = book
    ? getBackground(resolveSettings(state.defaults, book.settings).background)
    : appBackground.id === "parchment" ? { ...appBackground, paper: "#E9E6E0" } : appBackground;
  const background = deck ? { ...paper, paper: "#D9DAD6" } : paper;
  const close = () => {
    if (templateScope) setTemplateScope(null);
    else setSheet(null);
  };
  const show = (kind, note) => {
    Keyboard.dismiss();
    setSheet({ kind, note });
  };
  const selectBook = (id, nextTab = "Deck") => {
    setTab(nextTab);
    setBookView("notebook");
    if (id !== activeBookId) commit((previous) => openBook(previous, id));
  };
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
    manage: "Manage book",
    editBook: "Edit book",
    entry: sheet?.note ? "Edit entry" : "New journal entry",
    add: "New book",
    note: sheet?.note ? "Edit note" : "Add note",
    sectionTitle: "Section title",
    jump: "Go to " + (selected ? labels[selected.mode].single.toLowerCase() : "section"),
    bookSettings: "Book settings",
    appSettings: "App defaults",
    bookTemplates: "Book character templates",
  };
  const templateTitles = { app: "App character templates", book: "Book character templates" };

  return (
    <NotebookScreen background={background}>
      <StatusBar style="dark" />
      <TopBar
        journal={!book && tab === "Journal"}
        book={book}
        onLibrary={() => selectBook(null)}
        onDeck={book && !deck ? () => selectBook(book.id) : undefined}
        onCharacters={bookView === "notebook" && !deck ? () => {
          Keyboard.dismiss();
          setBookView("characters");
        } : undefined}
        onSettings={() => show(book ? "bookSettings" : "appSettings")}
      />
      <SafeAreaView edges={["bottom"]} style={[styles.paper, { backgroundColor: background.paper },
        deck && { backgroundImage: "linear-gradient(115deg, #D9DAD6, #F4F2EB 38%, #BCBEBD)" }]}>
        {saveStatus === "unavailable" && bookView !== "characters" && (book || tab === "Journal") && (
          <View style={styles.frame}>
            <Text accessibilityRole="alert" style={styles.errorText}>Could not save changes on this device.</Text>
          </View>
        )}
        <ScrollView automaticallyAdjustKeyboardInsets ref={readingScroll} key={(book?.id ?? "library") + bookView + tab} keyboardShouldPersistTaps="handled">
          {book && bookView === "characters" ? (
            <Characters
              fromDeck={tab === "Deck"}
              state={state} book={book} commit={commit} saveStatus={saveStatus}
              Button={Button} Field={Field} Sheet={Sheet}
              onResetScroll={() => readingScroll.current?.scrollTo({ y: 0, animated: false })}
              onReturn={() => setBookView("notebook")}
              onTemplates={() => show("bookTemplates")}
            />
          ) : deck ? (
            <Mixtape book={book} position={selected} onNavigate={navigate} onTab={setTab}
              onSheet={show} onCast={() => setBookView("characters")} />
          ) : book ? (
            <Workspace
              state={state}
              commit={commit}
              tab={tab}
              onTab={setTab}
              book={book}
              defaults={state.defaults}
              saveStatus={saveStatus}
              onNavigate={navigate}
              onSummary={(summary) => changeSection({ summary })}
              onCreateRange={(start, end) => commit((previous) => addPageRange(previous, book.id, start, end))}
              onRemoveRange={(start, end) => commit((previous) => removePageRange(previous, book.id, start, end))}
              onSheet={show}
              onDelete={confirmDelete}
            />
          ) : tab === "Journal" ? (
            <View style={[styles.frame, styles.workspace]}>
              <Journal state={state} commit={commit} Button={Button} IconButton={IconButton}
                onWrite={(entry) => show("entry", entry)} />
            </View>
          ) : (
            <Library
              state={state}
              Icon={Icon}
              Button={Button}
              saveStatus={saveStatus}
              onNew={() => show("add")}
              onOpen={selectBook}
              onManage={(bookId) => setSheet({ kind: "manage", bookId })}
            />
          )}
        </ScrollView>
      </SafeAreaView>
      {sheet && (!sheet.bookId || sheetBook) && (
        <Sheet
          contentKey={sheet.kind + ":" + (sheetBook?.id ?? "")}
          scrollRef={sheetScroll}
          title={templateTitles[templateScope] ?? titles[sheet.kind]}
          onClose={close}
          background={sheet.kind === "appSettings" ? appBackground : paper}
        >
          {(templateScope || sheet.kind === "bookTemplates") && (
            <CharacterTemplates
              state={state} book={templateScope === "app" ? undefined : sheetBook}
              commit={commit} Button={Button} Field={Field}
              onResetScroll={() => sheetScroll.current?.scrollTo({ y: 0, animated: false })}
            />
          )}
          {sheet.kind === "manage" && (
            <>
              <View>
                <Text style={styles.sectionHeading}>{sheetBook.title}</Text>
                {!!sheetBook.author && <Text style={styles.mutedText}>{sheetBook.author}</Text>}
              </View>
              <Button label="Edit title and author" variant="primary"
                onPress={() => setSheet({ ...sheet, kind: "editBook" })} />
              <Button label="Book settings" variant="outline"
                onPress={() => setSheet({ ...sheet, kind: "bookSettings" })} />
              <Pressable accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={() => {
                Alert.alert('Delete "' + sheetBook.title + '"?',
                  "This permanently removes the book, its summaries, notes and characters. Your journal entries will stay in the journal.",
                  [
                    { text: "Cancel", style: "cancel" },
                    { text: "Delete book", style: "destructive", onPress: () => {
                      commit((previous) => deleteBook(previous, sheetBook.id));
                      close();
                    } },
                  ]);
              }}>
                <Text style={[styles.buttonLabel, styles.errorText]}>Delete book</Text>
              </Pressable>
            </>
          )}
          {(sheet.kind === "add" || sheet.kind === "editBook") && (
            <BookForm book={sheet.kind === "editBook" ? sheetBook : undefined} onSave={(details) => {
              commit((previous) => sheet.kind === "editBook"
                ? updateBookSettings(previous, sheetBook.id, sheetBook.settings, details)
                : createBook(previous, details));
              close();
            }} />
          )}
          {sheet.kind === "entry" && (
            <EntryForm entry={sheet.note} book={book} commit={commit} close={close} Button={Button} Field={Field} />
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
            <View style={templateScope ? { display: "none" } : { gap: 16 }}>
              <SettingsForm
                defaults={state.defaults}
                book={sheet.kind === "bookSettings" ? sheetBook : undefined}
                onAppDefaults={() => show("appSettings")}
                onTemplates={() => {
                  Keyboard.dismiss();
                  setTemplateScope(sheet.kind === "bookSettings" ? "book" : "app");
                }}
                onSave={(settings, details) => {
                  commit((previous) => sheet.kind === "bookSettings"
                    ? updateBookSettings(previous, sheetBook.id, settings, details)
                    : updateAppSettings(previous, settings));
                  close();
                }}
              />
            </View>
          )}
        </Sheet>
      )}
    </NotebookScreen>
  );
}

export default function App() {
  return <SafeAreaProvider><Notebook /></SafeAreaProvider>;
}
