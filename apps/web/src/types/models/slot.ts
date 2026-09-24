import { Teaching } from "./teachings";
import { Item } from "./utils";
import type { Group, Subgroup } from "./groups";

export interface Slot extends Item {
	duration: string;
	teaching_id: number;
	substitute_teacher_id: number | null;
	promotion_id: number;
	group_id: number;
	subgroup_id: number | null;
	is_neutralized: number;
	is_evaluation: number;
	is_replaced: number;
	week_id: number;
	type: string;
	teaching: Teaching;
	group?: Group;
	subgroup?: Subgroup;
	created_at: string;
	updated_at: string;
}