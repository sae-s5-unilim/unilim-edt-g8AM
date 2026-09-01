import { Item } from "@/types/models/utils";

export interface SlotTypeModel extends Item {
    name: string;
    acronym: string;
    color: string;
    order: number;
}
