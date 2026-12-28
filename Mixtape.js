import React from "react";
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { styles } from "./styles";

const ink = "#202121";
const mono = Platform.OS === "ios" ? "Menlo" : "monospace";
const center = { alignItems: "center", justifyContent: "center" };
const label = { fontFamily: mono, color: ink, fontWeight: "700", fontSize: 11 };
const row = { flexDirection: "row", alignItems: "center", justifyContent: "space-between" };
const s = StyleSheet.create({
  body: { paddingTop: 9, paddingBottom: 30, gap: 18, maxWidth: 520 },
  label: { ...label, letterSpacing: 1 },
  heading: { color: ink, fontSize: 35, letterSpacing: -1.5, fontWeight: "900" },
  deck: { borderRadius: 16, backgroundColor: "#282928", padding: 14, gap: 12,
    boxShadow: "0 2px 2px #ffffff, inset 0 3px 7px #000000" },
  sticker: { backgroundColor: "#EDE9D7", borderRadius: 7, overflow: "hidden" },
  tapeLabel: { ...row, padding: 12, gap: 6 },
  side: { ...label, color: "white", backgroundColor: ink, padding: 6, fontSize: 14 },
  track: { flex: 1, color: ink, textAlign: "center", fontStyle: "italic", fontSize: 20,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif" },
  window: { ...row, marginHorizontal: 10, marginBottom: 12, borderRadius: 40, padding: 7, backgroundColor: "#161717" },
  wheel: { ...center, height: 54, width: 54, borderRadius: 27, borderWidth: 4, borderColor: "#CCCDC9", backgroundColor: "#333" },
  spoke: { position: "absolute", backgroundColor: "#C9C9C3", width: 4, height: 46 },
  hub: { width: 30, height: 30, borderRadius: 15, backgroundColor: ink, borderWidth: 5, borderColor: "#D1D1CA" },
  gauge: { flex: 1, backgroundColor: "#BDBFB8", marginHorizontal: 10, height: 18, flexDirection: "row" },
  author: { ...label, color: "#E1DDCE", textAlign: "center", letterSpacing: 1.2 },
  counter: { ...row, flexWrap: "wrap", gap: 6, minHeight: 44 },
  digits: { fontFamily: mono, fontSize: 24, color: "#FFF1D6", backgroundColor: ink, letterSpacing: 3, paddingHorizontal: 9, paddingVertical: 4 },
  ruler: { ...row, height: 18, alignItems: "flex-end", borderBottomWidth: 2, borderColor: ink, marginTop: 6 },
  needle: { position: "absolute", bottom: -4, backgroundColor: "#FF5722", width: 4, height: 23, marginLeft: -2 },
  keys: { backgroundColor: ink, flexDirection: "row", borderRadius: 6, gap: 3, padding: 4 },
  key: { ...center, flex: 1, gap: 5, minHeight: 68, borderRadius: 3, backgroundColor: "#DBDBD7",
    backgroundImage: "linear-gradient(180deg, #FAF9F3, #BCBDB8)", borderBottomWidth: 7, borderBottomColor: "#84847F" },
  write: { backgroundColor: "#FF6329", backgroundImage: "linear-gradient(180deg, #FF8044, #FF5722)", borderBottomColor: "#A93813" },
  pushed: { borderBottomWidth: 2, paddingTop: 5 },
  glyph: { fontSize: 17, fontWeight: "bold", color: ink },
  links: { ...row, flexWrap: "wrap", justifyContent: "space-around", gap: 6 },
  link: { ...label, fontSize: 13, paddingVertical: 14 },
  target: { ...center, minWidth: 44, minHeight: 44, paddingHorizontal: 4 },
  grille: { ...row, marginHorizontal: 3 },
});

function Reel({ index }) {
  return (
    <View style={[s.wheel, { transform: [{ rotate: (index % 5) * 12 + "deg" }] }]}>
      {["0deg", "60deg", "120deg"].map((rotate) => (
        <View key={rotate} style={[s.spoke, { transform: [{ rotate }] }]} />
      ))}
      <View style={s.hub} />
    </View>
  );
}

export default function Mixtape({ book, position, onNavigate, onTab, onSheet, onCast }) {
  const { mode, count, section, index } = position;
  const progress = index / count;
  const track = section.title || (mode === "chapter" ? "Chapter " : "Page ") + index;
  const { width, fontScale } = useWindowDimensions();
  const wrap = Math.min(width, 520) < 288 * fontScale;
  const keys = [
    ["PREV", "◀◀", "Previous " + mode, () => onNavigate(index - 1), index === 1],
    ["READ", "▶", "Open " + mode + " summary", () => onTab("Read")],
    ["WRITE", "●", "Write a journal entry", () => onSheet("entry")],
    ["NEXT", "▶▶", "Next " + mode, () => onNavigate(index + 1), index === count],
    ["LIST", "▲", "Choose a " + mode, () => onSheet("jump")],
  ];
  return (
    <View style={[styles.frame, s.body]}>
      <View>
        <Text style={s.label}>BOOKLOG / STEREO</Text>
        <Text accessibilityRole="header" style={s.heading}>{book.title}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={"Open " + track}
        onPress={() => onTab("Read")} style={({ pressed }) => [s.deck, pressed && styles.pressed]}>
        <View style={s.sticker}>
          <View style={s.tapeLabel}>
            <Text style={s.side}>{mode === "chapter" ? "A" : "B"}</Text>
            <Text style={s.track}>{track}</Text>
            <Text style={s.label}>C90</Text>
          </View>
          <View style={s.window}>
            <Reel index={index} />
            <View style={s.gauge}>
              <View style={{ flex: 1 - progress, backgroundColor: "#714322" }} />
              <View style={{ flex: 0.55 }} />
              <View style={{ flex: progress, backgroundColor: "#714322" }} />
            </View>
            <Reel index={index} />
          </View>
          {["#FFAC16", "#FF5E23", "#A73120"].map((backgroundColor) => (
            <View key={backgroundColor} style={{ height: 11, backgroundColor }} />
          ))}
        </View>
        <Text style={s.author}>●  {book.author || "BOOKLOG"}  ●</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={mode + " " + index + " of " + count}
        onPress={() => onSheet("jump")}>
        <View style={s.counter}>
          <View>
            <Text style={s.label}>{mode.toUpperCase()} COUNTER</Text>
            <Text style={styles.mutedText}>{index} of {count}</Text>
          </View>
          <Text style={s.digits} adjustsFontSizeToFit numberOfLines={1}>{String(index).padStart(3, "0")}</Text>
        </View>
        <View style={s.ruler}>
          {Array.from({ length: 51 }, (_, i) => <View key={i} style={{ width: 1, height: i % 5 ? 9 : 16, backgroundColor: ink }} />)}
          <View style={[s.needle, { left: progress * 100 + "%" }]} />
        </View>
      </Pressable>
      <View style={[s.keys, wrap && { flexWrap: "wrap" }]}>
        {keys.map(([name, symbol, description, press, disabled]) => (
          <Pressable key={name} accessibilityRole="button" accessibilityLabel={description}
            disabled={!!disabled} accessibilityState={{ disabled: !!disabled }} onPress={press}
            style={({ pressed }) => [s.key, wrap && { flexBasis: "30%" }, name === "WRITE" && s.write,
              pressed && s.pushed, disabled && styles.disabled]}>
            <Text style={s.glyph} maxFontSizeMultiplier={1.25}>{symbol}</Text>
            <Text style={s.label} maxFontSizeMultiplier={1.4}>{name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.links}>
        {["Book summary", "Cast", "Notes", "Journal"].map((name) => (
          <Pressable key={name} accessibilityRole="button"
            style={({ pressed }) => [s.target, pressed && styles.pressed]}
            onPress={name === "Cast" ? onCast : () => onTab(name === "Book summary" ? "Summary" : name)}>
            <Text style={s.link}>{name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.grille}>
        {Array.from({ length: 44 }, (_, i) => <View key={i} style={{ width: 3, height: 28, backgroundColor: "#393938" }} />)}
      </View>
    </View>
  );
}
