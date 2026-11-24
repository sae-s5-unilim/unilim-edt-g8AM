import { Item } from '@/types/models/utils';

export type SemesterSummary = {
  id: number;
  semester_number: number;
};

export type Subgroup = Item & {
  students_count?: number;
  archived?: boolean;
};

export type Group = Item & {
  archived?: boolean;
  subgroups?: Subgroup[];
  semesters?: SemesterSummary[];
};

export type Promotion = Item & {
  groups?: Group[];
  semesters?: SemesterSummary[];
};
