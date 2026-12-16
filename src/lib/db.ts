import Dexie, { type EntityTable } from 'dexie';
import type { Asset, Board, Card, Label, List } from '@/types/kanban';

class SelloDatabase extends Dexie {
  boards!: EntityTable<Board, 'id'>;
  lists!: EntityTable<List, 'id'>;
  cards!: EntityTable<Card, 'id'>;
  labels!: EntityTable<Label, 'id'>;
  assets!: EntityTable<Asset, 'id'>;

  constructor() {
    super('SelloDB');
    this.version(1).stores({
      boards: 'id, updatedAt',
      lists: 'id, boardId, position',
      cards: 'id, boardId, listId, position',
      labels: 'id, boardId',
    });
    // v2 (Fase 2): tabla assets con Blobs locales, indexada por boardId para la
    // cascada de deleteBoard y para que las fases zip/Supabase reutilicen la misma
    // tabla sin forzar una v3. Migración aditiva: tabla nueva, sin upgrade(), así
    // que los datos v1 existentes se conservan tal cual.
    this.version(2).stores({
      assets: 'id, boardId',
    });
  }
}

export const db = new SelloDatabase();
