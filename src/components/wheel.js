import { createNotches } from "../state/notches.js";
import { createWheelGesture, hasScroll, stepValue } from "../state/wheel.js";
import { createVolumeFlash } from "./volume-flash.js";

const scrolls = /auto|scroll|overlay/;
const saveRest = 500;

/**
 * Whether the target or a box around it, up to limit, is a scroll area.
 */
function inScrollArea(target, limit) {
  for (let node = target; node && node !== document.documentElement; node = node.parentElement) {
    if (scrolls.test(getComputedStyle(node).overflowY) && hasScroll(node)) {
      return true;
    }
    if (node === limit) {
      return false;
    }
  }
  const page = document.scrollingElement;
  return getComputedStyle(page).overflowY !== "hidden" && hasScroll(page);
}

const controlTakes = (target) => target === document.activeElement && target.matches("input[type=number], select");

function sliderAt(target, y) {
  const box = target.matches(".cap-marker") && target.getBoundingClientRect();
  const under = box && y > box.top + box.height / 2;
  const range = target.matches("input[type=range]") && (!box || under)
    ? target : target.closest(".slider, .volume-row")?.querySelector("input[type=range]");
  return range && !range.disabled ? range : null;
}

/**
 * Moves any slider under the pointer like a drag, and saves once the wheel
 * rests.
 */
function createSliderSteps() {
  let moved = null;
  let timer = 0;

  function save() {
    clearTimeout(timer);
    const input = moved;
    moved = null;
    input?.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function step(input, steps) {
    if (moved && moved !== input) {
      save();
    }
    const value = Number(input.value);
    const next = stepValue(value, steps, { min: Number(input.min || 0), max: Number(input.max || 100), step: Number(input.step || 1) });
    if (next !== value) {
      input.value = next;
      moved = input;
      input.dispatchEvent(new CustomEvent("input", { bubbles: true, detail: { wheel: true } }));
    }
    if (moved) {
      clearTimeout(timer);
      timer = setTimeout(save, saveRest);
    }
  }

  window.addEventListener("pointerdown", save, true);
  return step;
}

/**
 * The one wheel listener. A slider under the pointer takes the wheel. Else,
 * while everywhere() is true, the wheel turns the volume outside scroll areas. volume has the bar as element, ready() and turn(steps), which
 * returns the new level.
 */
export function createWheel(volume, everywhere) {
  const notches = createNotches();
  const gesture = createWheelGesture();
  const stepSlider = createSliderSteps();
  const flash = createVolumeFlash();

  window.addEventListener("wheel", (event) => {
    const { target, deltaX, deltaY } = event;
    const dialog = [...document.querySelectorAll("dialog[open]")].at(-1);
    const slider = sliderAt(target, event.clientY);
    const other = event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey
      || Math.abs(deltaX) > Math.abs(deltaY);
    const used = other || (!slider && (controlTakes(target) || inScrollArea(target, dialog)));
    const free = gesture(event.timeStamp, used);
    if (used || !deltaY) {
      return;
    }
    const onVolume = slider ? slider === volume.element.querySelector("input") : everywhere();
    if (slider ? !free : !onVolume || !volume.ready()) {
      return;
    }
    event.preventDefault();
    const steps = free ? notches(event) : 0;
    if (slider && !onVolume) {
      stepSlider(slider, steps);
    } else if (steps && volume.ready()) {
      const level = volume.turn(steps);
      if (dialog) {
        flash(dialog, level);
      }
    }
  }, { passive: false });
}
