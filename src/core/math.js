// Small numeric helpers.

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep01(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

// Math.exp may differ in the last bit between engines, and lockstep needs one value on both.
export function decay(rate, dt) {
  return Math.round(Math.exp(-rate * dt) * 1e12) / 1e12;
}
