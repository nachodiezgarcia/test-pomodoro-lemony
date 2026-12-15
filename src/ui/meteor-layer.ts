import { MeteorField, meteorCount, type MeteorSpec } from '../core/meteors';
import { pointerHold } from './pointer-hold';

type Size = 'lg' | 'md' | 'sm';

/** The crystals cut out of the illustration (public/meteors), at their natural size. */
interface Sprite {
  src: string;
  width: number;
  height: number;
  size: Size;
  /** Its colours, for the dust: tokens --meteor-dust-<tone>. */
  tones: Tone[];
}

type Tone = 'gold' | 'red' | 'outline' | 'cyan' | 'plum';
const GOLD: Tone[] = ['gold', 'gold', 'red', 'outline'];
const CYAN: Tone[] = ['cyan', 'cyan', 'plum'];
/** Dust grains per crystal: a few, plus more for a bigger one. */
const GRAINS_BASE = 12;
const GRAINS_PER_PX = 0.12;
/** How far a grain drifts, in crystal radii, and how much the cloud rises, px. */
const DRIFT_REACH = 1.2;
const DRIFT_RISE = 24;

const SPRITES: Sprite[] = [
  { src: '/meteors/cristal-1.png', width: 207, height: 372, size: 'lg', tones: GOLD },
  { src: '/meteors/cristal-2.png', width: 216, height: 389, size: 'lg', tones: GOLD },
  { src: '/meteors/cristal-3.png', width: 200, height: 145, size: 'md', tones: GOLD },
  { src: '/meteors/cristal-4.png', width: 97, height: 286, size: 'md', tones: GOLD },
  { src: '/meteors/cristal-5.png', width: 89, height: 246, size: 'md', tones: GOLD },
  { src: '/meteors/cristal-6.png', width: 71, height: 121, size: 'sm', tones: CYAN },
  { src: '/meteors/cristal-7.png', width: 64, height: 109, size: 'sm', tones: CYAN },
];

/**
 * Thin DOM binding for the meteors (PD13): runs the pure field on animation frames and
 * writes each meteor's position and turn into the aria-hidden layer. The frame loop runs
 * only while something moves.
 */
export class MeteorLayer {
  private readonly root: HTMLElement;
  private readonly field = new MeteorField({ now: () => performance.now(), random: Math.random });
  private readonly elements = new Map<number, { el: HTMLElement; body: HTMLElement; w: number; h: number }>();
  private frame = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    // A new size (a resize, a phone turned) wakes the resting crystals: run until they rest again.
    window.addEventListener('resize', () => {
      this.field.resize(root.clientWidth, root.clientHeight);
      this.loop();
    });
  }

  /**
   * A break started after a Trabajo: the crystals fall. Under reduced motion they appear
   * already resting; in forced colours there are none (PD13).
   */
  fall(): void {
    if (matchMedia('(forced-colors: active)').matches) return;
    this.field.resize(this.root.clientWidth, this.root.clientHeight);
    const sizes = this.sizes();
    // A different handful each break: 5 to 7 of the crystals, in a shuffled order.
    const order = shuffle(SPRITES.map((_, i) => i)).slice(0, meteorCount(Math.random));
    const specs: MeteorSpec[] = order.map((i) => {
      const sprite = SPRITES[i]!;
      const scale = sizes[sprite.size] / Math.max(sprite.width, sprite.height);
      return { sprite: i, width: sprite.width * scale, height: sprite.height * scale };
    });
    this.field.launch(specs, { settled: reducedMotion() });
    this.render();
    this.loop();
  }

  /** Trabajo resumes: every crystal goes «puff» into a cloud of dust that fades. */
  puff(): void {
    for (const m of this.field.clear()) {
      const entry = this.elements.get(m.id);
      entry?.el.remove();
      this.elements.delete(m.id);
      if (!reducedMotion()) this.dust(m.x, m.y, m.radius, SPRITES[m.sprite]!.tones);
    }
  }

  private dust(x: number, y: number, radius: number, tones: Tone[]): void {
    const count = Math.round(GRAINS_BASE + radius * 2 * GRAINS_PER_PX);
    for (let i = 0; i < count; i++) {
      const grain = document.createElement('span');
      grain.className = 'meteor-dust';
      const angle = Math.random() * Math.PI * 2;
      const start = Math.sqrt(Math.random()) * radius * 0.7;
      const reach = radius * DRIFT_REACH * (0.4 + Math.random() * 0.6);
      const scale = 0.6 + Math.random() * 0.9;
      grain.style.left = `${x + Math.cos(angle) * start}px`;
      grain.style.top = `${y + Math.sin(angle) * start}px`;
      grain.style.setProperty('--dust-dx', `${Math.cos(angle) * reach}px`);
      grain.style.setProperty('--dust-dy', `${Math.sin(angle) * reach - DRIFT_RISE}px`);
      grain.style.width = grain.style.height = `calc(var(--meteor-dust-size) * ${scale.toFixed(2)})`;
      grain.style.background = `var(--meteor-dust-${tones[i % tones.length]})`;
      grain.addEventListener('animationend', () => grain.remove());
      this.root.append(grain);
    }
  }

  private loop(): void {
    if (this.frame) return;
    const tick = () => {
      this.field.advance();
      this.render();
      this.frame = this.field.idle ? 0 : requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private render(): void {
    for (const m of this.field.meteors()) {
      let entry = this.elements.get(m.id);
      if (!entry) {
        entry = this.create(m.sprite, m.id);
      }
      entry.el.style.transform = `translate(${m.x - entry.w / 2}px, ${m.y - entry.h / 2}px)`;
      entry.body.style.transform = `rotate(${m.angle}rad)`;
    }
  }

  private create(spriteIndex: number, id: number) {
    const sprite = SPRITES[spriteIndex]!;
    const size = this.sizes()[sprite.size];
    const scale = size / Math.max(sprite.width, sprite.height);
    const w = sprite.width * scale;
    const h = sprite.height * scale;
    const el = document.createElement('div');
    el.className = 'meteor';
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    const body = document.createElement('div');
    body.className = 'meteor__body';
    this.holdable(el, body, id);
    const img = document.createElement('img');
    img.src = sprite.src;
    img.alt = '';
    img.draggable = false;
    body.append(img);
    el.append(body);
    this.root.append(el);
    const entry = { el, body, w, h };
    this.elements.set(id, entry);
    return entry;
  }

  /** Mouse and touch: grab with capture, drag, and let go to throw. */
  private holdable(el: HTMLElement, body: HTMLElement, id: number): void {
    const hold = pointerHold(this.field, id);
    // Only the pointer that holds the crystal lets it go, never a second finger on it.
    const letGo = (event: PointerEvent) => {
      if (!hold.up(event)) return;
      el.removeAttribute('data-held');
      this.loop();
    };
    body.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      if (!hold.down(event)) return;
      body.setPointerCapture(event.pointerId);
      el.setAttribute('data-held', '');
      this.loop();
    });
    body.addEventListener('pointermove', (event) => hold.move(event));
    body.addEventListener('pointerup', letGo);
    body.addEventListener('pointercancel', letGo);
    body.addEventListener('lostpointercapture', letGo);
  }

  /** Sprite sizes from the design tokens (--meteor-size-*), in px. */
  private sizes(): Record<Size, number> {
    const style = getComputedStyle(this.root);
    const px = (name: string) => parseFloat(style.getPropertyValue(`--meteor-size-${name}`));
    return { lg: px('lg'), md: px('md'), sm: px('sm') };
  }
}

function reducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}
