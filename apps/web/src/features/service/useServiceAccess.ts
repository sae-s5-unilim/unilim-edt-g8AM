import { computed, ref, watch } from 'vue';
import { useAuthStore } from '@/stores/authStore';
import { useYearsStore } from '@/stores/yearsStore';
import { useServiceHoursService } from '@/services/serviceHoursService';

/**
 * Qui voit la page Service (#389) : l'administrateur et le responsable (tous les enseignants),
 * et un lecteur s'il est enseignant de l'année choisie (son seul service). Un lecteur qui n'est
 * pas enseignant ne la voit pas.
 */
export function useServiceAccess() {
  const auth = useAuthStore();
  const yearsStore = useYearsStore();
  const serviceHours = useServiceHoursService();
  const isTeacher = ref(false);

  async function check(): Promise<void> {
    const user = auth.user;
    if (!user || user.role !== 'VIEWER') {
      isTeacher.value = false;
      return;
    }
    try {
      if (!yearsStore.isLoaded) await yearsStore.fetchYears();
      const yearId = yearsStore.selectedYearId;
      isTeacher.value = yearId !== null && (await serviceHours.isTeacherOfYear(yearId, user.id));
    } catch {
      isTeacher.value = false;
    }
  }
  watch(() => [auth.user?.id, auth.user?.role, yearsStore.selectedYearId], check, {
    immediate: true,
  });

  const canSeeService = computed(
    () => auth.user?.role === 'ADMIN' || auth.user?.role === 'SUPERVISOR' || isTeacher.value,
  );
  return { canSeeService };
}
