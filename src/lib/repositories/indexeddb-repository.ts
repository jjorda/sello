import { v4 as uuidv4 } from 'uuid';
import { db } from '@/lib/db';
import type { BoardRepository, AssetMeta } from './board-repository';
import type { Asset, Board, BoardData, Card, Label, List } from '@/types/kanban';

const DEFAULT_BACKGROUND = 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%)';
const DEFAULT_LIST_TITLES = ['Por hacer', 'En progreso', 'Hecho'];
const DEFAULT_LABELS = [
  { name: 'Prioridad Alta', color: '#ef4444' },
  { name: 'Feature', color: '#3b82f6' },
  { name: 'Diseño', color: '#a855f7' },
  { name: 'Bug', color: '#f97316' },
  { name: 'Listo para revisar', color: '#22c55e' },
];

// Semilla reutilizable: contenido inicial de un tablero recién creado.
function buildSeedContent(boardId: string, now: string): { lists: List[]; labels: Label[] } {
  return {
    lists: DEFAULT_LIST_TITLES.map((title, index) => ({
      id: uuidv4(),
      boardId,
      title,
      position: (index + 1) * 1000,
      createdAt: now,
    })),
    labels: DEFAULT_LABELS.map((l) => ({
      id: uuidv4(),
      boardId,
      name: l.name,
      color: l.color,
    })),
  };
}

export class IndexedDBRepository implements BoardRepository {
  async listBoards(): Promise<Board[]> {
    const boards = await db.boards.toArray();
    // Orden estable en memoria (más reciente primero); no toca el esquema de boards.
    return boards.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async createBoard(title: string, options?: { withDefaultContent?: boolean }): Promise<Board> {
    const now = new Date().toISOString();
    const board: Board = {
      id: uuidv4(),
      title: title.trim() || 'Tablero sin título',
      background: DEFAULT_BACKGROUND,
      createdAt: now,
      updatedAt: now,
    };

    const withDefaultContent = options?.withDefaultContent ?? true;
    const { lists, labels } = withDefaultContent ? buildSeedContent(board.id, now) : { lists: [], labels: [] };

    await db.transaction('rw', db.boards, db.lists, db.labels, async () => {
      await db.boards.add(board);
      if (lists.length > 0) await db.lists.bulkAdd(lists);
      if (labels.length > 0) await db.labels.bulkAdd(labels);
    });

    return board;
  }

  async loadBoard(boardId: string): Promise<BoardData | null> {
    const board = await db.boards.get(boardId);
    if (!board) return null; // id huérfano (localStorage viejo o IndexedDB borrada)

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

  async deleteBoard(boardId: string): Promise<void> {
    // Cascada completa en UNA transacción: lists, cards, labels, el asset del fondo
    // ('image:<assetId>' vive en assets con boardId) y cualquier otro asset ligado.
    await db.transaction('rw', db.boards, db.lists, db.cards, db.labels, db.assets, async () => {
      await db.cards.where('boardId').equals(boardId).delete();
      await db.lists.where('boardId').equals(boardId).delete();
      await db.labels.where('boardId').equals(boardId).delete();
      await db.assets.where('boardId').equals(boardId).delete();
      await db.boards.delete(boardId);
    });
  }

  async saveAsset(blob: Blob, meta: AssetMeta): Promise<string> {
    const asset: Asset = {
      id: uuidv4(),
      boardId: meta.boardId,
      blob,
      mimeType: meta.mimeType || blob.type || 'application/octet-stream',
      fileName: meta.fileName ?? '',
      createdAt: new Date().toISOString(),
    };
    await db.assets.add(asset);
    return asset.id;
  }

  async getAsset(assetId: string): Promise<Asset | null> {
    const asset = await db.assets.get(assetId);
    return asset ?? null;
  }

  async deleteAsset(assetId: string): Promise<void> {
    await db.assets.delete(assetId);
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
