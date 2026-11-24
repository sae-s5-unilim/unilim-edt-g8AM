/**
 * Position d'une bulle ou d'un menu ouvert à l'endroit d'un clic : au point cliqué, ramenée dans la
 * fenêtre quand elle en sortirait (bord droit ou bas), avec une marge.
 */
export function clampToViewport(
  point: { x: number; y: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 8,
): { left: number; top: number } {
  const maxLeft = viewport.width - size.width - margin;
  const maxTop = viewport.height - size.height - margin;
  return {
    left: Math.max(margin, Math.min(point.x, maxLeft)),
    top: Math.max(margin, Math.min(point.y, maxTop)),
  };
}
