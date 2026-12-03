import React, { useRef, useState } from "react";
import { Keyboard, StyleSheet, Text, TextInput, View } from "react-native";
import { parseCount } from "./model";
import { findPageRange, savedPageRangesFor, validatePageRange } from "./summary";
import { colors, styles } from "./styles";

const saveLabels = {
  saved: "Saved on device",
  saving: "Saving…",
  unavailable: "Autosave unavailable",
};

function rangeLabel(range) {
  return "Pages " + range.start + "–" + range.end;
}

function dateLabel(label, time) {
  if (!Number.isFinite(time)) return null;
  return label + " " + new Date(time).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function SummaryDates({ section }) {
  if (!section.summary.trim()) return null;
  const added = dateLabel("Added", section.summaryAddedAt);
  const edited = dateLabel("Edited", section.summaryEditedAt);
  if (!added && !edited) return null;

  return (
    <View style={localStyles.dates}>
      {added && <Text style={styles.fieldHint}>{added}</Text>}
      {edited && <Text style={styles.fieldHint}>{edited}</Text>}
    </View>
  );
}

function RangeForm({ book, count, index, Button, Field, onSave }) {
  const prevIsFree = index > 1 && !findPageRange(book, index - 1);
  const nextIsFree = index < count && !findPageRange(book, index + 1);
  const [start, setStart] = useState(String(prevIsFree && !nextIsFree ? index - 1 : index));
  const [end, setEnd] = useState(nextIsFree ? String(index + 1) : prevIsFree ? String(index) : "");
  const [error, setError] = useState("");
  const endInput = useRef(null);

  function submit() {
    const first = parseCount(start);
    const last = parseCount(end);
    const problem = validatePageRange(book, first, last, count);
    if (problem) {
      setError(problem);
      return;
    }
    onSave(first, last);
  }

  return (
    <>
      <Text style={styles.formDescription}>
        Pages in this range will share one summary. Any existing summaries will appear in the shared summary.
      </Text>
      <Field
        label="Start page"
        value={start}
        onChangeText={setStart}
        keyboardType="number-pad"
        selectTextOnFocus
        returnKeyType="next"
        onSubmitEditing={() => endInput.current?.focus()}
      />
      <Field
        ref={endInput}
        label="End page"
        value={end}
        onChangeText={setEnd}
        keyboardType="number-pad"
        selectTextOnFocus
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {error ? (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorText}>
          {error}
        </Text>
      ) : null}
      <Button label="Combine pages" variant="primary" onPress={submit} />
    </>
  );
}

export default function SummaryCard({
  book, mode, count, index, section, saveStatus, onSummary, onCreateRange, onRemoveRange, Button, Field, Sheet,
}) {
  const [dialog, setDialog] = useState(null);
  const range = mode === "page" ? findPageRange(book, index) : undefined;
  const savedRanges = mode === "page" ? savedPageRangesFor(book, index) : [];
  const scope = range ? "Pages " + range.start + " through " + range.end : (mode === "page" ? "Page " : "Chapter ") + index;
  const subject = range ? "these pages" : "this " + mode;
  const close = () => setDialog(null);

  function show(which) {
    Keyboard.dismiss();
    setDialog(which);
  }

  return (
    <View style={styles.card}>
      <View style={styles.summaryHeader}>
        <Text accessibilityRole="header" style={styles.sectionHeading}>Summary</Text>
        <View style={styles.saveBadge}>
          <View style={[styles.saveDot, saveStatus === "unavailable" && styles.errorDot]} />
          <Text style={styles.saveLabel} accessibilityLiveRegion={saveStatus === "unavailable" ? "polite" : "none"}>
            {saveLabels[saveStatus]}
          </Text>
        </View>
      </View>
      {range && <Text style={[styles.mutedText, localStyles.rangeLabel]}>{rangeLabel(range)}</Text>}
      <TextInput
        key={book.id + "-" + mode + "-" + index + (range ? "-range" : "")}
        testID="summary-input"
        accessibilityLabel={scope + " summary"}
        placeholder={"Summarize " + subject + " in your own words…"}
        placeholderTextColor={colors.muted}
        selectionColor={colors.selection}
        style={styles.summaryInput}
        value={section.summary}
        onChangeText={onSummary}
        multiline
        scrollEnabled={false}
        textAlignVertical="top"
      />
      <SummaryDates section={section} />
      {mode === "page" && (count > 1 || range || savedRanges.length > 0) && (
        <View style={localStyles.actions}>
          {range ? (
            <Button label="Separate pages" variant="outline" onPress={() => show("separate")} />
          ) : count > 1 ? (
            <Button label="Combine pages" variant="outline" onPress={() => show("combine")} />
          ) : null}
          {savedRanges.length > 0 && (
            <Button label="Saved range summaries" onPress={() => show("saved")} />
          )}
        </View>
      )}
      {dialog === "combine" && (
        <Sheet title="Combine pages" onClose={close}>
          <RangeForm book={book} count={count} index={index} Button={Button} Field={Field} onSave={(start, end) => {
            onCreateRange(start, end);
            close();
          }} />
        </Sheet>
      )}
      {dialog === "separate" && range && (
        <Sheet title="Separate pages?" onClose={close}>
          <Text style={styles.formDescription}>
            {rangeLabel(range)} will show their individual summaries again.
            {range.summary.trim() ? " The shared summary will appear under Saved range summaries on these pages." : ""}
          </Text>
          <Button label="Separate pages" variant="primary" onPress={() => {
            onRemoveRange(range.start, range.end);
            close();
          }} />
        </Sheet>
      )}
      {dialog === "saved" && (
        <Sheet title="Saved range summaries" onClose={close}>
          {savedRanges.map((saved, position) => (
            <View key={position} style={[styles.card, localStyles.savedRange]}>
              <Text accessibilityRole="header" style={styles.fieldLabel}>{rangeLabel(saved)}</Text>
              <Text selectable style={styles.noteBody}>{saved.summary}</Text>
              <SummaryDates section={saved} />
            </View>
          ))}
        </Sheet>
      )}
    </View>
  );
}

const localStyles = StyleSheet.create({
  rangeLabel: { fontWeight: "600", marginBottom: 7 },
  dates: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 3, marginTop: 6 },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 10 },
  savedRange: { gap: 7 },
});
