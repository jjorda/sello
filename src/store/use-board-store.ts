import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import type {
  Board,
  BoardData,
  Card,
  Checklist,
  CustomFieldDef,
  Label,
  List,
} from '@/types/kanban';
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

// Reemplaza un checklist por id aplicando una transformación (o lo deja igual).
function mapChecklist(
  card: Card,
  checklistId: string,
  fn: (checklist: Checklist) => Checklist
): Checklist[] {
  return (card.checklists ?? []).map((cl) => (cl.id === checklistId ? fn(cl) : cl));
}

// Copia local de tarjetas sin customFieldValues[fieldId]; `onlyValue` restringe
// a los valores iguales (p. ej. al quitar una opción de un select).
function dropCustomFieldValues(
  cards: Card[],
  fieldId: string,
  onlyValue?: string | number
): Card[] {
  return cards.map((c) => {
    const values = c.customFieldValues ?? {};
    if (!Object.prototype.hasOwnProperty.call(values, fieldId)) return c;
    if (onlyValue !== undefined && values[fieldId] !== onlyValue) return c;
    const next = { ...values };
    delete next[fieldId];
    return { ...c, customFieldValues: next };
  });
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

  // Tarjetas pro (Fase 3): portadas, adjuntos, checklists, vencimiento
  setCardCover: (cardId: string, color: string) => Promise<void>;
  setCardCoverImage: (cardId: string, file: File) => Promise<void>;
  removeCardCover: (cardId: string) => Promise<void>;
  addCardAttachment: (cardId: string, file: File) => Promise<void>;
  removeCardAttachment: (cardId: string, attachmentId: string) => Promise<void>;
  addChecklist: (cardId: string, title: string) => Promise<void>;
  removeChecklist: (cardId: string, checklistId: string) => Promise<void>;
  addChecklistItem: (cardId: string, checklistId: string, text: string) => Promise<void>;
  toggleChecklistItem: (cardId: string, checklistId: string, itemId: string) => Promise<void>;
  removeChecklistItem: (cardId: string, checklistId: string, itemId: string) => Promise<void>;
  convertChecklistItemToCard: (cardId: string, checklistId: string, itemId: string) => Promise<void>;
  setCardDueDate: (cardId: string, isoDate: string | null) => Promise<void>;
  toggleCardDueComplete: (cardId: string) => Promise<void>;

  // Campos personalizados (Fase 3): valores por tarjeta y definiciones del tablero
  setCustomFieldValue: (cardId: string, fieldId: string, value: string | number | null) => Promise<void>;
  addCustomField: (name: string, type: CustomFieldDef['type']) => Promise<void>;
  updateCustomField: (fieldId: string, updates: Partial<Pick<CustomFieldDef, 'name' | 'type'>>) => Promise<void>;
  removeCustomField: (fieldId: string) => Promise<void>;
  addCustomFieldOption: (fieldId: string, label: string) => Promise<void>;
  removeCustomFieldOption: (fieldId: string, optionId: string) => Promise<void>;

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
    // La limpieza de assets (portadas/adjuntos de las tarjetas borradas) vive en
    // el repositorio, dentro de su transacción de cascada.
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

  // La limpieza de assets vive en el repositorio (transacción con db.assets).
  deleteCard: async (cardId: string) => {
    set({
      cards: get().cards.filter((c) => c.id !== cardId),
      selectedCardId: get().selectedCardId === cardId ? null : get().selectedCardId,
    });
    await get().repository.deleteCard(cardId);
  },

  setSelectedCardId: (cardId) => set({ selectedCardId: cardId }),

  // --- Tarjetas pro (Fase 3) ---

  setCardCover: async (cardId: string, color: string) => {
    const { repository } = get();
    const card = get().cards.find((c) => c.id === cardId);
    if (!card || !color) return;

    const previous = card.cover;
    await get().updateCard(cardId, { cover: { type: 'color', color } });
    if (previous?.type === 'image') {
      releaseAssetUrl(previous.assetId);
      await repository.deleteAsset(previous.assetId);
    }
  },

  setCardCoverImage: async (cardId: string, file: File) => {
    const { board, repository } = get();
    const card = get().cards.find((c) => c.id === cardId);
    if (!board || !card || !file.type.startsWith('image/')) return;

    // Portada 100% local: File -> arrayBuffer -> Blob guardado con boardId del
    // tablero dueño (igual que el fondo), para que deleteBoard cubra la cascada.
    const buffer = await file.arrayBuffer();
    const blob = new Blob([buffer], { type: file.type });
    const assetId = await repository.saveAsset(blob, {
      boardId: board.id,
      mimeType: blob.type,
      fileName: file.name,
    });

    const previous = card.cover;
    await get().updateCard(cardId, { cover: { type: 'image', assetId } });
    if (previous?.type === 'image' && previous.assetId !== assetId) {
      releaseAssetUrl(previous.assetId);
      await repository.deleteAsset(previous.assetId);
    }
  },

  removeCardCover: async (cardId: string) => {
    const { repository } = get();
    const card = get().cards.find((c) => c.id === cardId);
    if (!card || !card.cover) return;

    const previous = card.cover;
    await get().updateCard(cardId, { cover: null });
    if (previous.type === 'image') {
      releaseAssetUrl(previous.assetId);
      await repository.deleteAsset(previous.assetId);
    }
  },

  addCardAttachment: async (cardId: string, file: File) => {
    const { board, repository } = get();
    const card = get().cards.find((c) => c.id === cardId);
    if (!board || !card) return;

    const mimeType = file.type || 'application/octet-stream';
    const buffer = await file.arrayBuffer();
    const blob = new Blob([buffer], { type: mimeType });
    const assetId = await repository.saveAsset(blob, {
      boardId: board.id,
      mimeType,
      fileName: file.name,
    });

    await get().updateCard(cardId, {
      attachments: [
        ...(card.attachments ?? []),
        { id: uuidv4(), fileName: file.name, mimeType, assetId },
      ],
    });
  },

  removeCardAttachment: async (cardId: string, attachmentId: string) => {
    const { repository } = get();
    const card = get().cards.find((c) => c.id === cardId);
    const attachment = card?.attachments.find((a) => a.id === attachmentId);
    if (!card || !attachment) return;

    await get().updateCard(cardId, {
      attachments: card.attachments.filter((a) => a.id !== attachmentId),
    });
    releaseAssetUrl(attachment.assetId);
    await repository.deleteAsset(attachment.assetId);
  },

  addChecklist: async (cardId: string, title: string) => {
    const card = get().cards.find((c) => c.id === cardId);
    const trimmed = title.trim();
    if (!card || !trimmed) return;

    await get().updateCard(cardId, {
      checklists: [...(card.checklists ?? []), { id: uuidv4(), title: trimmed, items: [] }],
    });
  },

  removeChecklist: async (cardId: string, checklistId: string) => {
    const card = get().cards.find((c) => c.id === cardId);
    if (!card) return;

    await get().updateCard(cardId, {
      checklists: (card.checklists ?? []).filter((cl) => cl.id !== checklistId),
    });
  },

  addChecklistItem: async (cardId: string, checklistId: string, text: string) => {
    const card = get().cards.find((c) => c.id === cardId);
    const trimmed = text.trim();
    if (!card || !trimmed) return;

    await get().updateCard(cardId, {
      checklists: mapChecklist(card, checklistId, (cl) => ({
        ...cl,
        items: [...cl.items, { id: uuidv4(), text: trimmed, done: false }],
      })),
    });
  },

  toggleChecklistItem: async (cardId: string, checklistId: string, itemId: string) => {
    const card = get().cards.find((c) => c.id === cardId);
    if (!card) return;

    await get().updateCard(cardId, {
      checklists: mapChecklist(card, checklistId, (cl) => ({
        ...cl,
        items: cl.items.map((item) => (item.id === itemId ? { ...item, done: !item.done } : item)),
      })),
    });
  },

  removeChecklistItem: async (cardId: string, checklistId: string, itemId: string) => {
    const card = get().cards.find((c) => c.id === cardId);
    if (!card) return;

    await get().updateCard(cardId, {
      checklists: mapChecklist(card, checklistId, (cl) => ({
        ...cl,
        items: cl.items.filter((item) => item.id !== itemId),
      })),
    });
  },

  // Convierte un ítem de checklist en tarjeta nueva EN LA MISMA LISTA de la
  // tarjeta origen y quita el ítem del checklist: sin duplicar el texto.
  convertChecklistItemToCard: async (cardId: string, checklistId: string, itemId: string) => {
    const card = get().cards.find((c) => c.id === cardId);
    const checklist = card?.checklists.find((cl) => cl.id === checklistId);
    const item = checklist?.items.find((i) => i.id === itemId);
    if (!card || !checklist || !item) return;

    await get().addCard(card.listId, item.text);
    await get().updateCard(card.id, {
      checklists: mapChecklist(card, checklistId, (cl) => ({
        ...cl,
        items: cl.items.filter((i) => i.id !== itemId),
      })),
    });
  },

  setCardDueDate: async (cardId: string, isoDate: string | null) => {
    const card = get().cards.find((c) => c.id === cardId);
    if (!card || isoDate === card.dueDate) return;

    // Nueva fecha => el estado "completada" previo ya no aplica.
    await get().updateCard(cardId, { dueDate: isoDate, dueComplete: false });
  },

  toggleCardDueComplete: async (cardId: string) => {
    const card = get().cards.find((c) => c.id === cardId);
    if (!card || !card.dueDate) return;

    await get().updateCard(cardId, { dueComplete: !card.dueComplete });
  },

  setCustomFieldValue: async (cardId: string, fieldId: string, value: string | number | null) => {
    const card = get().cards.find((c) => c.id === cardId);
    if (!card) return;

    const values = { ...(card.customFieldValues ?? {}) };
    if (value === null) delete values[fieldId];
    else values[fieldId] = value;
    await get().updateCard(cardId, { customFieldValues: values });
  },

  // --- Definiciones de campos personalizados (persisten con el tablero) ---

  addCustomField: async (name: string, type: CustomFieldDef['type']) => {
    const { board, repository } = get();
    const trimmed = name.trim();
    if (!board || !trimmed) return;

    const customFields = [...(board.customFields ?? []), { id: uuidv4(), name: trimmed, type }];
    set({
      board: { ...board, customFields },
      boards: get().boards.map((b) => (b.id === board.id ? { ...b, customFields } : b)),
    });
    await repository.updateBoard(board.id, { customFields });
  },

  updateCustomField: async (fieldId: string, updates: Partial<Pick<CustomFieldDef, 'name' | 'type'>>) => {
    const { board, repository } = get();
    if (!board) return;

    const previous = (board.customFields ?? []).find((f) => f.id === fieldId);
    const customFields = (board.customFields ?? []).map((f) =>
      f.id === fieldId ? { ...f, ...updates } : f
    );
    set({
      board: { ...board, customFields },
      boards: get().boards.map((b) => (b.id === board.id ? { ...b, customFields } : b)),
    });
    await repository.updateBoard(board.id, { customFields });

    // Retipar deja valores con el tipo viejo: se limpian en todas las tarjetas
    // (transacción del repositorio, patrón deleteLabel) para no dejar huérfanos.
    if (updates.type && previous && previous.type !== updates.type) {
      await repository.clearCustomFieldValues(board.id, fieldId);
      set({ cards: dropCustomFieldValues(get().cards, fieldId) });
    }
  },

  removeCustomField: async (fieldId: string) => {
    const { board, repository } = get();
    if (!board) return;

    const customFields = (board.customFields ?? []).filter((f) => f.id !== fieldId);
    set({
      board: { ...board, customFields },
      boards: get().boards.map((b) => (b.id === board.id ? { ...b, customFields } : b)),
    });
    await repository.updateBoard(board.id, { customFields });
    await repository.clearCustomFieldValues(board.id, fieldId);
    set({ cards: dropCustomFieldValues(get().cards, fieldId) });
  },

  addCustomFieldOption: async (fieldId: string, label: string) => {
    const { board, repository } = get();
    const trimmed = label.trim();
    if (!board || !trimmed) return;

    const customFields = (board.customFields ?? []).map((f) =>
      f.id === fieldId ? { ...f, options: [...(f.options ?? []), { id: uuidv4(), label: trimmed }] } : f
    );
    set({
      board: { ...board, customFields },
      boards: get().boards.map((b) => (b.id === board.id ? { ...b, customFields } : b)),
    });
    await repository.updateBoard(board.id, { customFields });
  },

  removeCustomFieldOption: async (fieldId: string, optionId: string) => {
    const { board, repository } = get();
    if (!board) return;

    const customFields = (board.customFields ?? []).map((f) =>
      f.id === fieldId ? { ...f, options: (f.options ?? []).filter((o) => o.id !== optionId) } : f
    );
    set({
      board: { ...board, customFields },
      boards: get().boards.map((b) => (b.id === board.id ? { ...b, customFields } : b)),
    });
    await repository.updateBoard(board.id, { customFields });

    // Los valores que apuntaban a la opción quitada quedan huérfanos: se limpian.
    await repository.clearCustomFieldValues(board.id, fieldId, optionId);
    set({ cards: dropCustomFieldValues(get().cards, fieldId, optionId) });
  },

  // --- Etiquetas (ilimitadas) ---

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

  deleteLabel: async (labelId) => {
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
