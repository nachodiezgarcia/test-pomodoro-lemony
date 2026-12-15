import type { Segment } from './pomodoro';

/**
 * Meteors in the break (PD13): a pure, hand-written rigid-body simulation — no
 * dependencies (task #1's requirement). Units are CSS px and seconds, y grows down.
 * Time comes from the injected `now()` (ms) and advances in fixed steps, so the
 * motion is the same at any frame rate.
 */

/** px/s² — about a screen-height drop in under a second: real-time, not slow motion. */
export const GRAVITY = 2400;
/** Fixed simulation step, s. */
const STEP = 1 / 120;
/** Longest gap caught up at once, s: after a hidden tab the motion goes on, it does not jump. */
const MAX_CATCH_UP = 0.1;
/**
 * A meteor that drifts less than `SLEEP_DRIFT` px and `SLEEP_TURN` rad in `SLEEP_AFTER` s
 * falls asleep (stops simulating). Drift, not speed: in a pile each step's gravity
 * leaves a small speed that the contacts take back, so speed never reads zero.
 */
const SLEEP_DRIFT = 1.5;
const SLEEP_TURN = 0.03;
const SLEEP_AFTER = 0.4;
/** A crystal faster than this, px/s, wakes the sleeping ones it touches or leaves. */
const WAKE_SPEED = 60;
/** Bounce and friction against the screen's edges. */
const WALL_BOUNCE = 0.35;
const WALL_FRICTION = 0.6;
/** Rolling resistance while touching an edge, 1/s: a crystal is not a wheel. */
const ROLL_DRAG = 4;
/** Entry: horizontal and vertical speed at launch, px/s. */
const ENTRY_VX = 420;
const ENTRY_VY = 260;
/** Each crystal starts this much higher than the one before, so they arrive in turn. */
const ENTRY_GAP = 90;
/** Share of the width, from its own side, a crystal may enter over. */
const ENTRY_BAND = 0.45;
/** Bounce between two crystals. */
const BODY_BOUNCE = 0.3;
const BODY_FRICTION = 0.7;
/** Slower contacts than this (px/s) do not bounce: a resting crystal stays put. */
const BOUNCE_MIN_SPEED = 60;
/** Collision passes per step, so a pile settles instead of sinking. */
const SOLVER_PASSES = 3;
/**
 * A held crystal hangs from the pointer by a damped spring at the point where it was
 * grabbed (1/s² and 1/s): off-centre, the pull turns it. Gravity still acts, so it sags
 * a few px. Released, it keeps the speed and spin the spring gave it, up to `MAX_SPEED`.
 */
const HOLD_STIFFNESS = 600;
const HOLD_DAMPING = 45;
const HOLD_SPIN_DRAG = 3;
const MAX_SPEED = 3000;
/** Longest silent settling for a `settled` launch, s. */
const SETTLE_LIMIT = 20;
/** How many crystals fall in a break. */
const MIN_COUNT = 5;
const MAX_COUNT = 7;

/** 5 to 7 crystals per break (PD13). */
export function meteorCount(random: () => number): number {
  return MIN_COUNT + Math.floor(random() * (MAX_COUNT - MIN_COUNT + 1));
}

/** A crystal sprite to launch, at its displayed size. */
export interface MeteorSpec {
  sprite: number;
  width: number;
  height: number;
}

/** What the screen needs to draw a meteor. */
export interface MeteorState {
  id: number;
  sprite: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Rotation, radians, and its rate, rad/s. */
  angle: number;
  spin: number;
  /** Half its width and height on screen at the current angle — its reach to the edges. */
  extentX: number;
  extentY: number;
  /** Radius of the circle it collides with other crystals as. */
  radius: number;
}

interface Body {
  id: number;
  sprite: number;
  /** Semi-axes of the ellipse that stands in for the crystal. */
  a: number;
  b: number;
  /** Collision radius against other crystals. */
  r: number;
  mass: number;
  inertia: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  stillFor: number;
  /** Where it was when it last started keeping still. */
  restX: number;
  restY: number;
  restAngle: number;
  asleep: boolean;
  /** It has been wholly below the top edge: from then on that edge holds it. */
  entered: boolean;
}

export type MeteorCue = 'fall' | 'puff' | null;

/**
 * What a change of segment does to the meteors: a break after a Trabajo brings them, the
 * Trabajo after a break clears them. Compared update to update, so after a long jump only
 * the final segment counts; a pause or a reset keeps the segment, so it keeps them.
 */
export function meteorCue(previous: Segment | null, next: Segment): MeteorCue {
  if (previous === null || previous === next) return null;
  if (previous === 'work') return 'fall';
  return next === 'work' ? 'puff' : null;
}

export interface MeteorFieldOptions {
  now: () => number;
  random: () => number;
}

export class MeteorField {
  private bodies: Body[] = [];
  private width = 0;
  private height = 0;
  private last: number;
  private carry = 0;
  private nextId = 1;
  /** The crystal held by the pointer: the grab point in its own frame, and the pointer. */
  private held: { body: Body; ox: number; oy: number; px: number; py: number } | null = null;
  private readonly options: MeteorFieldOptions;

  constructor(options: MeteorFieldOptions) {
    this.options = options;
    this.last = options.now();
  }

  /** A new screen size wakes every crystal, so the ones at rest find the new floor and edges. */
  resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    for (const body of this.bodies) wake(body);
  }

  /**
   * Crystals enter from above the top edge, diagonally. `settled` (reduced motion): they
   * start spread over the floor instead, and are simulated out of sight until they rest,
   * so they appear already lying there.
   */
  launch(specs: MeteorSpec[], { settled = false }: { settled?: boolean } = {}): void {
    const first = this.bodies.length;
    const { random } = this.options;
    this.last = this.options.now();
    this.carry = 0;
    specs.forEach((spec, i) => {
      const a = spec.width / 2;
      const b = spec.height / 2;
      const mass = a * b;
      const fromLeft = i % 2 === 0;
      const reach = Math.max(a, b);
      const y = -reach - i * ENTRY_GAP;
      const x = fromLeft
        ? reach + random() * this.width * ENTRY_BAND
        : this.width - reach - random() * this.width * ENTRY_BAND;
      this.bodies.push({
        id: this.nextId++,
        sprite: spec.sprite,
        a,
        b,
        r: Math.sqrt(a * b),
        mass,
        inertia: (mass * (a * a + b * b)) / 4,
        x,
        y,
        vx: (fromLeft ? 1 : -1) * ENTRY_VX * (0.75 + random() * 0.5),
        vy: ENTRY_VY,
        angle: random() * Math.PI * 2,
        spin: (random() - 0.5) * 6,
        stillFor: 0,
        restX: x,
        restY: y,
        restAngle: 0,
        asleep: false,
        entered: false,
      });
    });
    if (settled) this.settleNow(this.bodies.slice(first), specs.length);
  }

  private settleNow(fresh: Body[], count: number): void {
    fresh.forEach((body, i) => {
      body.x = ((i + 0.5) / count) * this.width;
      body.y = this.height - Math.max(body.a, body.b);
      body.vx = 0;
      body.vy = 0;
      body.spin = 0;
    });
    for (let t = 0; t < SETTLE_LIMIT && !this.idle; t += STEP) this.step(STEP);
  }

  /** Catch the simulation up with `now()`, in fixed steps. */
  advance(): void {
    const now = this.options.now();
    this.carry += Math.min((now - this.last) / 1000, MAX_CATCH_UP);
    this.last = now;
    while (this.carry >= STEP) {
      this.step(STEP);
      this.carry -= STEP;
    }
  }

  get idle(): boolean {
    return this.held === null && this.bodies.every((b) => b.asleep);
  }

  /** The topmost crystal whose shape covers the point, if any. */
  hit(x: number, y: number): number | null {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i]!;
      const { lx, ly } = toLocal(b, x, y);
      if ((lx / b.a) ** 2 + (ly / b.b) ** 2 <= 1) return b.id;
    }
    return null;
  }

  /**
   * The pointer takes hold of a crystal at (x, y). One at a time: while one is held, a
   * second finger takes nothing (false), so it can neither steal nor drop the first's.
   */
  grab(id: number, x: number, y: number): boolean {
    if (this.held) return false;
    const body = this.bodies.find((b) => b.id === id);
    if (!body) return false;
    const { lx, ly } = toLocal(body, x, y);
    this.held = { body, ox: lx, oy: ly, px: x, py: y };
    wake(body);
    this.last = this.options.now();
    this.carry = 0;
    return true;
  }

  /** The pointer holding crystal `id` moved. */
  drag(id: number, x: number, y: number): void {
    if (this.held?.body.id !== id) return;
    this.held.px = x;
    this.held.py = y;
  }

  /** Remove every meteor at once; they are returned for the dust. */
  clear(): MeteorState[] {
    const gone = this.meteors();
    this.bodies = [];
    this.held = null;
    return gone;
  }

  /** Let go of crystal `id`: it flies on with the speed and spin it has. */
  release(id: number): void {
    if (this.held?.body.id === id) this.held = null;
  }

  meteors(): MeteorState[] {
    return this.bodies.map((b) => ({
      id: b.id,
      sprite: b.sprite,
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      angle: b.angle,
      spin: b.spin,
      extentX: support(b, 1, 0).extent,
      extentY: support(b, 0, 1).extent,
      radius: b.r,
    }));
  }

  private step(dt: number): void {
    if (this.held) this.pull(this.held, dt);
    for (const body of this.bodies) {
      if (body.asleep) continue;
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > MAX_SPEED) {
        body.vx *= MAX_SPEED / speed;
        body.vy *= MAX_SPEED / speed;
      }
      body.vy += GRAVITY * dt;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.angle += body.spin * dt;
    }
    const touching = new Set<Body>();
    for (let pass = 0; pass < SOLVER_PASSES; pass++) {
      this.collideBodies(touching);
      for (const body of this.bodies) {
        if (body.asleep) continue;
        if (this.collideWall(body, 0, 1, this.height)) touching.add(body);
        if (this.collideWall(body, -1, 0, 0)) touching.add(body);
        if (this.collideWall(body, 1, 0, this.width)) touching.add(body);
        // The top edge holds only once the crystal has come in from above it — and from
        // then on, even when a throw carries it across the edge within a single step.
        if (body.y - support(body, 0, -1).extent > 0) body.entered = true;
        if (body.entered) this.collideWall(body, 0, -1, 0);
      }
    }
    for (const body of this.bodies) {
      if (body.asleep) continue;
      if (touching.has(body)) {
        const keep = Math.exp(-ROLL_DRAG * dt);
        body.spin *= keep;
        body.vx *= keep;
      }
      this.settle(body, dt);
    }
  }

  /** The held crystal's grab point is pulled towards the pointer. */
  private pull(held: { body: Body; ox: number; oy: number; px: number; py: number }, dt: number): void {
    const { body } = held;
    const cos = Math.cos(body.angle);
    const sin = Math.sin(body.angle);
    const rx = held.ox * cos - held.oy * sin;
    const ry = held.ox * sin + held.oy * cos;
    // Velocity of the grab point: the centre's plus the turn's.
    const gvx = body.vx - body.spin * ry;
    const gvy = body.vy + body.spin * rx;
    const ax = HOLD_STIFFNESS * (held.px - (body.x + rx)) - HOLD_DAMPING * gvx;
    const ay = HOLD_STIFFNESS * (held.py - (body.y + ry)) - HOLD_DAMPING * gvy;
    applyImpulse(body, ax * body.mass * dt, ay * body.mass * dt, rx, ry);
    body.spin *= Math.exp(-HOLD_SPIN_DRAG * dt);
    body.stillFor = 0;
  }

  /** Crystals collide as circles: pushed apart, then bounced along the line between them. */
  private collideBodies(touching: Set<Body>): void {
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const p = list[i]!;
        const q = list[j]!;
        if (p.asleep && q.asleep) continue;
        let dx = q.x - p.x;
        let dy = q.y - p.y;
        const dist = Math.hypot(dx, dy);
        const reach = p.r + q.r;
        // A moving crystal wakes one it touches, or one resting on it that it leaves.
        if (dist < reach + 2) {
          if (moving(p)) wake(q);
          if (moving(q)) wake(p);
        }
        if (dist >= reach || (p.asleep && q.asleep)) continue;
        touching.add(p);
        touching.add(q);
        // A sleeping crystal holds still: a resting pile supports what lands on it.
        const ip = p.asleep ? 0 : 1 / p.mass;
        const iq = q.asleep ? 0 : 1 / q.mass;
        if (dist === 0) {
          dx = 1;
          dy = 0;
        } else {
          dx /= dist;
          dy /= dist;
        }
        const depth = reach - dist;
        p.x -= (dx * depth * ip) / (ip + iq);
        p.y -= (dy * depth * ip) / (ip + iq);
        q.x += (dx * depth * iq) / (ip + iq);
        q.y += (dy * depth * iq) / (ip + iq);
        const vn = (q.vx - p.vx) * dx + (q.vy - p.vy) * dy;
        if (vn >= 0 || ip + iq === 0) continue;
        const bounce = -vn > BOUNCE_MIN_SPEED ? BODY_BOUNCE : 0;
        const impulse = (-(1 + bounce) * vn) / (ip + iq);
        // Friction along the contact, so a crystal can rest on another's side.
        const vt = -(q.vx - p.vx) * dy + (q.vy - p.vy) * dx;
        const rub = clamp(-vt / (ip + iq), -BODY_FRICTION * impulse, BODY_FRICTION * impulse);
        const jx = impulse * dx - rub * dy;
        const jy = impulse * dy + rub * dx;
        p.vx -= jx * ip;
        p.vy -= jy * ip;
        q.vx += jx * iq;
        q.vy += jy * iq;
      }
    }
  }

  /**
   * Contact with a straight edge whose outward normal is (nx, ny), at `limit` along it:
   * push the body back inside, then bounce and rub at the contact point, which also
   * turns the crystal (an off-centre contact tips it over).
   */
  private collideWall(body: Body, nx: number, ny: number, limit: number): boolean {
    const s = support(body, nx, ny);
    const depth = body.x * nx + body.y * ny + s.extent - limit;
    if (depth <= 0) return false;
    body.x -= nx * depth;
    body.y -= ny * depth;

    const rx = s.px;
    const ry = s.py;
    const vcx = body.vx - body.spin * ry;
    const vcy = body.vy + body.spin * rx;
    const vn = vcx * nx + vcy * ny;
    if (vn <= 0) return true;
    const rn = rx * ny - ry * nx;
    const bounce = vn > BOUNCE_MIN_SPEED ? WALL_BOUNCE : 0;
    const jn = ((1 + bounce) * vn) / (1 / body.mass + (rn * rn) / body.inertia);
    applyImpulse(body, -jn * nx, -jn * ny, rx, ry);

    // Friction along the edge, at most `WALL_FRICTION` of the bounce.
    const tx = -ny;
    const ty = nx;
    const vt = (body.vx - body.spin * ry) * tx + (body.vy + body.spin * rx) * ty;
    const rt = rx * ty - ry * tx;
    const jt = clamp(vt / (1 / body.mass + (rt * rt) / body.inertia), -WALL_FRICTION * jn, WALL_FRICTION * jn);
    applyImpulse(body, -jt * tx, -jt * ty, rx, ry);
    return true;
  }

  private settle(body: Body, dt: number): void {
    const drift = Math.hypot(body.x - body.restX, body.y - body.restY);
    if (drift < SLEEP_DRIFT && Math.abs(body.angle - body.restAngle) < SLEEP_TURN) {
      body.stillFor += dt;
    } else {
      body.stillFor = 0;
      body.restX = body.x;
      body.restY = body.y;
      body.restAngle = body.angle;
    }
    if (body.stillFor >= SLEEP_AFTER) {
      body.asleep = true;
      body.vx = 0;
      body.vy = 0;
      body.spin = 0;
    }
  }
}

/**
 * The crystal's farthest point in direction (dx, dy): its ellipse's support point,
 * relative to the centre, and how far along the direction it reaches.
 */
function support(body: Body, dx: number, dy: number) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  // The direction in the crystal's own frame.
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  const extent = Math.hypot(body.a * lx, body.b * ly);
  const sx = (body.a * body.a * lx) / extent;
  const sy = (body.b * body.b * ly) / extent;
  return { px: sx * cos - sy * sin, py: sx * sin + sy * cos, extent };
}

/** A point in the crystal's own frame (centre at the origin, unturned). */
function toLocal(body: Body, x: number, y: number) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const dx = x - body.x;
  const dy = y - body.y;
  return { lx: dx * cos + dy * sin, ly: -dx * sin + dy * cos };
}

function moving(body: Body): boolean {
  return !body.asleep && Math.hypot(body.vx, body.vy) >= WAKE_SPEED;
}

function wake(body: Body): void {
  if (!body.asleep) return;
  body.asleep = false;
  body.stillFor = 0;
}

function applyImpulse(body: Body, jx: number, jy: number, rx: number, ry: number): void {
  body.vx += jx / body.mass;
  body.vy += jy / body.mass;
  body.spin += (rx * jy - ry * jx) / body.inertia;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
