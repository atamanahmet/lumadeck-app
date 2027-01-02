export const offsetLimit = 10000;
export const defaultLimit = 3000;
export const offsetStep = 100;

const tidy = (ms, limit) => Math.min(limit, Math.max(-limit, Math.round(ms / offsetStep) * offsetStep)) || 0;

export function offsetText(ms) {
  const tenths = Math.round(ms / 100);
  return `${tenths > 0 ? "+" : ""}${(tenths / 10).toFixed(1)} s`;
}

/**
 * The lyrics timing: this device's own value when set, else the deck default,
 * else 0. deck is null when the gateway has no default.
 */
export function createLyricsOffset(api, preferences, onChange) {
  let deck = null;
  let note = "";

  const own = () => preferences.values().lyricsOffsetMs;
  const value = () => own() ?? deck ?? 0;

  async function load() {
    try {
      deck = (await api.settings()).lyrics_offset_ms ?? null;
    } catch {
      return;
    }
    onChange();
  }

  function set(ms) {
    preferences.set("lyricsOffsetMs", tidy(ms, offsetLimit));
    onChange();
  }

  async function setDefault(ms) {
    const before = deck;
    deck = tidy(ms, defaultLimit);
    note = "";
    onChange();
    try {
      await api.setLyricsOffset(deck);
    } catch (error) {
      deck = before;
      note = `Not saved. ${error.message.trim()}`;
      onChange();
    }
  }

  return {
    load,
    set,
    setDefault,
    reset: () => set(deck ?? 0),
    view: () => ({ ms: value(), own: own() !== null, deck, note }),
  };
}
