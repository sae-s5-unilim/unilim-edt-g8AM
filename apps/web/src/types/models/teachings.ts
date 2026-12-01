import { Item } from '@/types/models/utils';
import { Period } from '@/types/models/periods';
import { Teacher } from '@/types/models/teachers';

/**
 * @interface Teaching
 *
 * Représente un enseignement.
 */
export type Teaching = Item &
  MCCCFormInput & {
    /**
     * Le code apogee de l'enseignement.
     */
    apogee_code: string;
    /**
     * Les enseignants de l'enseignement.
     */
    period?: Period;
    teachers?: Teacher[];

    title: string;
    year_id?: number;
    year?: {
      id: number;
      name?: string;
    };

    /**
     * Promotion d'un enseignement sur toute l'année (EE1A pour BUT1) : il n'a alors pas de période.
     */
    promotion_id?: number | null;

    // TODO: Change
    semester: number | null;
    trimester: number | null;
    cm_requires_computers?: boolean;
    td_requires_computers?: boolean;
    tp_requires_computers?: boolean;
    cmRequiresComputers?: boolean;
    tdRequiresComputers?: boolean;
    tpRequiresComputers?: boolean;
    /** Un cours peut avoir lieu sans enseignant (SAÉ, Portfolio). */
    allowsAutonomy?: boolean;
  };

export interface MCCCFormInput {
  /**
   * Le nombre initial de CM de l'enseignement.
   */
  initial_cm?: number;
  /**
   * Le nombre initial de TD de l'enseignement.
   */
  initial_td?: number;
  /**
   * Le nombre initial de TP de l'enseignement.
   */
  initial_tp?: number;
  /**
   * Le nombre continu de CM de l'enseignement.
   */
  continuing_cm?: number;
  /**
   * Le nombre continu de TD de l'enseignement.
   */
  continuing_td?: number;
  /**
   * Le nombre continu de TP de l'enseignement.
   */
  continuing_tp?: number;
}
