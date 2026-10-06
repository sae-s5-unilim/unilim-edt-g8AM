import { apiErrorSchema } from '@unilim-edt/shared';
import { isAxiosError } from 'axios';
import { reactive } from 'vue';
import { api, errorMessage } from '@/api/client';

type ApiForm<T extends Record<string, unknown>> = T & {
  /** Erreur par champ (validation de l'API) ; `_form` pour une erreur générale. */
  errors: Partial<Record<keyof T | '_form', string>>;
  processing: boolean;
  post: (url: string, options?: { onSuccess?: () => void | Promise<void> }) => Promise<void>;
};

/**
 * Formulaire envoyé à l'API, avec la même forme que l'ancien `useForm` d'Inertia : les champs,
 * `errors`, `processing` et `post()`. Les erreurs de validation de l'API sont rangées par champ.
 */
export function useApiForm<T extends Record<string, unknown>>(initial: T): ApiForm<T> {
  const form = reactive({
    ...initial,
    errors: {},
    processing: false,
    async post(url: string, options: { onSuccess?: () => void | Promise<void> } = {}) {
      form.processing = true;
      form.errors = {};
      try {
        const data = Object.fromEntries(Object.keys(initial).map((k) => [k, form[k as keyof T]]));
        await api.post(url, data);
        await options.onSuccess?.();
      } catch (error) {
        const parsed = isAxiosError(error) ? apiErrorSchema.safeParse(error.response?.data) : null;
        const details = parsed?.success ? parsed.data.details : undefined;
        const errors: Record<string, string> = details?.length
          ? Object.fromEntries(details.map((d) => [d.path, d.message]))
          : { _form: errorMessage(error) };
        form.errors = errors as ApiForm<T>['errors'];
      } finally {
        form.processing = false;
      }
    },
  }) as ApiForm<T>;
  return form;
}
