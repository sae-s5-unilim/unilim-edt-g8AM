import { onMounted, ref } from 'vue';
import type { TeacherCategory } from '@unilim-edt/shared';
import { errorMessage } from '@/api/client';
import { useTeacherCategoryService } from '@/services/teacherCategoryService';

/** Catégories de personnel proposées dans les fenêtres d'enseignant, chargées à l'ouverture. */
export function useTeacherCategories() {
  const categories = ref<TeacherCategory[]>([]);
  const error = ref<string | null>(null);

  onMounted(async () => {
    try {
      categories.value = await useTeacherCategoryService().getCategories();
    } catch (cause) {
      error.value = errorMessage(cause);
    }
  });

  return { categories, error };
}
