export function pickTier({ dpr, isTouch, avgFrameMs }) {
  const cap = Math.min(dpr, isTouch ? 1.5 : 2);
  if (avgFrameMs <= 20) return { name: 'high', pixelRatio: cap, envMapSize: 256 };
  if (avgFrameMs <= 30) return { name: 'medium', pixelRatio: Math.min(cap, 1.25), envMapSize: 128 };
  return { name: 'low', pixelRatio: 1, envMapSize: 64 };
}
