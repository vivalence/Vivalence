export const LONG = 500;

export const SLOP = 8;

export const drag = (node, handlers) => {
  let current = handlers;
  let held = null;
  node.style.touchAction = "none";

  const report = (event) => {
    const box = node.getBoundingClientRect();
    return {
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      dx: event.clientX - held.x,
      dy: event.clientY - held.y,
      cancelled: event.type === "pointercancel",
      event,
    };
  };

  const down = (event) => {
    if (held !== null || !event.isPrimary || event.button !== 0) return;
    node.setPointerCapture(event.pointerId);
    held = { id: event.pointerId, x: event.clientX, y: event.clientY };
    current.start(report(event));
  };

  const move = (event) => {
    if (held === null || event.pointerId !== held.id) return;
    current.move(report(event));
  };

  const up = (event) => {
    if (held === null || event.pointerId !== held.id) return;
    const last = report(event);
    held = null;
    current.end(last);
  };

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", up);

  return {
    update: (next) => {
      current = next;
    },
    destroy: () => {
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", up);
    },
  };
};

export const pinch = (node, handlers) => {
  let current = handlers;
  const pointers = new Map();
  let first = null;
  let scale = 1;
  node.style.touchAction = "none";

  const measure = () => {
    const box = node.getBoundingClientRect();
    const [one, two] = [...pointers.values()];
    return {
      distance: Math.hypot(two.x - one.x, two.y - one.y),
      x: (one.x + two.x) / 2 - box.left,
      y: (one.y + two.y) / 2 - box.top,
    };
  };

  const down = (event) => {
    if (pointers.size === 2) return;
    node.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size < 2) return;
    first = measure();
    scale = 1;
    current.start({ scale, x: first.x, y: first.y });
  };

  const move = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (first === null) return;
    const now = measure();
    scale = now.distance / Math.max(first.distance, 1);
    current.change({ scale, x: now.x, y: now.y });
  };

  const up = (event) => {
    if (!pointers.delete(event.pointerId) || first === null) return;
    first = null;
    current.end({ scale });
  };

  const wheel = (event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    const box = node.getBoundingClientRect();
    const at = { x: event.clientX - box.left, y: event.clientY - box.top };
    scale = Math.exp(-event.deltaY / 100);
    current.start({ scale: 1, ...at });
    current.change({ scale, ...at });
    current.end({ scale });
  };

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", up);
  node.addEventListener("wheel", wheel, { passive: false });

  return {
    update: (next) => {
      current = next;
    },
    destroy: () => {
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", up);
      node.removeEventListener("wheel", wheel);
    },
  };
};

export const press = (node, handlers) => {
  let current = handlers;
  let held = null;
  let fired = false;
  node.style.touchAction = "none";
  node.style.webkitTouchCallout = "none";
  node.style.userSelect = "none";

  const clear = () => {
    if (held !== null) clearTimeout(held.timer);
    held = null;
  };

  const down = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    clear();
    fired = false;
    node.setPointerCapture(event.pointerId);
    const box = node.getBoundingClientRect();
    const at = { x: event.clientX - box.left, y: event.clientY - box.top };
    held = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      timer: setTimeout(() => {
        held = null;
        fired = true;
        current.long(at);
      }, LONG),
    };
  };

  const move = (event) => {
    if (held === null || event.pointerId !== held.id) return;
    if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > SLOP) clear();
  };

  const swallow = (event) => {
    if (!fired) return;
    fired = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const menu = (event) => event.preventDefault();

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", clear);
  node.addEventListener("pointercancel", clear);
  node.addEventListener("click", swallow, { capture: true });
  node.addEventListener("contextmenu", menu);

  return {
    update: (next) => {
      current = next;
    },
    destroy: () => {
      clear();
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", clear);
      node.removeEventListener("pointercancel", clear);
      node.removeEventListener("click", swallow, { capture: true });
      node.removeEventListener("contextmenu", menu);
    },
  };
};
