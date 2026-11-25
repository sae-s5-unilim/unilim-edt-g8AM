import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { usePendingTeacherStore } from './pendingTeacherStore';

describe('pendingTeacherStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('ajoute un nouvel utilisateur en attente sans doublon', () => {
    const store = usePendingTeacherStore();
    store.enqueuePendingUser({
      id: 12,
      username: 'jdupont',
      firstname: 'Jean',
      lastname: 'Dupont',
      acronym: 'JDU',
    });
    store.enqueuePendingUser({
      id: 12,
      username: 'jdupont',
      firstname: 'Jean',
      lastname: 'Dupont',
    });

    expect(store.pendingUsers).toHaveLength(1);
    expect(store.pendingUsers[0]?.username).toBe('jdupont');
  });

  it('retire un utilisateur déjà présent dans la liste des enseignants ou ignoré', () => {
    const store = usePendingTeacherStore();
    store.enqueuePendingUser({ id: 1, username: 'u1', firstname: 'A', lastname: 'B' });
    store.enqueuePendingUser({ id: 2, username: 'u2', firstname: 'C', lastname: 'D' });

    store.syncExistingTeachers([1]);
    expect(store.pendingUsers.map((u) => u.id)).toEqual([2]);

    store.dismissPendingUser(2);
    expect(store.pendingUsers).toEqual([]);
  });
});
