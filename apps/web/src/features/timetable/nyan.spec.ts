import { describe, expect, it } from 'vitest';
import {
  LONGUEUR_BOUCLE,
  NOMBRE_CHATS,
  NOTES,
  VOLUME_PAR_DEFAUT,
  construireChats,
  frequence,
  lireReglage,
} from './nyan';

describe('lireReglage', () => {
  it('reste éteinte sans variable', () => {
    expect(lireReglage({})).toEqual({ actif: false, volume: VOLUME_PAR_DEFAUT, local: false });
  });

  it("ne s'active que pour la valeur « 1 »", () => {
    expect(lireReglage({ VITE_BLAGUE_NYAN: '1' }).actif).toBe(true);
    expect(lireReglage({ VITE_BLAGUE_NYAN: 'true' }).actif).toBe(false);
    expect(lireReglage({ VITE_BLAGUE_NYAN: '0' }).actif).toBe(false);
    expect(lireReglage({ VITE_BLAGUE_NYAN: '' }).actif).toBe(false);
  });

  it('lit le volume et le borne entre 0 et 1', () => {
    expect(lireReglage({ VITE_BLAGUE_NYAN_VOLUME: '0.5' }).volume).toBe(0.5);
    expect(lireReglage({ VITE_BLAGUE_NYAN_VOLUME: '1' }).volume).toBe(1);
    expect(lireReglage({ VITE_BLAGUE_NYAN_VOLUME: '7' }).volume).toBe(1);
    expect(lireReglage({ VITE_BLAGUE_NYAN_VOLUME: '-2' }).volume).toBe(0);
  });

  it('retombe sur le volume par défaut si la valeur est absente ou illisible', () => {
    expect(lireReglage({ VITE_BLAGUE_NYAN_VOLUME: '' }).volume).toBe(VOLUME_PAR_DEFAUT);
    expect(lireReglage({ VITE_BLAGUE_NYAN_VOLUME: 'fort' }).volume).toBe(VOLUME_PAR_DEFAUT);
  });
});

describe('lireReglage, fichiers locaux', () => {
  it("n'utilise les fichiers locaux que pour VITE_BLAGUE_NYAN_LOCAL=1", () => {
    expect(lireReglage({ VITE_BLAGUE_NYAN_LOCAL: '1' }).local).toBe(true);
    expect(lireReglage({ VITE_BLAGUE_NYAN_LOCAL: 'oui' }).local).toBe(false);
    expect(lireReglage({}).local).toBe(false);
  });
});

describe('frequence', () => {
  it('donne 440 Hz pour le la 69 et double à l’octave', () => {
    expect(frequence(69)).toBeCloseTo(440);
    expect(frequence(81)).toBeCloseTo(880);
  });
});

describe('NOTES', () => {
  it('tient dans la boucle', () => {
    for (const note of NOTES) {
      expect(note.debut).toBeGreaterThanOrEqual(0);
      expect(note.debut + note.duree).toBeLessThanOrEqual(LONGUEUR_BOUCLE);
    }
  });
});

describe('construireChats', () => {
  const chats = construireChats();

  it('produit le nombre demandé, toujours les mêmes', () => {
    expect(chats).toHaveLength(NOMBRE_CHATS);
    expect(construireChats()).toEqual(chats);
    expect(construireChats(3)).toHaveLength(3);
  });

  it('part dans tous les sens', () => {
    const versLaDroite = chats.some((c) => c.x1 > c.x0 && c.y1 === c.y0);
    const versLaGauche = chats.some((c) => c.x1 < c.x0);
    const versLeHaut = chats.some((c) => c.y1 < c.y0 - 50);
    const versLeBas = chats.some((c) => c.y1 > c.y0 + 50);
    const diagonale = chats.some((c) => Math.abs(c.x1 - c.x0) > 20 && Math.abs(c.y1 - c.y0) > 20);
    expect([versLaDroite, versLaGauche, versLeHaut, versLeBas, diagonale]).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  it('retourne les chats qui vont vers la gauche, pas les autres', () => {
    for (const chat of chats) {
      expect(chat.miroir).toBe(Math.abs(chat.angle) > 90 ? -1 : 1);
    }
  });

  it('garde des durées et des tailles raisonnables', () => {
    for (const chat of chats) {
      expect(chat.duree).toBeGreaterThanOrEqual(5);
      expect(chat.taille).toBeGreaterThan(0.5);
      expect(chat.taille).toBeLessThanOrEqual(1.4);
    }
  });
});
