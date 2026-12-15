import { create } from 'zustand';
import type { Board, Card, Label, List } from '@/types/kanban';
import type { BoardRepository } from '@/lib/repositories/board-repository';
import { indexedDBRepository } from '@/lib/repositories/indexeddb-repository';

interface BoardState {
  repository: BoardRepository;
  board: Board | null;
  lists: List[];
  cards: Card[];
  labels: Label[];
  isLoading: boolean;
  selectedCardId: string | null;

  // Acciones de inicialización y tablero
  initBoard: () => Promise<void>;
  updateBoardTitle: (title: string) => Promise<void>;

  // Acciones de listas
  addList: (title: string) => Promise<void>;
  updateListTitle: (listId: string, title: string) => Promise<void>;
  setListsOrder: (reorderedLists: List[]) => Promise<void>;
  deleteList: (listId: string) => Promise<void>;

  // Acciones de tarjetas
  addCard: (listId: string, title: string) => Promise<void>;
  updateCard: (cardId: string, updates: Partial<Omit<Card, 'id' | 'boardId' | 'createdAt'>>) => Promise<void>;
  setCardsOrder: (updatedCards: Card[], changedListIds: string[]) => Promise<void>;
  deleteCard: (cardId: string) => Promise<void>;
  setSelectedCardId: (cardId: string | null) => void;

  // Acciones de etiquetas (ilimitadas)
  addLabel: (name: string, color: string) => Promise<Label | null>;
  updateLabel: (labelId: string, updates: Partial<Pick<Label, 'name' | 'color'>>) => Promise<void>;
  deleteLabel: (labelId: string) => Promise<void>;
}

export const useBoardStore = create<BoardState>((set, get) => ({
  repository: indexedDBRepository,
  board: null,
  lists: [],
  cards: [],
  labels: [],
  isLoading: true,
  selectedCardId: null,

  initBoard: async () => {
    set({ isLoading: true });
    try {
      const data = await get().repository.getOrCreateDefaultBoard();
      set({
        board: data.board,
        lists: data.lists,
        cards: data.cards,
        labels: data.labels,
        isLoading: false,
      });
    } catch (error) {
      console.error('Error cargando el tablero de Sello:', error);
      set({ isLoading: false });
    }
  },

  updateBoardTitle: async (title: string) => {
    const { board, repository } = get();
    const trimmed = title.trim();
    if (!board || !trimmed || trimmed === board.title) return;

    set({ board: { ...board, title: trimmed } });
    await repository.updateBoard(board.id, { title: trimmed });
  },

  addList: async (title: string) => {
    const { board, lists, repository } = get();
    const trimmed = title.trim();
    if (!board || !trimmed) return;

    const maxPos = lists.length > 0 ? Math.max(...lists.map((l) => l.position)) : 0;
    const newList = await repository.createList(board.id, trimmed, maxPos + 1000);
    set({ lists: [...get().lists, newList] });
  },

  updateListTitle: async (listId: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;

    set({
      lists: get().lists.map((l) => (l.id === listId ? { ...l, title: trimmed } : l)),
    });
    await get().repository.updateList(listId, { title: trimmed });
  },

  setListsOrder: async (reorderedLists: List[]) => {
    const withPositions = reorderedLists.map((list, idx) => ({
      ...list,
      position: (idx + 1) * 1000,
    }));
    set({ lists: withPositions });
    await get().repository.reorderLists(
      withPositions.map(({ id, position }) => ({ id, position }))
    );
  },

  deleteList: async (listId: string) => {
    set({
      lists: get().lists.filter((l) => l.id !== listId),
      cards: get().cards.filter((c) => c.listId !== listId),
    });
    await get().repository.deleteList(listId);
  },

  addCard: async (listId: string, title: string) => {
    const { board, cards, repository } = get();
    const trimmed = title.trim();
    if (!board || !trimmed) return;

    const listCards = cards.filter((c) => c.listId === listId);
    const maxPos = listCards.length > 0 ? Math.max(...listCards.map((c) => c.position)) : 0;

    const newCard = await repository.createCard(board.id, listId, trimmed, maxPos + 1000);
    set({ cards: [...get().cards, newCard] });
  },

  updateCard: async (cardId, updates) => {
    set({
      cards: get().cards.map((c) =>
        c.id === cardId ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
      ),
    });
    await get().repository.updateCard(cardId, updates);
  },

  setCardsOrder: async (updatedCards: Card[], changedListIds: string[]) => {
    const uniqueListIds = Array.from(new Set(changedListIds));
    const normalizedCards = [...updatedCards];

    for (const listId of uniqueListIds) {
      let idx = 1;
      for (let i = 0; i < normalizedCards.length; i++) {
        if (normalizedCards[i].listId === listId) {
          normalizedCards[i] = { ...normalizedCards[i], position: idx * 1000 };
          idx++;
        }
      }
    }

    set({ cards: normalizedCards });

    const toSync = normalizedCards
      .filter((c) => uniqueListIds.includes(c.listId))
      .map(({ id, listId, position }) => ({ id, listId, position }));

    await get().repository.syncCardsPositions(toSync);
  },

  deleteCard: async (cardId: string) => {
    set({
      cards: get().cards.filter((c) => c.id !== cardId),
      selectedCardId: get().selectedCardId === cardId ? null : get().selectedCardId,
    });
    await get().repository.deleteCard(cardId);
  },

  setSelectedCardId: (cardId) => set({ selectedCardId: cardId }),

  addLabel: async (name: string, color: string) => {
    const { board, repository } = get();
    const trimmed = name.trim();
    if (!board || !trimmed) return null;

    const newLabel = await repository.createLabel(board.id, trimmed, color);
    set({ labels: [...get().labels, newLabel] });
    return newLabel;
  },

  updateLabel: async (labelId, updates) => {
    set({
      labels: get().labels.map((l) => (l.id === labelId ? { ...l, ...updates } : l)),
    });
    await get().repository.updateLabel(labelId, updates);
  },

  deleteLabel: async (labelId: string) => {
    set({
      labels: get().labels.filter((l) => l.id !== labelId),
      cards: get().cards.map((c) => ({
        ...c,
        labelIds: c.labelIds.filter((id) => id !== labelId),
      })),
    });
    await get().repository.deleteLabel(labelId);
  },
}));