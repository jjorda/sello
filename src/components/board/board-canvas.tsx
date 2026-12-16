'use client';

import { useEffect, useState, useRef, useMemo } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { Plus, X, Loader2 } from 'lucide-react';
import type { Card, List } from '@/types/kanban';
import { useBoardStore } from '@/store/use-board-store';
import { assetIdFromBackground, cacheAssetUrl, getCachedAssetUrl } from '@/lib/asset-urls';
import { BoardHeader } from './board-header';
import { BoardList } from './board-list';
import { CardItem } from './card-item';
import { CardDetailModal } from './card-detail-modal';

export function BoardCanvas() {
  const board = useBoardStore((s) => s.board);
  const lists = useBoardStore((s) => s.lists);
  const cards = useBoardStore((s) => s.cards);
  const isLoading = useBoardStore((s) => s.isLoading);
  const initBoards = useBoardStore((s) => s.initBoards);
  const repository = useBoardStore((s) => s.repository);
  const addList = useBoardStore((s) => s.addList);
  const setListsOrder = useBoardStore((s) => s.setListsOrder);
  const setCardsOrder = useBoardStore((s) => s.setCardsOrder);

  const [isAddingList, setIsAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Estado activo durante Drag & Drop
  const [activeList, setActiveList] = useState<List | null>(null);
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [draftCards, setDraftCards] = useState<Card[] | null>(null);
  const originListIdRef = useRef<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // Permite hacer clic limpio para abrir el modal sin disparar drag accidental
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    initBoards();
  }, [initBoards]);

  // Resuelve el fondo activo: 'image:<assetId>' pide el Blob local y crea una object
  // URL cacheada solo en cliente; color/gradiente se aplican tal cual. Nunca next/image
  // ni URLs remotas: el modo invitado es 100% local.
  const assetId = assetIdFromBackground(board?.background ?? '');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [syncedAssetId, setSyncedAssetId] = useState<string | null>(assetId);
  if (syncedAssetId !== assetId) {
    setSyncedAssetId(assetId);
    setImageUrl(null);
  }

  useEffect(() => {
    if (!assetId) return;
    let cancelled = false;
    const load = async () => {
      let url = getCachedAssetUrl(assetId);
      if (!url) {
        const asset = await repository.getAsset(assetId);
        if (cancelled) return;
        if (!asset) {
          setImageUrl(null);
          return;
        }
        url = cacheAssetUrl(assetId, asset.blob);
      }
      if (cancelled) return;
      setImageUrl(url);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [assetId, repository]);

  const backgroundStyle: React.CSSProperties =
    assetId && imageUrl
      ? {
          backgroundImage: `url("${imageUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : assetId
        ? { background: '#0f172a' }
        : { background: board?.background ?? '#0f172a' };

  useEffect(() => {
    if (isAddingList) {
      inputRef.current?.focus();
    }
  }, [isAddingList]);

  const currentCards = draftCards ?? cards;
  const listIds = useMemo(() => lists.map((l) => l.id), [lists]);

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    await addList(newListTitle);
    setNewListTitle('');
    inputRef.current?.focus();
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const type = active.data.current?.type;

    if (type === 'List') {
      setActiveList(active.data.current?.list as List);
      return;
    }

    if (type === 'Card') {
      const card = active.data.current?.card as Card;
      setActiveCard(card);
      originListIdRef.current = card.listId;
      setDraftCards([...cards].sort((a, b) => a.position - b.position));
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || !draftCards) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const activeType = active.data.current?.type;
    const overType = over.data.current?.type;

    if (activeType !== 'Card') return;

    setDraftCards((prev) => {
      if (!prev) return prev;
      const activeIndex = prev.findIndex((c) => c.id === activeId);
      if (activeIndex === -1) return prev;

      const movingCard = prev[activeIndex];

      // Caso 1: Arrastrando sobre otra tarjeta
      if (overType === 'Card') {
        const overIndex = prev.findIndex((c) => c.id === overId);
        if (overIndex === -1) return prev;

        const targetCard = prev[overIndex];
        const updated = [...prev];
        updated[activeIndex] = { ...movingCard, listId: targetCard.listId };
        return arrayMove(updated, activeIndex, overIndex);
      }

      // Caso 2: Arrastrando sobre el contenedor de una lista (ej. lista vacía)
      if (overType === 'List') {
        if (movingCard.listId === overId) return prev;
        const updated = [...prev];
        updated[activeIndex] = { ...movingCard, listId: overId };
        return arrayMove(updated, activeIndex, updated.length - 1);
      }

      return prev;
    });
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    const activeType = active.data.current?.type;

    // Reordenamiento de listas
    if (activeType === 'List') {
      setActiveList(null);
      if (!over || active.id === over.id) return;

      const oldIndex = lists.findIndex((l) => l.id === active.id);
      const newIndex = lists.findIndex((l) => l.id === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        const reordered = arrayMove(lists, oldIndex, newIndex);
        await setListsOrder(reordered);
      }
      return;
    }

    // Reordenamiento / movimiento de tarjetas
    if (activeType === 'Card') {
      const finalCards = draftCards;
      const originListId = originListIdRef.current;

      setActiveCard(null);
      setDraftCards(null);
      originListIdRef.current = null;

      if (!finalCards || !originListId) return;

      const movedCard = finalCards.find((c) => c.id === String(active.id));
      const changedLists = movedCard ? [originListId, movedCard.listId] : [originListId];
      await setCardsOrder(finalCards, changedLists);
    }
  };

  if (isLoading || !board) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-900 text-white">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
          <span>Abriendo bóveda local de Sello...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={backgroundStyle}
    >
      <BoardHeader />

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <main className="flex flex-1 items-start gap-4 overflow-x-auto overflow-y-hidden p-4">
          <SortableContext items={listIds} strategy={horizontalListSortingStrategy}>
            {lists.map((list) => {
              const listCards = currentCards
                .filter((c) => c.listId === list.id)
                .sort((a, b) => (draftCards ? 0 : a.position - b.position));

              return <BoardList key={list.id} list={list} cards={listCards} />;
            })}
          </SortableContext>

          {/* Botón / Formulario para añadir otra lista */}
          <div className="w-72 shrink-0">
            {isAddingList ? (
              <form
                onSubmit={handleCreateList}
                className="rounded-xl bg-slate-100 p-2.5 shadow-md dark:bg-slate-900"
              >
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Título de la lista..."
                  value={newListTitle}
                  onChange={(e) => setNewListTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setIsAddingList(false);
                      setNewListTitle('');
                    }
                  }}
                  className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="submit"
                    className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                  >
                    Añadir lista
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingList(false);
                      setNewListTitle('');
                    }}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setIsAddingList(true)}
                className="flex w-full items-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-white/25"
              >
                <Plus className="h-4 w-4" />
                <span>Añadir otra lista</span>
              </button>
            )}
          </div>
        </main>

        <DragOverlay>
          {activeList && (
            <BoardList
              list={activeList}
              cards={currentCards.filter((c) => c.listId === activeList.id)}
              isOverlay
            />
          )}
          {activeCard && <CardItem card={activeCard} isOverlay />}
        </DragOverlay>
      </DndContext>

      <CardDetailModal />
    </div>
  );
}