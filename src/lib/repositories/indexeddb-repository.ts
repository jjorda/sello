import { v4 as uuidv4 } from 'uuid';
import { db } from '@/lib/db';
import type { BoardRepository } from './board-repository';
import type { Board, BoardData, Card, Label, List } from '@/types/kanban';

const DEFAULT_LABELS = [
  { name: 'Prioridad Alta', color: '#ef4444' },
  { name: 'Feature', color: '#3b82f6' },
  { name: 'Diseño', color: '#a855f7' },
  { name: 'Bug', color: '#f97316' },
  { name: 'Listo para revisar', color: '#22c55e' },
];

export class IndexedDBRepository implements BoardRepository {
  async getOrCreateDefaultBoard(): Promise<BoardData> {
    const existingBoards = await db.boards.orderBy('updatedAt').reverse().toArray();
    let board = existingBoards[0];

    if (!board) {
      const now = new Date().toISOString();
      board = {
        id: uuidv4(),
        title: 'Mi primer tablero en Sello',
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%)',
        createdAt: now,
        updatedAt: now,
      };

      const initialLists: List[] = [
        { id: uuidv4(), boardId: board.id, title: 'Por hacer', position: 1000, createdAt: now },
        { id: uuidv4(), boardId: board.id, title: 'En progreso', position: 2000, createdAt: now },
        { id: uuidv4(), boardId: board.id, title: 'Hecho', position: 3000, createdAt: now },
      ];

      const initialLabels: Label[] = DEFAULT_LABELS.map((l) => ({
        id: uuidv4(),
        boardId: board!.id,
        name: l.name,
        color: l.color,
      }));

      await db.transaction('rw', db.boards, db.lists, db.labels, async () => {
        await db.boards.add(board!);
        await db.lists.bulkAdd(initialLists);
        await db.labels.bulkAdd(initialLabels);
      });
    }

    const [lists, cards, labels] = await Promise.all([
      db.lists.where('boardId').equals(board.id).sortBy('position'),
      db.cards.where('boardId').equals(board.id).sortBy('position'),
      db.labels.where('boardId').equals(board.id).toArray(),
    ]);

    return { board, lists, cards, labels };
  }

  async updateBoard(boardId: string, updates: Partial<Pick<Board, 'title' | 'background'>>): Promise<void> {
    await db.boards.update(boardId, { ...updates, updatedAt: new Date().toISOString() });
  }

  async createList(boardId: string, title: string, position: number): Promise<List> {
    const list: List = {
      id: uuidv4(),
      boardId,
      title,
      position,
      createdAt: new Date().toISOString(),
    };
    await db.lists.add(list);
    await db.boards.update(boardId, { updatedAt: list.createdAt });
    return list;
  }

  async updateList(listId: string, updates: Partial<Pick<List, 'title' | 'position'>>): Promise<void> {
    await db.lists.update(listId, updates);
  }

  async reorderLists(lists: Pick<List, 'id' | 'position'>[]): Promise<void> {
    await db.transaction('rw', db.lists, async () => {
      for (const item of lists) {
        await db.lists.update(item.id, { position: item.position });
      }
    });
  }

  async deleteList(listId: string): Promise<void> {
    await db.transaction('rw', db.lists, db.cards, async () => {
      await db.cards.where('listId').equals(listId).delete();
      await db.lists.delete(listId);
    });
  }

  async createCard(boardId: string, listId: string, title: string, position: number): Promise<Card> {
    const now = new Date().toISOString();
    const card: Card = {
      id: uuidv4(),
      boardId,
      listId,
      title,
      description: '',
      position,
      labelIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await db.cards.add(card);
    await db.boards.update(boardId, { updatedAt: now });
    return card;
  }

  async updateCard(cardId: string, updates: Partial<Omit<Card, 'id' | 'boardId' | 'createdAt'>>): Promise<void> {
    await db.cards.update(cardId, { ...updates, updatedAt: new Date().toISOString() });
  }

  async syncCardsPositions(cards: Pick<Card, 'id' | 'listId' | 'position'>[]): Promise<void> {
    const now = new Date().toISOString();
    await db.transaction('rw', db.cards, async () => {
      for (const item of cards) {
        await db.cards.update(item.id, {
          listId: item.listId,
          position: item.position,
          updatedAt: now,
        });
      }
    });
  }

  async deleteCard(cardId: string): Promise<void> {
    await db.cards.delete(cardId);
  }

  async createLabel(boardId: string, name: string, color: string): Promise<Label> {
    const label: Label = {
      id: uuidv4(),
      boardId,
      name,
      color,
    };
    await db.labels.add(label);
    return label;
  }

  async updateLabel(labelId: string, updates: Partial<Pick<Label, 'name' | 'color'>>): Promise<void> {
    await db.labels.update(labelId, updates);
  }

  async deleteLabel(labelId: string): Promise<void> {
    await db.transaction('rw', db.labels, db.cards, async () => {
      const cardsWithLabel = await db.cards.filter((c) => c.labelIds.includes(labelId)).toArray();
      for (const card of cardsWithLabel) {
        await db.cards.update(card.id, {
          labelIds: card.labelIds.filter((id) => id !== labelId),
        });
      }
      await db.labels.delete(labelId);
    });
  }
}

export const indexedDBRepository = new IndexedDBRepository();