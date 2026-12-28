const errors = {
  player: {
    busy: "Still loading the track. Try again in a moment.",
    no_disc: "No disc. Put one in and press play.",
    no_such_track: "There is no track that way.",
    drive_lost: "The drive is gone. Check its cable, then press play.",
    drive_not_answering: "The drive does not answer. Unplug it and plug it in again.",
    player_unavailable: "The audio output does not work. Restart the deck.",
    unavailable: "Cannot reach the player. Try again in a moment.",
    not_allowed: "Your role does not allow this.",
    internal: "Something went wrong on the deck. Try again.",
  },
  screen: {
    busy: "Another upload is running. Try again when it ends.",
    not_found: "That animation is no longer there.",
    already_exists: "An animation with this name exists. Rename the file.",
    too_large: "The file is too large. Pick a smaller GIF.",
    no_space: "No room for more animations. Remove one first.",
    bad_animation: "The screen cannot show this file. Pick a GIF of 240 by 240 or smaller.",
    unavailable: "The screen cannot do that now. Check that the screen and the player run on the deck.",
    not_allowed: "Your role does not allow this.",
    internal: "Something went wrong on the deck. Try again.",
  },
};

export const driveText = {
  no_disc: "No disc",
  reading: "Reading the disc",
  lost: errors.player.drive_lost,
  not_answering: errors.player.drive_not_answering,
};

/**
 * The words of the page for an error of "player" or "screen". An unknown code
 * keeps the words of the service.
 */
export function errorText(service, { code, message }) {
  return errors[service][code] ?? message;
}
