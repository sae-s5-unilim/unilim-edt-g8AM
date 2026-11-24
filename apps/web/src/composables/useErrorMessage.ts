import { ref } from 'vue';
import { MESSAGES } from '@/constants';

/** Texte à afficher pour une erreur : la chaîne elle-même, le message d'une `Error`, sinon `fallback`. */
export const errorText = (error: unknown, fallback = MESSAGES.DEFAULT_ERROR_MESSAGE): string => {
  if (typeof error === 'string') return error;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};

export const useErrorMessage = () => {
  const errorMessage = ref<string | undefined>();

  const setError = (error: unknown, fallback = MESSAGES.DEFAULT_ERROR_MESSAGE) => {
    errorMessage.value = errorText(error, fallback);
    return errorMessage.value;
  };

  const resetError = () => {
    errorMessage.value = undefined;
  };

  return {
    errorMessage,
    setError,
    resetError,
  };
};
