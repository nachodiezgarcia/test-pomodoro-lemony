import './styles/tokens.css';
import './styles/app.css';
import { Beeper } from './audio/beep';
import { meteorCue } from './core/meteors';
import { Pomodoro, type Segment } from './core/pomodoro';
import { presetById } from './core/presets';
import { actionMessage, minuteWarning, segmentStartMessage } from './ui/announce';
import type { ControlId } from './ui/focus';
import { presetAnnouncement, presetItems } from './ui/preset-view';
import { present } from './ui/present';
import { MeteorLayer } from './ui/meteor-layer';
import { Screen } from './ui/screen';

const TICK_MS = 250;

const pomodoro = new Pomodoro(Date.now);
const screen = new Screen();
const beeper = new Beeper(() => new AudioContext(), Date.now);
const meteors = new MeteorLayer(document.querySelector<HTMLElement>('.meteors')!);

/** Schedule the beep for the end of the running segment. */
function scheduleBeep() {
  const { endsAt } = pomodoro.snapshot();
  if (endsAt !== null) beeper.schedule(endsAt);
}

/** Remaining time at the previous tick, to detect minute crossings. */
let previousRemainingMs: number | null = null;
/** Segment at the previous update, to cue the meteors (PD13); null before the first. */
let previousSegment: Segment | null = null;

function update() {
  const started = pomodoro.tick();
  const snapshot = pomodoro.snapshot();
  const lastStarted = started.at(-1);
  if (lastStarted) {
    scheduleBeep();
    screen.announce(segmentStartMessage(lastStarted));
  } else if (previousRemainingMs !== null) {
    const warning = minuteWarning(previousRemainingMs, snapshot);
    if (warning) screen.announce(warning);
  }
  previousRemainingMs = snapshot.remainingMs;
  // Why: comparing segments between updates also catches the change that happens inside
  // reset() or confirmPreset(); after a long jump only the final segment counts.
  const cue = meteorCue(previousSegment, snapshot.segment);
  if (cue === 'fall') meteors.fall();
  if (cue === 'puff') meteors.puff();
  previousSegment = snapshot.segment;

  const view = present(snapshot);
  screen.render(view);
  screen.renderPresets(snapshot.presetId);
  return view;
}

const ACTIONS: Record<ControlId, () => void> = {
  start: () => {
    pomodoro.start();
    try {
      // Inside the click: the autoplay policy only lets a user gesture start audio.
      beeper.arm();
      scheduleBeep();
    } catch (error) {
      // Why: the timer must keep working without sound.
      console.warn('Pomodoro: Web Audio unavailable; no beep.', error);
    }
  },
  pause: () => {
    pomodoro.pause();
    beeper.cancel();
  },
  reset: () => {
    pomodoro.reset();
    beeper.cancel();
  },
};

for (const id of Object.keys(ACTIONS) as ControlId[]) {
  screen.onControl(id, () => {
    // Why: a segment that ended since the last tick is processed first — with its
    // announcement and beep — so the action applies to the segment now in course.
    update();
    ACTIONS[id]();
    const view = update();
    screen.announce(actionMessage(id, pomodoro.snapshot()));
    return view;
  });
}

screen.buildPresets(presetItems(pomodoro.snapshot().presetId), async (id, button) => {
  update(); // pending transitions first, as for the controls
  const change = pomodoro.selectPreset(id);
  if (change === 'unchanged') return;
  if (change === 'needs-confirmation') {
    if (!(await screen.confirm(button))) return;
    update(); // the segment may have ended while the dialog was open
    // Restarts the segment in course at this moment (it may have changed meanwhile).
    pomodoro.confirmPreset(id);
    beeper.cancel();
  }
  update();
  screen.announce(presetAnnouncement(presetById(id)));
});

update();
setInterval(update, TICK_MS);
