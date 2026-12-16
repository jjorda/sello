import { create } from 'zustand';
import type { Board, BoardData, Card, Label, List } from '@/types/kanban';
import type { BoardRepository } from '@/lib/repositories/board-repository';
import { indexedDBRepository } from '@/lib/repositories/indexeddb-repository';
import {
  IMAGE_BACKGROUND_PREFIX,
  releaseAllAssetUrls,
  releaseAssetUrl,
} from '@/lib/asset-urls';

const ACTIVE_BOARD_KEY = 'sello.activeBoardId';
const DEFAULT_BOARD_TITLE = 'Mi primer tablero en Sello';

// localStorage: solo lectura/escritura en cliente, para no romper la hidratación.
function readActiveBoardId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_BOARD_KEY);
  } catch {
    return null;
  }
}

function persistActiveBoardId(boardId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (boardId) window.localStorage.setItem(ACTIVE_BOARD_KEY, boardId);
    else window.localStorage.removeItem(ACTIVE_BOARD_KEY);
  } catch {
    // Sin localStorage: la selección solo vive en memoria esta sesión.
  }
}

interface BoardState {
  repository: BoardRepository;
  boards: Board[];
  activeBoardId: string | null;
  board: Board | null;
  lists: List[];
  cards: Card[];
  labels: Label[];
  isLoading: boolean;
  selectedCardId: string | null;

  // Acciones de inicialización y multi-tablero
  initBoards: () => Promise<void>;
  selectBoard: (boardId: string) => Promise<void>;
  addBoard: (title: string) => Promise<void>;
  removeBoard: (boardId: string) => Promise<void>;
  updateBoardTitle: (title: string) => Promise<void>;
  updateBoardBackground: (background: string) => Promise<void>;
  setBoardBackgroundImage: (file: File) => Promise<void>;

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

function applyBoardData(state: BoardState, data: BoardData): Partial<BoardState> {
  return {
    board: data.board,
    lists: data.lists,
    cards: data.cards,
    labels: data.labels,
    activeBoardId: data.board.id,
    boards: state.boards.some((b) => b.id === data.board.id)
      ? state.boards.map((b) => (b.id === data.board.id ? data.board : b))
      : [...state.boards, data.board],
    // El tablero cambia: la tarjeta seleccionada del tablero anterior deja de existir aquí.
    selectedCardId: null,
  };
}

export const useBoardStore = create<BoardState>((set, get) => ({
  repository: indexedDBRepository,
  boards: [],
  activeBoardId: null,
  board: null,
  lists: [],
  cards: [],
  labels: [],
  isLoading: true,
  selectedCardId: null,

  initBoards: async () => {
    set({ isLoading: true });
    try {
      const { repository } = get();
      let boards = await repository.listBoards();

      // Primer arranque (sin tableros): sembrar el tablero por defecto.
      if (boards.length === 0) {
        await repository.createBoard(DEFAULT_BOARD_TITLE);
        boards = await repository.listBoards();
      }

      // Selección activa: id guardado -> tablero más reciente. Si el id guardado es
      // huérfano (tablero borrado en otra pestaña o IndexedDB vaciada), cae al fallback.
      const savedId = readActiveBoardId();
      const active = boards.find((b) => b.id === savedId) ?? boards[0];
      const data = await repository.loadBoard(active.id);
      persistActiveBoardId(active.id);

      if (data) {
        set({ boards, ...applyBoardData(get(), data), isLoading: false });
      } else {
        set({ boards, board: active, activeBoardId: active.id, isLoading: false });
      }
    } catch (error) {
      console.error('Error cargando los tableros de Sello:', error);
      set({ isLoading: false });
    }
  },

  selectBoard: async (boardId: string) => {
    const { repository, activeBoardId } = get();
    if (boardId === activeBoardId) return;

    const data = await repository.loadBoard(boardId);
    if (!data) return; // Tablero borrado entre render y clic: no cambiar nada.

    releaseAllAssetUrls(); // Las object URLs del tablero anterior ya no se aplican.
    persistActiveBoardId(boardId);
    set(applyBoardData(get(), data));
  },

  addBoard: async (title: string) => {
    const { repository } = get();
    const trimmed = title.trim();
    if (!trimmed) return;

    const board = await repository.createBoard(trimmed);
    const data = await repository.loadBoard(board.id);
    if (!data) return;

    releaseAllAssetUrls();
    persistActiveBoardId(board.id);
    set(applyBoardData(get(), data));
  },

  removeBoard: async (boardId: string) => {
    const { repository } = get();
    await repository.deleteBoard(boardId);
    releaseAllAssetUrls();

    let boards = get().boards.filter((b) => b.id !== boardId);
    let data: BoardData | null = null;

    if (boards.length > 0) {
      data = await repository.loadBoard(boards[0].id);
    }

    if (!data) {
      // Era el único tablero: sembrar uno nuevo para no dejar la app sin tablero.
      const board = await repository.createBoard(DEFAULT_BOARD_TITLE);
      boards = [...boards, board];
      data = await repository.loadBoard(board.id);
    }

    if (!data) return;

    persistActiveBoardId(data.board.id);
    set({ boards, ...applyBoardData(get(), data) });
  },

  updateBoardTitle: async (title: string) => {
    const { board, repository } = get();
    const trimmed = title.trim();
    if (!board || !trimmed || trimmed === board.title) return;

    const updated = { ...board, title: trimmed };
    set({
      board: updated,
      boards: get().boards.map((b) => (b.id === updated.id ? updated : b)),
    });
    await repository.updateBoard(board.id, { title: trimmed });
  },

  // Aplica un fondo (color/gradiente/'image:<assetId>') y borra el asset anterior
  // cuando deja de estar referenciado, para no dejar Blobs huérfanos.
  updateBoardBackground: async (background: string) => {
    const { board, repository } = get();
    if (!board || !background || background === board.background) return;

    const previous = board.background;
    set({
      board: { ...board, background },
      boards: get().boards.map((b) => (b.id === board.id ? { ...b, background } : b)),
    });
    await repository.updateBoard(board.id, { background });

    if (previous.startsWith(IMAGE_BACKGROUND_PREFIX) && previous !== background) {
      const previousAssetId = previous.slice(IMAGE_BACKGROUND_PREFIX.length);
      releaseAssetUrl(previousAssetId);
      await repository.deleteAsset(previousAssetId);
    }
  },

  setBoardBackgroundImage: async (file: File) => {
    const { board, repository } = get();
    if (!board || !file.type.startsWith('image/')) return;

    // Imagen 100% local: File -> arrayBuffer -> Blob guardado como asset en IndexedDB.
    const buffer = await file.arrayBuffer();
    const blob = new Blob([buffer], { type: file.type });
    const assetId = await repository.saveAsset(blob, {
      boardId: board.id,
      mimeType: blob.type,
      fileName: file.name,
    });

    await get().updateBoardBackground(`${IMAGE_BACKGROUND_PREFIX}${assetId}`);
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
