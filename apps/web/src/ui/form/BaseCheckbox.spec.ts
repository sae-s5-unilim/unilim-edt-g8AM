import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import BaseCheckbox from './BaseCheckbox.vue';
import FormField from './FormField.vue';
import { FormInputType } from '@/types/models/utils';

// Le rendu serveur applique la même conversion des props que le navigateur : il suffit à
// vérifier l'état coché affiché, sans environnement DOM.
const render = async (component: object, props: Record<string, unknown>) =>
  renderToString(createSSRApp({ render: () => h(component, props) }));

const isChecked = (html: string) => /<input[^>]*\schecked/.test(html);

describe('BaseCheckbox', () => {
  it('est cochée quand la valeur vaut true, sans trueValue ni falseValue', async () => {
    expect(isChecked(await render(BaseCheckbox, { modelValue: true }))).toBe(true);
  });

  it('est décochée quand la valeur vaut false ou est absente', async () => {
    expect(isChecked(await render(BaseCheckbox, { modelValue: false }))).toBe(false);
    expect(isChecked(await render(BaseCheckbox, {}))).toBe(false);
  });

  it('compare la valeur à trueValue quand elle est fournie', async () => {
    const props = { trueValue: 'oui', falseValue: 'non' };
    expect(isChecked(await render(BaseCheckbox, { ...props, modelValue: 'oui' }))).toBe(true);
    expect(isChecked(await render(BaseCheckbox, { ...props, modelValue: 'non' }))).toBe(false);
  });

  it('reste juste quand FormField lui transmet la case', async () => {
    const checkbox = { type: FormInputType.CHECKBOX, label: 'Regrouper' };
    expect(isChecked(await render(FormField, { ...checkbox, modelValue: true }))).toBe(true);
    expect(isChecked(await render(FormField, { ...checkbox, modelValue: false }))).toBe(false);
  });
});
