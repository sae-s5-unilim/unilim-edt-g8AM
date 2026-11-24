<script setup lang="ts">
import { MCCCFormInput } from '@/types/models/teachings';

const props = defineProps<{ mcccFormInput: MCCCFormInput }>();

const emit = defineEmits(['updateMCCCFormInput']);

type MCCCField = keyof MCCCFormInput;

// Une ligne par type de cours : la case « Initial » puis la case « Continue ».
const rows: { type: string; headerClass: string; initial: MCCCField; continuing: MCCCField }[] = [
  {
    type: 'CM',
    headerClass: 'bg-yellow-200 rounded-tl-lg',
    initial: 'initial_cm',
    continuing: 'continuing_cm',
  },
  { type: 'TD', headerClass: 'bg-red-400', initial: 'initial_td', continuing: 'continuing_td' },
  {
    type: 'TP',
    headerClass: 'bg-blue-400 rounded-bl-lg',
    initial: 'initial_tp',
    continuing: 'continuing_tp',
  },
];

const updateField = (field: MCCCField, event: Event) => {
  emit('updateMCCCFormInput', {
    ...props.mcccFormInput,
    [field]: Number((event.target as HTMLInputElement).value),
  });
};
</script>

<template>
  <table class="border-separate border-spacing-0 text-center w-full">
    <thead>
      <tr>
        <td />
        <th scope="col" class="font-normal border-y border-l border-gray-300 rounded-tl-lg">
          Initial
        </th>
        <th scope="col" class="font-normal border border-gray-300 rounded-tr-lg">Continue</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, index) in rows" :key="row.type">
        <th scope="row" :class="['font-normal w-1/3', row.headerClass]">{{ row.type }}</th>
        <td class="p-0 border-b border-l border-gray-300 w-1/3">
          <input
            :value="mcccFormInput[row.initial]"
            :name="row.initial"
            :aria-label="`${row.type}, formation initiale`"
            type="number"
            class="p-2 bg-gray-200 text-center border-none w-full"
            @input="updateField(row.initial, $event)"
          />
        </td>
        <td
          :class="[
            'p-0 border-b border-x border-gray-300 w-1/3',
            { 'rounded-br-lg': index === rows.length - 1 },
          ]"
        >
          <input
            :value="mcccFormInput[row.continuing]"
            :name="row.continuing"
            :aria-label="`${row.type}, formation continue`"
            type="number"
            :class="[
              'p-2 bg-gray-200 text-center border-none w-full',
              { 'rounded-br-lg': index === rows.length - 1 },
            ]"
            @input="updateField(row.continuing, $event)"
          />
        </td>
      </tr>
    </tbody>
  </table>
</template>
