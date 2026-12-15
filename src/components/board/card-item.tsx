'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlignLeft, Trash2 } from 'lucide-react';
import type { Card } from '@/types/kanban';
import { useBoardStore } from '@/store/use-board-store';

interface CardItemProps {
  card: Card;
  isOverlay?: boolean;
}

export function CardItem({ card, isOverlay = false }: CardItemProps) {
  const labels = useBoardStore((s) => s.labels);
  const deleteCard = useBoardStore((s) => s.deleteCard);
  const setSelectedCardId = useBoardStore((s) => s.setSelectedCardId);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: {
      type: 'Card',
      card,
    },
    disabled: isOverlay,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const cardLabels = labels.filter((l) => card.labelIds.includes(l.id));

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => {
        if (!isDragging) setSelectedCardId(card.id);
      }}
      className={`group relative cursor-grab rounded-lg border bg-white p-3 shadow-sm transition active:cursor-grabbing dark:bg-slate-900 ${
        isDragging
          ? 'border-sky-400/50 opacity-35'
          : isOverlay
          ? 'rotate-2 border-sky-500 shadow-xl ring-2 ring-sky-500/30'
          : 'border-slate-200/80 hover:border-sky-400 hover:shadow-md dark:border-slate-800'
      }`}
    >
      {/* Etiquetas de color */}
      {cardLabels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {cardLabels.map((label) => (
            <span
              key={label.id}
              style={{ backgroundColor: label.color }}
              className="inline-block rounded px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs"
            >
              {label.name}
            </span>
          ))}
        </div>
      )}

      {/* Título y acción rápida */}
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">
          {card.title}
        </p>

        {!isOverlay && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              deleteCard(card.id);
            }}
            className="shrink-0 rounded p-1 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:hover:bg-red-950/50"
            title="Eliminar tarjeta"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Indicador de descripción */}
      {card.description.trim().length > 0 && (
        <div className="mt-2 flex items-center gap-2 text-slate-400">
          <AlignLeft className="h-3.5 w-3.5" />
        </div>
      )}
    </div>
  );
}