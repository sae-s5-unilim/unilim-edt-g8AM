/** Largeur d'une page A4 paysage, en millimètres. */
const A4_LONG_SIDE = 297;
const A4_SHORT_SIDE = 210;
const MARGIN = 5;

/**
 * Rapport largeur / hauteur que l'on accepte encore d'imprimer sur une page A4 paysage (1,41) : au
 * delà, l'image laisserait de grandes bandes vides et semblerait « compressée au centre » (#331).
 */
const A4_MIN_RATIO = 1.3;
const A4_MAX_RATIO = 1.5;

export interface PdfLayout {
  /** Dimensions de la page : largeur, hauteur, en millimètres. */
  page: [number, number];
  orientation: 'landscape' | 'portrait';
  /** Position et taille de l'image sur la page, en millimètres. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Mise en page du PDF d'un emploi du temps : l'image garde son rapport largeur / hauteur.
 *
 * Une image proche du rapport d'une page A4 paysage reste sur une page A4. Sinon (une promotion
 * à peu de groupes donne une bande large et basse, un groupe en vue verticale une image presque
 * carrée), la page prend le rapport de l'image, avec le grand côté de l'A4 : l'image la remplit au
 * lieu de flotter au milieu d'une page vide.
 *
 * @param canvasWidth largeur de l'image, en pixels
 * @param canvasHeight hauteur de l'image, en pixels
 */
export function pdfLayout(canvasWidth: number, canvasHeight: number): PdfLayout {
  const ratio = canvasWidth / canvasHeight;

  if (ratio >= A4_MIN_RATIO && ratio <= A4_MAX_RATIO) {
    return centered([A4_LONG_SIDE, A4_SHORT_SIDE], 'landscape', ratio);
  }

  const longSide = A4_LONG_SIDE;
  const imageLong = longSide - 2 * MARGIN;
  const imageShort = imageLong / Math.max(ratio, 1 / ratio);
  const shortSide = Math.round(imageShort + 2 * MARGIN);
  return ratio >= 1
    ? centered([longSide, shortSide], 'landscape', ratio)
    : centered([shortSide, longSide], 'portrait', ratio);
}

/** Image la plus grande possible dans la page, à `MARGIN` du bord, centrée. */
function centered(
  page: [number, number],
  orientation: PdfLayout['orientation'],
  ratio: number,
): PdfLayout {
  const availableWidth = page[0] - 2 * MARGIN;
  const availableHeight = page[1] - 2 * MARGIN;
  const width = Math.min(availableWidth, availableHeight * ratio);
  const height = width / ratio;
  return {
    page,
    orientation,
    x: (page[0] - width) / 2,
    y: (page[1] - height) / 2,
    width,
    height,
  };
}
