import { Item } from "./utils";

export type SemesterSummary = {
    id: number;
    semester_number: number;
};

export type Subgroup = Item & {
    students_count?: number;
};

export type Group = Item & {
    subgroups?: Subgroup[];
    semesters?: SemesterSummary[];
};

export type Promotion = Item & {
    groups?: Group[];
    semesters?: SemesterSummary[];
};
