import React, { useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { currentSection, deleteEntry, readingLog, saveEntry, updateBookSummary } from "./model";
import { colors, styles } from "./styles";

const bindings = [
  ["#205849", "#FFF1D1", "100%", 85],
  ["#C1532D", "#FFF7E8", "92%", 60],
  ["#F5CD72", "#47281A", "95%", 64],
  ["#354A69", "#FFF2D4", "99%", 70],
  ["#843B33", "#FFF2DB", "89%", 56],
];

const serif = Platform.OS === "ios" ? "Georgia" : "serif";
const mono = Platform.OS === "ios" ? "Menlo" : "monospace";
const s = StyleSheet.create({
  shelf: { paddingTop: 14, paddingBottom: 40, gap: 23 },
  heading: { fontFamily: serif, fontSize: 37, fontWeight: "bold", letterSpacing: -1.5, color: colors.ink },
  spine: {
    alignSelf: "center", flexDirection: "row", borderRadius: 6,
    borderTopWidth: 2, borderTopColor: "#FFFFFF35", borderBottomWidth: 4,
    borderBottomColor: "#00000026",
    boxShadow: "0 4px 6px #26160939, inset 0 3px 5px #FFFFFF23, inset 0 -5px 6px #00000026",
  },
  open: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 14, paddingVertical: 10 },
  more: { width: 46, minHeight: 46, alignItems: "center", justifyContent: "center" },
  number: { fontFamily: mono, fontSize: 12, borderRightWidth: 1, paddingRight: 11 },
  title: { fontFamily: serif, fontSize: 20, flex: 1 },
  percent: { fontSize: 12, fontVariant: ["tabular-nums"] },
  resume: { backgroundColor: colors.ink, padding: 15, borderRadius: 8, alignItems: "center" },
  resumeText: { color: colors.white, fontSize: 15, fontWeight: "600", textAlign: "center" },
  links: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-around" },
  link: { flexDirection: "row", gap: 6, alignItems: "center", paddingHorizontal: 6, minHeight: 44, justifyContent: "center", borderBottomWidth: 2, borderColor: "transparent" },
  selected: { borderColor: colors.ink },
  label: { color: colors.ink, fontWeight: "600", fontSize: 14 },
  caption: { fontFamily: mono, color: colors.muted, fontSize: 12, lineHeight: 19 },
  prose: { fontFamily: serif, color: colors.ink, fontSize: 18, lineHeight: 27 },
  entries: { gap: 15 },
});

const icons = { Summary: "book", Journal: "edit", Notes: "notes" };

export function Links({ tabs, selected, onSelect, Icon }) {
  return (
    <View style={s.links}>
      {tabs.map((tab) => (
        <Pressable key={tab} accessibilityRole="button" accessibilityState={{ selected: tab === selected }}
          onPress={() => onSelect(tab)}
          style={({ pressed }) => [s.link, tab === selected && s.selected, pressed && styles.pressed]}>
          {Icon && <Icon name={icons[tab]} />}
          <Text style={s.label}>{tab}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Library({ state, saveStatus, onNew, onOpen, onManage, Button, Icon }) {
  const { books, defaults, lastBookId } = state;
  const recent = books.find((book) => book.id === lastBookId) ?? books[0];
  return (
    <View style={[styles.frame, s.shelf]}>
      <View>
        <Text accessibilityRole="header" style={s.heading}>On my shelf</Text>
        <Text style={styles.mutedText}>{books.length} {books.length === 1 ? "book" : "books"}</Text>
      </View>
      {saveStatus === "unavailable" && <Text accessibilityRole="alert" style={styles.errorText}>Could not save changes on this device.</Text>}
      <View>
        {books.map((book, i) => {
          const { mode, index, count } = currentSection(book, defaults);
          const [backgroundColor, color, width, minHeight] = bindings[i % bindings.length];
          const percent = Math.min(index === count ? 100 : 99, Math.round(index * 100 / count));
          return (
            <View key={book.id} style={[s.spine, { width, minHeight, backgroundColor }]}>
              <Pressable accessibilityRole="button"
                accessibilityLabel={[book.title, book.author, `${mode} ${index} of ${count}`].filter(Boolean).join(", ")}
                onPress={() => onOpen(book.id)} onLongPress={() => onManage(book.id)}
                style={({ pressed }) => [s.open, pressed && styles.pressed]}>
                <Text style={[s.number, { color, borderColor: color }]}>{String(i + 1).padStart(2, "0")}</Text>
                <Text style={[s.title, { color }]}>{book.title}</Text>
                <Text style={[s.percent, { color }]}>{percent}%</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={"Manage " + book.title}
                style={({ pressed }) => [s.more, pressed && styles.pressed]} onPress={() => onManage(book.id)}>
                <Text style={{ color, letterSpacing: 1 }}>•••</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {recent ? (
        <View style={{ gap: 10 }}>
          <Pressable accessibilityRole="button" onPress={() => onOpen(recent.id)}
            style={({ pressed }) => [s.resume, pressed && styles.pressed]}>
            <Text style={s.resumeText}>Continue {recent.title}  →</Text>
          </Pressable>
          <Links tabs={["Summary", "Journal", "Notes"]} Icon={Icon}
            onSelect={(tab) => onOpen(tab === "Journal" ? null : recent.id, tab)} />
        </View>
      ) : <Links tabs={["Journal"]} Icon={Icon} onSelect={() => onOpen(null, "Journal")} />}
      <Button label="New book" icon="plus" variant="outline" onPress={onNew} />
    </View>
  );
}

function location(row) {
  if (row.end) return "Pages " + row.index + " to " + row.end;
  return (row.mode === "chapter" ? "Chapter " : "Page ") + row.index;
}

export function Overview({ book, notes, commit, saveStatus, Button, onAdd }) {
  const rows = readingLog(book).filter((row) => notes ? row.notes.length : row.summary.trim());
  return (
    <View style={s.entries}>
      {notes ? (
        <Button label="Add note at current position" icon="plus" variant="outline" onPress={onAdd} />
      ) : (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.sectionHeading}>Book summary</Text>
          <TextInput multiline textAlignVertical="top" style={[styles.summaryInput, s.prose]}
            scrollEnabled={false} selectionColor={colors.selection}
            accessibilityLabel="Book summary" placeholder="What would you like to remember about this book?"
            placeholderTextColor={colors.muted} value={book.summary ?? ""}
            onChangeText={(text) => commit((state) => updateBookSummary(state, book.id, text))} />
          <Text style={styles.mutedText}>{saveStatus === "saved" ? "Saved" : saveStatus === "saving" ? "Saving..." : "Could not save"}</Text>
        </View>
      )}
      <Text accessibilityRole="header" style={styles.sectionHeading}>{notes ? "All notes" : "Section summaries"}</Text>
      {!rows.length && <Text style={styles.mutedText}>{notes ? "Your notes will appear here." : "Your chapter and page summaries will appear here."}</Text>}
      {rows.map((row) => (
        <View key={row.mode + row.index + ":" + (row.end ?? "")} style={styles.noteCard}>
          <Text style={s.caption}>{location(row)}{row.title ? " / " + row.title : ""}</Text>
          {notes ? row.notes.map((note) => (
            <View key={note.id}>
              {!!note.title && <Text style={styles.fieldLabel}>{note.title}</Text>}
              <Text selectable style={styles.noteBody}>{note.body}</Text>
            </View>
          )) : <Text selectable style={s.prose}>{row.summary}</Text>}
        </View>
      ))}
    </View>
  );
}

export function Journal({ state, book, commit, onWrite, Button, IconButton }) {
  const entries = (state.journal ?? []).filter((entry) => !book || entry.bookId === book.id);
  function remove(id) {
    Alert.alert("Delete this journal entry?", "You cannot undo this.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => commit((previous) => deleteEntry(previous, id)) },
    ]);
  }
  return (
    <View style={s.entries}>
      <Text accessibilityRole="header" style={styles.sectionHeading}>{book ? "Reading journal" : "All journal entries"}</Text>
      <Button label="Write an entry" icon="plus" variant="primary" onPress={() => onWrite()} />
      {!entries.length && <Text style={styles.mutedText}>{book ? "Entries here include your current reading position." : "Write here for yourself, or open a book to link an entry to it."}</Text>}
      {entries.map((entry) => {
        const source = state.books.find((item) => item.id === entry.bookId);
        return (
          <View key={entry.id} style={styles.noteCard}>
            <View style={styles.noteTop}>
              <Text style={[s.caption, styles.flex]}>{new Date(entry.createdAt).toLocaleString()}</Text>
              <IconButton name="edit" label="Edit entry" onPress={() => onWrite(entry)} />
              <IconButton name="delete" label="Delete entry" onPress={() => remove(entry.id)} />
            </View>
            {(source || entry.formerBookTitle) && (
              <Text style={styles.mutedText}>{source?.title ?? entry.formerBookTitle} / {location(entry)}</Text>
            )}
            <Text selectable style={s.prose}>{entry.body}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function EntryForm({ entry, book, commit, close, Field, Button }) {
  const [body, setBody] = useState(entry?.body ?? "");
  return (
    <>
      <Field label="Journal entry" multiline value={body} onChangeText={setBody} placeholder="What's on your mind?" />
      <Button label="Save entry" variant="primary" disabled={!body.trim()} onPress={() => {
        commit((state) => saveEntry(state, { id: entry?.id, body, bookId: book?.id }));
        close();
      }} />
    </>
  );
}
