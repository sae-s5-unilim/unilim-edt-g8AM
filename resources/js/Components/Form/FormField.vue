<script setup lang="ts">
import { computed, useAttrs } from "vue";
import BaseField from "./BaseField.vue";
import BaseInput from "./BaseInput.vue";
import BaseSelect from "./BaseSelect.vue";
import BaseCheckbox from "./BaseCheckbox.vue";
import BaseTextarea from "./BaseTextarea.vue";
import { FormFieldValue, FormInputType, SelectOption } from "@/types/models/utils";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
    modelValue?: string | number | boolean | Array<string | number> | null;
    type?: FormInputType;
    label?: string;
    hint?: string;
    error?: string;
    id?: string;
    options?: SelectOption[];
    inline?: boolean;
    required?: boolean;
    trueValue?: boolean | string | number;
    falseValue?: boolean | string | number;
    checkboxLabel?: string;
}>();

const emit = defineEmits<{
    (e: "update:modelValue", value: FormFieldValue): void;
    (e: "input", event: Event): void;
    (e: "change", event: Event): void;
    (e: "blur", event: FocusEvent): void;
    (e: "focus", event: FocusEvent): void;
}>();

const attrs = useAttrs();

const resolvedType = computed(() => props.type ?? FormInputType.TEXT);

const controlAttrs = computed(() => {
    const { id: _id, ...rest } = attrs as Record<string, unknown>;
    return rest;
});

const emitUpdate = (value: FormFieldValue) => {
    emit("update:modelValue", value);
};

const emitInput = (event: Event) => emit("input", event);
const emitChange = (event: Event) => emit("change", event);
const emitBlur = (event: FocusEvent) => emit("blur", event);
const emitFocus = (event: FocusEvent) => emit("focus", event);
</script>

<template>
    <BaseField
        :id="props.id ?? (attrs.id as string | undefined)"
        :label="props.label"
        :hint="props.hint"
        :error="props.error"
        :inline="props.inline"
        :required="props.required"
    >
        <template #default="{ controlId, describedBy }">
            <BaseSelect
                v-if="resolvedType === FormInputType.SELECT"
                v-bind="controlAttrs"
                :name="controlId"
                :id="controlId"
                :aria-describedby="describedBy"
                :model-value="props.modelValue as string | number | Array<string | number> | null"
                :options="props.options ?? []"
                @update:model-value="emitUpdate($event)"
                @change="emitChange"
                @blur="emitBlur"
                @focus="emitFocus"
            />
            <BaseCheckbox
                v-else-if="resolvedType === FormInputType.CHECKBOX"
                v-bind="controlAttrs"
                :name="controlId"
                :id="controlId"
                :aria-describedby="describedBy"
                :model-value="(props.modelValue as boolean | string | number | null) ?? false"
                :true-value="props.trueValue"
                :false-value="props.falseValue"
                :label="props.checkboxLabel ?? props.label"
                @update:model-value="emitUpdate($event)"
                @change="emitChange"
                @blur="emitBlur"
                @focus="emitFocus"
            />
            <BaseTextarea
                v-else-if="resolvedType === FormInputType.TEXTAREA"
                v-bind="controlAttrs"
                :name="controlId"
                :id="controlId"
                :aria-describedby="describedBy"
                :model-value="props.modelValue as string | null"
                @update:model-value="emitUpdate($event)"
                @input="emitInput"
                @change="emitChange"
                @blur="emitBlur"
                @focus="emitFocus"
            />
            <BaseInput
                v-else
                v-bind="controlAttrs"
                :name="controlId"
                :id="controlId"
                :aria-describedby="describedBy"
                :model-value="props.modelValue as string | number | null"
                :type="resolvedType"
                @update:model-value="emitUpdate($event)"
                @input="emitInput"
                @change="emitChange"
                @blur="emitBlur"
                @focus="emitFocus"
            />
        </template>
    </BaseField>
</template>
