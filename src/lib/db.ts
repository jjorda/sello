import Dexie, { type EntityTable } from 'dexie';
import type { Board, List, Card, Label } from '@/types/kanban';

class SelloDatabase extends Dexie {
  boards!: EntityTable<Board, 'id'>;
  lists!: EntityTable<List, 'id'>;
  cards!: EntityTable<Card, 'id'>;
  labels!: EntityTable<Label, 'id'>;

  constructor() {
    super('SelloDB');
    this.version(1).stores({
      boards: 'id, updatedAt',
      lists: 'id, boardId, position',
      cards: 'id, boardId, listId, position',
      labels: 'id, boardId',
    });
  }
}

export const db = new SelloDatabase();