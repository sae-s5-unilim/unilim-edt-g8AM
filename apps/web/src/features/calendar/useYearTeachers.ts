import { ref, watch } from 'vue';
import { useTeacherService } from '@/services/teacherService';
import { useYearsStore } from '@/stores/yearsStore';
import type { Teacher } from '@/types/models/teachers';

/** Enseignants de l'année choisie en haut de la page ; la liste suit l'année quand elle change. */
export function useYearTeachers() {
  const yearsStore = useYearsStore();
  const teachers = ref<Teacher[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let lastRequest = 0;

  const load = async (yearId: number): Promise<void> => {
    const request = ++lastRequest;
    loading.value = true;
    error.value = null;
    try {
      const list = await useTeacherService().getTeachers(yearId);
      // Une réponse arrivée après un changement d'année est ignorée.
      if (request === lastRequest) teachers.value = list;
    } catch (cause) {
      if (request === lastRequest) {
        teachers.value = [];
        error.value = 'Impossible de charger la liste des enseignants.';
      }
      console.error('Erreur lors de la récupération des enseignants:', cause);
    } finally {
      if (request === lastRequest) loading.value = false;
    }
  };

  watch(
    () => yearsStore.selectedYearId,
    (yearId) => {
      if (yearId === null) {
        lastRequest++;
        teachers.value = [];
        loading.value = false;
      } else {
        void load(yearId);
      }
    },
    { immediate: true },
  );

  return { teachers, loading, error };
}
