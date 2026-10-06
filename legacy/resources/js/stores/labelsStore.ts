import { defineStore } from 'pinia';
import axios from 'axios';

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
                const response = await axios.get('/api/labels');
                this.labels = response.data;
            } catch (error) {
                console.error('Erreur lors de la récupération des labels:', error);
            }
        }
    }
});
