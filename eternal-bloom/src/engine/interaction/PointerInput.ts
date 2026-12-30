import { Vector2 } from 'three';

export interface PointerHandlers {
  onTap: () => void;
  onHold: () => void;
}

const HOLD_MS = 620;
const TAP_SLOP = 9;

/**
 * One gesture vocabulary for mouse, pen and touch: move, drag, pinch or wheel, tap, press and hold.
 * Only collects intent. What it means is decided by the engine.
 */
export class PointerInput {
  /** Normalised device coordinates. */
  readonly ndc = new Vector2(0, 0);
  /** Something is over the picture. For touch this is only true while a finger is down. */
  present = false;
  /** Pixels per second, smoothed. */
  speed = 0;
  /** 0 to 1 while a press is becoming a hold. */
  holding = 0;
  lastActive = 0;

  private readonly drag = new Vector2();
  private zoomDelta = 0;
  private readonly down = new Map<number, Vector2>();
  private travelled = 0;
  private pressedAt = 0;
  private pinch = 0;
  private heldThisPress = false;
  private readonly abort = new AbortController();

  constructor(private readonly element: HTMLElement, private readonly handlers: PointerHandlers) {
    const options = { signal: this.abort.signal };
    element.addEventListener('pointermove', this.move, options);
    element.addEventListener('pointerdown', this.press, options);
    window.addEventListener('pointerup', this.release, options);
    window.addEventListener('pointercancel', this.cancel, options);
    element.addEventListener('pointerleave', this.leave, options);
    element.addEventListener('wheel', this.wheel, { ...options, passive: false });
    element.addEventListener('contextmenu', this.menu, options);
  }

  /** Reads and clears what was dragged since the last frame, in pixels. */
  takeDrag(out: Vector2): Vector2 {
    out.copy(this.drag);
    this.drag.set(0, 0);
    return out;
  }

  takeZoom(): number {
    const zoom = this.zoomDelta;
    this.zoomDelta = 0;
    return zoom;
  }

  update(delta: number, now: number): void {
    this.speed *= Math.exp(-delta * 6);
    const pressing = this.down.size === 1 && this.travelled < TAP_SLOP && !this.heldThisPress;
    this.holding = pressing ? Math.min(1, (now - this.pressedAt) / HOLD_MS) : 0;
    if (this.holding >= 1) {
      this.heldThisPress = true;
      this.handlers.onHold();
    }
  }

  dispose(): void {
    this.abort.abort();
  }

  private locate(event: PointerEvent): void {
    const box = this.element.getBoundingClientRect();
    this.ndc.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    this.present = true;
    this.lastActive = performance.now();
  }

  private readonly move = (event: PointerEvent): void => {
    this.speed = Math.min(2400, this.speed * 0.8 + Math.hypot(event.movementX, event.movementY) * 12);
    this.locate(event);
    const previous = this.down.get(event.pointerId);
    if (!previous) return;
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous.set(event.clientX, event.clientY);
    this.travelled += Math.hypot(dx, dy);
    if (this.down.size === 1) {
      if (this.travelled >= TAP_SLOP) this.drag.add(new Vector2(dx, dy));
    } else {
      const [a, b] = [...this.down.values()] as [Vector2, Vector2];
      const distance = a.distanceTo(b);
      if (this.pinch > 0) this.zoomDelta += (this.pinch - distance) / 320;
      this.pinch = distance;
    }
  };

  private readonly press = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    this.element.setPointerCapture(event.pointerId);
    this.down.set(event.pointerId, new Vector2(event.clientX, event.clientY));
    this.locate(event);
    this.pinch = 0;
    if (this.down.size === 1) {
      this.travelled = 0;
      this.pressedAt = performance.now();
      this.heldThisPress = false;
    } else this.travelled = Infinity;
  };

  private readonly release = (event: PointerEvent): void => {
    if (!this.down.delete(event.pointerId)) return;
    this.pinch = 0;
    if (this.down.size === 0) {
      if (this.travelled < TAP_SLOP && !this.heldThisPress) this.handlers.onTap();
      if (event.pointerType !== 'mouse') this.present = false;
    }
  };

  private readonly cancel = (event: PointerEvent): void => {
    this.down.delete(event.pointerId);
    this.present = false;
  };

  private readonly leave = (): void => {
    if (this.down.size === 0) this.present = false;
  };

  private readonly wheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.zoomDelta += event.deltaY * (event.ctrlKey ? 0.006 : 0.0009);
    this.lastActive = performance.now();
  };

  private readonly menu = (event: Event): void => event.preventDefault();
}
