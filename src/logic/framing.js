// Camera distance so a width × height box (world units) fits a perspective view.
export function fitDistance({ fovDeg, aspect, width, height, margin = 1.15 }) {
  const tanHalf = Math.tan((fovDeg * Math.PI) / 360);
  return (margin * Math.max(height, width / aspect)) / (2 * tanHalf);
}
