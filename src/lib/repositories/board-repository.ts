import type { Board, BoardData, Card, Label, List } from '@/types/kanban';

export interface BoardRepository {
  // Boards
  getOrCreateDefaultBoard(): Promise<BoardData>;
  updateBoard(boardId: string, updates: Partial<Pick<Board, 'title' | 'background'>>): Promise<void>;

  // Lists
  createList(boardId: string, title: string, position: number): Promise<List>;
  updateList(listId: string, updates: Partial<Pick<List, 'title' | 'position'>>): Promise<void>;
  reorderLists(lists: Pick<List, 'id' | 'position'>[]): Promise<void>;
  deleteList(listId: string): Promise<void>;

  // Cards
  createCard(boardId: string, listId: string, title: string, position: number): Promise<Card>;
  updateCard(cardId: string, updates: Partial<Omit<Card, 'id' | 'boardId' | 'createdAt'>>): Promise<void>;
  syncCardsPositions(cards: Pick<Card, 'id' | 'listId' | 'position'>[]): Promise<void>;
  deleteCard(cardId: string): Promise<void>;

  // Labels (ilimitadas por tablero)
  createLabel(boardId: string, name: string, color: string): Promise<Label>;
  updateLabel(labelId: string, updates: Partial<Pick<Label, 'name' | 'color'>>): Promise<void>;
  deleteLabel(labelId: string): Promise<void>;
}