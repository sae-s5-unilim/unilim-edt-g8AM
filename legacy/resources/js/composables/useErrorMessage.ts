import { ref } from "vue";
import { MESSAGES } from "@/constants";

export const useErrorMessage = () => {
    const errorMessage = ref<string | undefined>();

    const setError = (error: unknown, fallback = MESSAGES.DEFAULT_ERROR_MESSAGE) => {
        if (typeof error === "string") {
            errorMessage.value = error;
            return errorMessage.value;
        }

        if (error instanceof Error && error.message) {
            errorMessage.value = error.message;
            return errorMessage.value;
        }

        errorMessage.value = fallback;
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
