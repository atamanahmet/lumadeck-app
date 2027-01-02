/**
 * What a press on the speaker does: the level to set and the level to remember.
 * Null when the volume is 0 and nothing is remembered.
 */
export function muteStep(level, remembered, cap) {
  if (level > 0) {
    return { level: 0, remembered: level };
  }
  return remembered ? { level: Math.min(remembered, cap ?? remembered), remembered: null } : null;
}
