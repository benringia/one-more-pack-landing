// When the trailer plays by itself, and what its button says. No DOM here, so Node tests it.

const HALF = 0.5;

// ratio: how much of the video is on screen (0 to 1); held: the visitor paused it (until they press play again);
// reduced: the page moves less (the Motion switch or the system setting)
export const autoplays = ({ ratio, held, reduced }) => ratio >= HALF && !held && !reduced;

// The button names what pressing it does
export const toggleLabel = (paused) => (paused ? 'Play the trailer' : 'Pause the trailer');
