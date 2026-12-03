import React from "react";
import { Pressable, Text, View } from "react-native";
import { BACKGROUNDS } from "./appearance";
import { styles } from "./styles";

export default function AppearancePicker({ value, onChange, inherited }) {
  const options = BACKGROUNDS.map((background) => ({
    value: background.id,
    label: background.label,
    background,
  }));
  if (inherited) {
    options.unshift({ value: "", label: "App default (" + inherited.label + ")", background: inherited });
  }

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>Background</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Background" style={styles.modeOptions}>
        {options.map((option) => {
          const checked = value === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [styles.backgroundOption, checked && styles.selectedOption, pressed && styles.pressed]}
            >
              <View style={[styles.backgroundSwatch, { backgroundColor: option.background.paper }]}>
                <View style={[styles.backgroundSwatchHeader, { backgroundColor: option.background.hero }]} />
              </View>
              <Text style={styles.backgroundOptionLabel}>{option.label}</Text>
              {checked && (
                <Text accessible={false} importantForAccessibility="no" allowFontScaling={false} style={styles.backgroundOptionCheck}>✓</Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
