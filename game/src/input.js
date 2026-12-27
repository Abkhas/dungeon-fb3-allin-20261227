// Keyboard and mouse, in logical view coordinates: held keys, this-frame presses, the pointer's
// aim and the click that swings the hand bell. Every listener feeds a plain object; the game
// reads it and nothing else touches the DOM.

import { VIEW } from './config.js';

const HELD = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    keys,
    pressed,
    pointer: { x: VIEW.width / 2, y: VIEW.height / 2, active: false, down: false },
    clicks: [],
    canvas,
    detach: null,
  };

  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * VIEW.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * VIEW.height,
    };
  };

  const onKeyDown = (event) => {
    if (event.repeat) return;
    if (HELD.includes(event.code) || event.code === 'Tab' || event.code === 'Space') event.preventDefault();
    keys.add(event.code);
    pressed.add(event.code);
  };
  const onKeyUp = (event) => {
    keys.delete(event.code);
  };
  const onMouseMove = (event) => {
    const p = toLogical(event);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.active = true;
  };
  const onMouseDown = (event) => {
    if (event.button !== 0) return;
    const p = toLogical(event);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.down = true;
    input.pointer.active = true;
    input.clicks.push(p);
  };
  const onMouseUp = (event) => {
    if (event.button !== 0) return;
    input.pointer.down = false;
  };
  const onBlur = () => {
    keys.clear();
    input.pointer.down = false;
  };
  const onContext = (event) => event.preventDefault();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('contextmenu', onContext);

  input.detach = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('contextmenu', onContext);
  };

  /** Movement and attack for one game step. */
  input.move = () => {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    return { x, y };
  };

  /** Clear the one-frame sets; call at the end of a frame. */
  input.endFrame = () => {
    pressed.clear();
    input.clicks.length = 0;
  };

  return input;
}
