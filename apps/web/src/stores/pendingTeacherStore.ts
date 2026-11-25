import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface PendingTeacherUser {
  id: number;
  username: string;
  firstname: string;
  lastname: string;
  acronym?: string;
}

const STORAGE_KEY = 'unilim-edt:pending-teacher-users';

const readFromStorage = (): PendingTeacherUser[] => {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingTeacherUser =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as PendingTeacherUser).id === 'number' &&
        typeof (item as PendingTeacherUser).username === 'string',
    );
  } catch {
    return [];
  }
};

const writeToStorage = (users: PendingTeacherUser[]) => {
  try {
    if (users.length === 0) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(users));
    }
  } catch {
    // Ignore storage errors (e.g. private browsing or SSR/test environments)
  }
};

/**
 * File d'attente des utilisateurs créés dans Configuration et non encore proposés à l'ajout
 * dans la liste des enseignants (Calendrier prévisionnel -> Enseignant).
 */
export const usePendingTeacherStore = defineStore('pendingTeacher', () => {
  const pendingUsers = ref<PendingTeacherUser[]>(readFromStorage());

  const enqueuePendingUser = (user: PendingTeacherUser) => {
    if (pendingUsers.value.some((existing) => existing.id === user.id)) return;
    pendingUsers.value = [...pendingUsers.value, user];
    writeToStorage(pendingUsers.value);
  };

  const dismissPendingUser = (userId: number) => {
    const next = pendingUsers.value.filter((user) => user.id !== userId);
    if (next.length === pendingUsers.value.length) return;
    pendingUsers.value = next;
    writeToStorage(pendingUsers.value);
  };

  const syncExistingTeachers = (existingUserIds: number[]) => {
    const existingSet = new Set(existingUserIds);
    const next = pendingUsers.value.filter((user) => !existingSet.has(user.id));
    if (next.length === pendingUsers.value.length) return;
    pendingUsers.value = next;
    writeToStorage(pendingUsers.value);
  };

  return {
    pendingUsers,
    enqueuePendingUser,
    dismissPendingUser,
    syncExistingTeachers,
  };
});
