import { type ControlId, focusAfterPress, isEnabled } from './focus';
import type { PresetId } from '../core/presets';
import type { PresetItem } from './preset-view';
import type { View } from './present';

const ANNOUNCE_DELAY_MS = 100;

/** Thin DOM binding: writes a View into the static markup of index.html. */
export class Screen {
  private readonly segmentName = ref('segment-name');
  private readonly segmentPaused = ref('segment-paused');
  private readonly time = ref('time');
  private readonly counterText = ref('counter-text');
  private readonly counterLabel = ref('counter-label');
  private readonly announcer = ref('announcer');
  /** Messages waiting for the live region's next fill. */
  private queuedMessages: string[] = [];
  private readonly presetGroup = ref('presets');
  private readonly presetButtons = new Map<PresetId, HTMLButtonElement>();
  private readonly dialog = ref('confirm') as HTMLDialogElement;
  private readonly dialogOk = ref('confirm-ok');
  private readonly dialogCancel = ref('confirm-cancel');
  private readonly marks = [...ref('marks').querySelectorAll<HTMLElement>('.mark')];
  private readonly controls: Record<ControlId, HTMLButtonElement> = {
    start: control('start'),
    pause: control('pause'),
    reset: control('reset'),
  };

  /** `act` runs the action and returns the view after it; focus is handed off if needed. */
  onControl(id: ControlId, act: () => View): void {
    this.controls[id].addEventListener('click', () => {
      const hadFocus = document.activeElement === this.controls[id];
      const view = act();
      if (hadFocus && !isEnabled(id, view)) this.controls[focusAfterPress(id, view)].focus();
    });
  }

  /** Builds the preset toggles once (§5 «Fila de preajuste»). */
  buildPresets(
    items: PresetItem[],
    onPick: (id: PresetId, button: HTMLButtonElement) => void | Promise<void>,
  ): void {
    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'preset';
      button.setAttribute('aria-labelledby', `preset-${item.id}-title`);
      button.setAttribute('aria-describedby', `preset-${item.id}-desc`);
      button.innerHTML = `
        <span class="preset__circle" aria-hidden="true"></span>
        <span class="preset__text">
          <span class="preset__title" id="preset-${item.id}-title"></span>
          <span class="preset__desc" id="preset-${item.id}-desc"></span>
        </span>`;
      setText(button.querySelector('.preset__circle')!, item.combination);
      setText(button.querySelector('.preset__title')!, item.title);
      setText(button.querySelector('.preset__desc')!, item.description);
      button.addEventListener('click', () => {
        // The pick may await the confirm dialog; a failure surfaces in the console.
        Promise.resolve(onPick(item.id, button)).catch((error: unknown) => {
          console.error('Pomodoro: the preset change failed.', error);
        });
      });
      this.presetButtons.set(item.id, button);
      this.presetGroup.append(button);
    }
  }

  /**
   * Ask «¿Seguro que quieres finalizar el tramo?» in the modal dialog (PD7).
   * Resolves true on «Finalizar tramo», false on «Cancelar» or Escape. Initial focus
   * goes to Cancelar (the safe choice); on close focus returns to `trigger`, the preset
   * that was pressed. The clock keeps running meanwhile.
   */
  confirm(trigger: HTMLElement): Promise<boolean> {
    return new Promise((resolve) => {
      let confirmed = false;
      const finish = (ok: boolean) => {
        confirmed = ok;
        this.dialog.close();
      };
      const onOk = () => finish(true);
      const onCancel = () => finish(false);
      this.dialogOk.addEventListener('click', onOk);
      this.dialogCancel.addEventListener('click', onCancel);
      // Escape fires `cancel` and then closes the dialog natively.
      this.dialog.addEventListener(
        'close',
        () => {
          this.dialogOk.removeEventListener('click', onOk);
          this.dialogCancel.removeEventListener('click', onCancel);
          trigger.focus();
          resolve(confirmed);
        },
        { once: true },
      );
      this.dialog.showModal();
      this.dialogCancel.focus();
    });
  }

  renderPresets(selected: PresetId): void {
    for (const [id, button] of this.presetButtons) {
      const pressed = String(id === selected);
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
  }

  /**
   * Speak through the polite live region. Cleared first and filled on the next task,
   * so a repeated message («En marcha» twice) is still announced. Messages issued
   * within the same delay (a transition and the action that followed it) are
   * spoken together, so the second never overwrites the first.
   */
  announce(message: string): void {
    this.announcer.textContent = '';
    this.queuedMessages.push(message);
    if (this.queuedMessages.length > 1) return;
    window.setTimeout(() => {
      this.announcer.textContent = this.queuedMessages.join('. ');
      this.queuedMessages = [];
    }, ANNOUNCE_DELAY_MS);
  }

  render(view: View): void {
    setText(this.segmentName, view.segmentLabel);
    this.segmentPaused.hidden = !view.paused;
    setText(this.time, view.time);
    setText(this.counterText, view.counterText);
    setText(this.counterLabel, view.counterLabel);
    view.marks.forEach((filled, i) => this.marks[i]?.toggleAttribute('data-filled', filled));

    this.controls.start.disabled = !view.startEnabled;
    this.controls.pause.disabled = !view.pauseEnabled;
    this.controls.reset.disabled = !view.resetEnabled;
    if (view.startVariant === 'disabled') delete this.controls.start.dataset.variant;
    else this.controls.start.dataset.variant = view.startVariant;

    document.body.dataset.surface = view.surface;
    document.body.toggleAttribute('data-paused', view.paused);
    if (document.title !== view.documentTitle) document.title = view.documentTitle;
  }
}

function ref(name: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(`[data-ref="${name}"]`);
  if (!el) throw new Error(`Missing element [data-ref="${name}"]`);
  return el;
}

function control(id: ControlId): HTMLButtonElement {
  const el = document.querySelector<HTMLButtonElement>(`button[data-control="${id}"]`);
  if (!el) throw new Error(`Missing button [data-control="${id}"]`);
  return el;
}

/** Only touch the DOM when the text changes (the loop renders every 250 ms). */
function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
