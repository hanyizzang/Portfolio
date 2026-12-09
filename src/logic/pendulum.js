const G = 9.81;
const MAX_DT = 1 / 30;
const SUBSTEP = 1 / 240;

export function createPendulum({ theta0 = 0.45, length = 1.2, damping = 0.35, floor = 0.03 } = {}) {
  return { theta: theta0, omega: 0, params: { length, damping, floor } };
}

// θ'' = −(g/L)·sinθ − c·θ' (semi-implicit Euler). 0 통과 시 에너지가 floor 진폭 미만이면 omega 보정.
export function stepPendulum(p, dt) {
  const { length, damping, floor } = p.params;
  const k = G / length;
  const total = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), MAX_DT) : 0;
  const n = Math.max(1, Math.ceil(total / SUBSTEP));
  const h = total / n;
  const minOmega = Math.sqrt(2 * k * (1 - Math.cos(floor)));
  for (let i = 0; i < n; i++) {
    const prev = p.theta;
    p.omega += (-k * Math.sin(p.theta) - damping * p.omega) * h;
    p.theta += p.omega * h;
    if (prev * p.theta <= 0 && Math.abs(p.omega) < minOmega) {
      p.omega = (p.omega < 0 ? -1 : 1) * minOmega;
    }
  }
  return p;
}

export function nudge(p, impulse) {
  p.omega += impulse;
  return p;
}
