import { Period } from '@/types/models/periods';
import * as icons from 'lucide-vue-next';

/**
 * @interface MenuItem
 *
 * Représente un élément du menu.
 */
export interface MenuItem {
  /**
   * Le nom de la classe de l'icône.
   */
  iconClass: keyof typeof icons;
  /**
   * Le label de l'élément du menu.
   */
  label: string;
  /**
   * La route de l'élément du menu.
   */
  route: string;
  /**
   * Le sous-menu de l'élément du menu.
   */
  submenu?: MenuItem[];
  /**
   * Indique si l'élément du menu est désactivé.
   */
  disable?: boolean;
}

/**
 * @interface Item
 *
 * Représente un élément.
 */
export type Item = {
  /**
   * L'ID de l'élément.
   */
  id: number;
  /**
   * Le nom de l'élément.
   */
  name: string;
  /**
   * Ligne d'information sous le nom dans les listes (acronyme et statut, capacités, volumes…).
   */
  detail?: string;
  /**
   * Courte mention à côté du nom dans les listes (« Toute l'année »).
   */
  badge?: string;
  /**
   * La période de l'élément.
   */
  period?: Period;
  /**
   * Périodes où l'élément apparaît quand il en a plusieurs ; sinon, celle de `period`.
   */
  periodIds?: number[];
};

export enum EditedItemStatus {
  ADDED,
  DELETED,
  MODIFIED,
}

export type EditedItem = Item & {
  /**
   * Indique si l'élément a été modifié.
   */
  editStatus: EditedItemStatus;
};

export enum FormInputType {
  TEXT = 'text',
  NUMBER = 'number',
  SELECT = 'select',
  CHECKBOX = 'checkbox',
  PASSWORD = 'password',
  EMAIL = 'email',
  TEXTAREA = 'textarea',
  TIME = 'time',
}

export interface SelectOption {
  value?: string | number | null;
  label: string;
  /** Titre du groupe d'options (`<optgroup>`) ; les options sans groupe viennent en premier. */
  group?: string;
}

export type FormFieldValue = string | number | boolean | Array<string | number> | null;
