import { defineStore } from 'pinia';
import type { Label as ApiLabel } from '@unilim-edt/shared';
import { api } from '@/api/client';

interface Label {
    id: number;
    original_name: string;
    name: string | null;
}

export const useLabelsStore = defineStore('labels', {
    state: () => ({
        labels: [] as Label[],
    }),
    getters: {
        getLabel: (state) => (originalName: string) => {
            const label = state.labels.find(l => l.original_name === originalName);
            return label?.name || label?.original_name || originalName;
        }
    },
    actions: {
        async fetchLabels() {
            try {
                const response = await api.get<ApiLabel[]>('/labels');
                this.labels = response.data.map((l) => ({
                    id: l.id,
                    original_name: l.originalName,
                    name: l.customName,
                }));
            } catch (error) {
                console.error('Erreur lors de la récupération des labels:', error);
            }
        }
    }
});
