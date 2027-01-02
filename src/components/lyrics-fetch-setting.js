import { maxFailures } from "../state/lyrics-fetch.js";
import { createButton } from "./button.js";
import { element } from "./element.js";

const endText = {
  finished: "",
  cancelled: "Cancelled. Run again to continue.",
  stopped: `Stopped after ${maxFailures} failures in a row. Run again to retry.`,
};

function statusText({ running, done, total, found, failed, end }) {
  if (running) {
    return total ? `${done} of ${total}, ${found} found` : "Reading the library";
  }
  if (end === "unread") {
    return "The library could not be read. Try again.";
  }
  return end ? `Lyrics for ${found} of ${total} songs, ${failed} failed. ${endText[end]}`.trim() : "";
}

/**
 * The button that fetches all lyrics, with its progress.
 */
export function createLyricsFetchSetting({ onStart, onCancel }) {
  const start = createButton({ label: "Fetch all lyrics", onClick: onStart });
  const cancel = createButton({ label: "Cancel", onClick: onCancel });
  const status = element("p", "field");
  status.setAttribute("role", "status");
  const note = element("p", "field", "Looks up lyrics for every song. Keep this page open until it finishes.");

  function update(view) {
    start.disabled = view.running;
    cancel.hidden = !view.running;
    status.textContent = statusText(view);
  }

  return { elements: [note, start, cancel, status], update };
}
