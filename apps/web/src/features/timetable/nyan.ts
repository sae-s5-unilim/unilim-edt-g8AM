/**
 * Blague : pendant une génération d'EDT, un chat arc-en-ciel traverse l'écran en musique.
 *
 * Blague TEMPORAIRE, voulue par le responsable du groupe : éteinte par défaut, elle ne s'active
 * que si `VITE_BLAGUE_NYAN=1` est posée au lancement ou à la construction du front. Avec
 * `VITE_BLAGUE_NYAN_LOCAL=1`, elle joue les fichiers `public/blague-locale/nyan.gif` et `nyan.mp3`
 * (protégés par le droit d'auteur, versionnés). À RETIRER avant tout déploiement du pivot et avant
 * le rendu final. Le chat de repli est dessiné dans `NyanOverlay.vue` et l'air de repli est composé
 * ici avec WebAudio.
 * Pour retirer la blague : supprimer ce fichier, `NyanOverlay.vue`, `public/blague-locale/` et
 * leurs deux lignes dans `TimetablePage.vue`.
 */

export const IMAGE_LOCALE = '/blague-locale/nyan.gif';
export const MUSIQUE_LOCALE = '/blague-locale/nyan.mp3';

export interface ReglageNyan {
  actif: boolean;
  /** Volume maître de la page, entre 0 et 1 (le volume du système reste celui de l'utilisateur). */
  volume: number;
  /** Utiliser les fichiers déposés dans `public/blague-locale/` quand ils existent. */
  local: boolean;
}

export const VOLUME_PAR_DEFAUT = 0.3;

interface EnvNyan {
  VITE_BLAGUE_NYAN?: string;
  VITE_BLAGUE_NYAN_VOLUME?: string;
  VITE_BLAGUE_NYAN_LOCAL?: string;
}

/** Lit le réglage depuis l'environnement Vite ; tout ce qui n'est pas « 1 » laisse la blague éteinte. */
export function lireReglage(env: EnvNyan): ReglageNyan {
  const demande = Number(env.VITE_BLAGUE_NYAN_VOLUME);
  const volume =
    env.VITE_BLAGUE_NYAN_VOLUME === undefined || env.VITE_BLAGUE_NYAN_VOLUME.trim() === ''
      ? VOLUME_PAR_DEFAUT
      : Number.isFinite(demande)
        ? Math.min(1, Math.max(0, demande))
        : VOLUME_PAR_DEFAUT;
  return {
    actif: env.VITE_BLAGUE_NYAN === '1',
    volume,
    local: env.VITE_BLAGUE_NYAN_LOCAL === '1',
  };
}

/** Fréquence en hertz d'une note MIDI (69 = la 440 Hz). */
export function frequence(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export interface Note {
  midi: number;
  /** Début et durée en temps (une noire = 1). */
  debut: number;
  duree: number;
  voix: 'melodie' | 'basse';
}

export const TEMPO = 150;
/** Longueur de la boucle, en temps. */
export const LONGUEUR_BOUCLE = 8;

// Gamme pentatonique de do : des croches pour la mélodie, des noires pour la basse.
const MELODIE_CROCHES = [76, 79, 81, 79, 76, 74, 72, 74, 76, 79, 84, 81, 79, 76, 74, 72];
const BASSE_NOIRES = [48, 48, 43, 43, 45, 45, 41, 43];

export const NOTES: Note[] = [
  ...MELODIE_CROCHES.map((midi, i) => ({
    midi,
    debut: i * 0.5,
    duree: 0.4,
    voix: 'melodie' as const,
  })),
  ...BASSE_NOIRES.map((midi, i) => ({ midi, debut: i, duree: 0.8, voix: 'basse' as const })),
];

/** Joue la boucle jusqu'à l'appel de la fonction renvoyée. Sans effet si WebAudio est bloqué. */
export function demarrerMusique(volume: number): () => void {
  const Contexte =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Contexte) return () => {};

  let contexte: AudioContext;
  try {
    contexte = new Contexte();
  } catch {
    return () => {};
  }
  contexte.resume().catch(() => {});

  const maitre = contexte.createGain();
  maitre.gain.value = volume;
  maitre.connect(contexte.destination);

  const dureeTemps = 60 / TEMPO;
  let prochaineBoucle = contexte.currentTime + 0.05;

  const jouer = (note: Note, origine: number) => {
    const oscillateur = contexte.createOscillator();
    const enveloppe = contexte.createGain();
    const debut = origine + note.debut * dureeTemps;
    const fin = debut + note.duree * dureeTemps;
    oscillateur.type = note.voix === 'melodie' ? 'square' : 'triangle';
    oscillateur.frequency.value = frequence(note.midi);
    enveloppe.gain.setValueAtTime(0, debut);
    enveloppe.gain.linearRampToValueAtTime(note.voix === 'melodie' ? 0.25 : 0.4, debut + 0.01);
    enveloppe.gain.linearRampToValueAtTime(0, fin);
    oscillateur.connect(enveloppe).connect(maitre);
    oscillateur.start(debut);
    oscillateur.stop(fin + 0.02);
  };

  // On planifie une boucle d'avance, au fur et à mesure que l'horloge audio avance.
  const planifier = () => {
    while (prochaineBoucle < contexte.currentTime + 1) {
      for (const note of NOTES) jouer(note, prochaineBoucle);
      prochaineBoucle += LONGUEUR_BOUCLE * dureeTemps;
    }
  };
  planifier();
  const minuteur = setInterval(planifier, 250);

  return () => {
    clearInterval(minuteur);
    maitre.gain.setTargetAtTime(0, contexte.currentTime, 0.05);
    setTimeout(() => {
      contexte.close().catch(() => {});
    }, 400);
  };
}

/**
 * Joue le fichier local en boucle ; s'il est absent ou refusé par le navigateur, joue l'air
 * d'origine à la place. Renvoie la fonction qui arrête ce qui joue.
 */
export function demarrerMusiqueLocale(volume: number): () => void {
  const audio = new Audio(MUSIQUE_LOCALE);
  audio.loop = true;
  audio.volume = volume;
  let arreterRepli: (() => void) | null = null;
  let arrete = false;

  const replier = () => {
    if (!arrete && !arreterRepli) arreterRepli = demarrerMusique(volume);
  };
  audio.addEventListener('error', replier);
  audio.play().catch(replier);

  return () => {
    arrete = true;
    audio.pause();
    audio.removeAttribute('src');
    arreterRepli?.();
  };
}

export interface Chat {
  /** Départ et arrivée, en vmax, comptés depuis le centre de l'écran. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Cap en degrés (0 = vers la droite, négatif = vers le haut) ; le chat y est tourné. */
  angle: number;
  /** -1 quand le chat irait à l'envers : on le retourne pour qu'il garde les pattes en bas. */
  miroir: 1 | -1;
  /** Durée de traversée en secondes, départ décalé (négatif : déjà en route) et échelle. */
  duree: number;
  delai: number;
  taille: number;
}

export const NOMBRE_CHATS = 30;

// Demi-longueur de la traversée : assez pour sortir de l'écran, sillage compris.
const DEMI_TRAJET = 120;

/**
 * Chats dans tous les sens : à droite, à gauche, vers le haut, vers le bas et en diagonale.
 * Rien n'est tiré au hasard : la même suite à chaque génération, donc testable.
 */
export function construireChats(nombre: number = NOMBRE_CHATS): Chat[] {
  const caps = [0, 180, -30, 150, 30, -150, -60, 120, 60, -120, -90, 90, -15, 165, 15, -165];
  return Array.from({ length: nombre }, (_, i) => {
    const angle = caps[i % caps.length];
    const radians = (angle * Math.PI) / 180;
    const dx = Math.cos(radians);
    const dy = Math.sin(radians);
    // Chaque trajet passe par un point différent, réparti autour du centre (vmin ≈ vmax/1,5).
    const ox = ((i * 37) % 80) - 40;
    const oy = ((i * 53) % 60) - 30;
    return {
      x0: ox - dx * DEMI_TRAJET,
      y0: oy - dy * DEMI_TRAJET,
      x1: ox + dx * DEMI_TRAJET,
      y1: oy + dy * DEMI_TRAJET,
      angle,
      miroir: Math.abs(angle) > 90 ? -1 : 1,
      duree: 5 + ((i * 7) % 5),
      delai: -((i * 3) % 7),
      taille: 0.6 + ((i * 11) % 8) * 0.1,
    };
  });
}
