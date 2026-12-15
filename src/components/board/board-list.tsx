'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus, Trash2, X } from 'lucide-react';
import type { Card, List } from '@/types/kanban';
import { useBoardStore } from '@/store/use-board-store';
import { CardItem } from './card-item';

interface BoardListProps {
  list: List;
  cards: Card[];
  isOverlay?: boolean;
}

export function BoardList({ list, cards, isOverlay = false }: BoardListProps) {
  const updateListTitle = useBoardStore((s) => s.updateListTitle);
  const deleteList = useBoardStore((s) => s.deleteList);
  const addCard = useBoardStore((s) => s.addCard);

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [title, setTitle] = useState(list.title);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [isAddingCard, setIsAddingCard] = useState(false);
  const [newCardTitle, setNewCardTitle] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: list.id,
    data: {
      type: 'List',
      list,
    },
    disabled: isOverlay,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const cardIds = useMemo(() => cards.map((c) => c.id), [cards]);

  useEffect(() => {
    if (isEditingTitle) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [isEditingTitle]);

  useEffect(() => {
    if (isAddingCard) {
      textareaRef.current?.focus();
    }
  }, [isAddingCard]);

  const handleSaveTitle = async () => {
    setIsEditingTitle(false);
    if (title.trim() && title.trim() !== list.title) {
      await updateListTitle(list.id, title);
    } else {
      setTitle(list.title);
    }
  };

  const handleAddCard = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newCardTitle.trim()) return;
    await addCard(list.id, newCardTitle);
    setNewCardTitle('');
    textareaRef.current?.focus();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex max-h-full w-72 shrink-0 flex-col rounded-xl bg-slate-100/95 p-2.5 shadow-md backdrop-blur-sm dark:bg-slate-900/90 ${
        isDragging ? 'opacity-40 ring-2 ring-sky-400' : ''
      } ${isOverlay ? 'rotate-2 shadow-2xl ring-2 ring-sky-500' : ''}`}
    >
      {/* Cabecera de la lista con asa de arrastre */}
      <div className="mb-2 flex items-center justify-between gap-1 px-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-200/80 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800"
          title="Arrastrar lista"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        {isEditingTitle ? (
          <input
            ref={titleInputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleSaveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveTitle();
              if (e.key === 'Escape') {
                setTitle(list.title);
                setIsEditingTitle(false);
              }
            }}
            className="w-full rounded bg-white px-2 py-1 text-sm font-semibold text-slate-900 outline-none ring-2 ring-sky-500"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setTitle(list.title);
              setIsEditingTitle(true);
            }}
            className="flex flex-1 items-center gap-2 overflow-hidden rounded px-1.5 py-1 text-left text-sm font-semibold text-slate-800 hover:bg-slate-200/70 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <span className="truncate">{list.title}</span>
            <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
              {cards.length}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => deleteList(list.id)}
          className="rounded p-1.5 text-slate-400 transition hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950/60"
          title="Eliminar lista"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Contenedor scrollable de tarjetas */}
      <div className="flex min-h-[24px] flex-1 flex-col gap-2 overflow-y-auto px-0.5 py-1">
        <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <CardItem key={card.id} card={card} />
          ))}
        </SortableContext>
      </div>

      {/* Pie: añadir nueva tarjeta */}
      <div className="mt-2 pt-1">
        {isAddingCard ? (
          <form onSubmit={handleAddCard} className="space-y-2">
            <textarea
              ref={textareaRef}
              rows={2}
              placeholder="Introduce un título para esta tarjeta..."
              value={newCardTitle}
              onChange={(e) => setNewCardTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleAddCard();
                }
                if (e.key === 'Escape') {
                  setIsAddingCard(false);
                  setNewCardTitle('');
                }
              }}
              className="w-full resize-none rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 shadow-xs outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
              >
                Añadir tarjeta
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingCard(false);
                  setNewCardTitle('');
                }}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200/80"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setIsAddingCard(true)}
            className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-200/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            <span>Añadir una tarjeta</span>
          </button>
        )}
      </div>
    </div>
  );
}