export const maxFailures = 5;

/**
 * Asks the player for the lyrics of every song, one at a time. Only one run goes
 * at once. It ends early on cancel or after maxFailures in a row.
 */
export function createLyricsFetch(api, onChange) {
  let view = { running: false, done: 0, total: 0, found: 0, failed: 0, end: "" };
  let cancelled = false;

  function keep(changes) {
    view = { ...view, ...changes };
    onChange();
  }

  async function run() {
    const songs = await api.songs();
    keep({ total: songs.length });
    let inARow = 0;
    for (const { path } of songs) {
      if (cancelled) {
        return "cancelled";
      }
      try {
        const { lines } = await api.lyrics(path);
        inARow = 0;
        keep({ done: view.done + 1, found: view.found + (lines.length ? 1 : 0) });
      } catch {
        inARow += 1;
        keep({ done: view.done + 1, failed: view.failed + 1 });
        if (inARow === maxFailures) {
          return "stopped";
        }
      }
    }
    return "finished";
  }

  async function start() {
    if (view.running) {
      return;
    }
    cancelled = false;
    keep({ running: true, done: 0, total: 0, found: 0, failed: 0, end: "" });
    let end = "unread";
    try {
      end = await run();
    } catch {
      end = "unread";
    }
    keep({ running: false, end });
  }

  return { start, cancel: () => (cancelled = true), view: () => view };
}
