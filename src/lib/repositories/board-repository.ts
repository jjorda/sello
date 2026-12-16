import type { Asset, Board, BoardData, Card, Label, List } from '@/types/kanban';

// Metadatos de un asset local (el Blob viaja aparte en saveAsset).
export interface AssetMeta {
  boardId: string;
  mimeType: string;
  fileName?: string;
}

export interface BoardRepository {
  // Boards (multi-tablero)
  listBoards(): Promise<Board[]>; // Solo metadatos de tablero, sin lists/cards
  createBoard(title: string, options?: { withDefaultContent?: boolean }): Promise<Board>;
  loadBoard(boardId: string): Promise<BoardData | null>; // null si el id no existe (p. ej. localStorage huérfano)
  updateBoard(boardId: string, updates: Partial<Pick<Board, 'title' | 'background' | 'customFields'>>): Promise<void>;
  deleteBoard(boardId: string): Promise<void>; // Cascada completa en una transacción Dexie

  // Assets (Blobs locales en IndexedDB)
  saveAsset(blob: Blob, meta: AssetMeta): Promise<string>; // Devuelve el assetId
  getAsset(assetId: string): Promise<Asset | null>;
  deleteAsset(assetId: string): Promise<void>;

  // Lists
  createList(boardId: string, title: string, position: number): Promise<List>;
  updateList(listId: string, updates: Partial<Pick<List, 'title' | 'position'>>): Promise<void>;
  reorderLists(lists: Pick<List, 'id' | 'position'>[]): Promise<void>;
  deleteList(listId: string): Promise<void>;

  // Cards
  createCard(boardId: string, listId: string, title: string, position: number): Promise<Card>;
  updateCard(cardId: string, updates: Partial<Omit<Card, 'id' | 'boardId' | 'createdAt'>>): Promise<void>;
  syncCardsPositions(cards: Pick<Card, 'id' | 'listId' | 'position'>[]): Promise<void>;
  deleteCard(cardId: string): Promise<void>; // Borra también sus assets (portada-imagen, adjuntos)

  // Campos personalizados (Fase 3): limpia customFieldValues[fieldId] en todas
  // las tarjetas del tablero. Sin `value` limpia todas; con `value` solo las
  // iguales (p. ej. al quitar una opción de un select). Patrón deleteLabel.
  clearCustomFieldValues(boardId: string, fieldId: string, value?: string | number): Promise<void>;

  // Labels (ilimitadas por tablero)
  createLabel(boardId: string, name: string, color: string): Promise<Label>;
  updateLabel(labelId: string, updates: Partial<Pick<Label, 'name' | 'color'>>): Promise<void>;
  deleteLabel(labelId: string): Promise<void>;
}
