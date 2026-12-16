'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlignLeft, CalendarDays, ListChecks, Paperclip, Trash2 } from 'lucide-react';
import type { Card } from '@/types/kanban';
import { useBoardStore } from '@/store/use-board-store';
import { useAssetUrl } from '@/lib/use-asset-url';
import {
  checklistProgress,
  dueStatus,
  formatDueDate,
  type DueStatus,
} from '@/lib/card-badges';

interface CardItemProps {
  card: Card;
  isOverlay?: boolean;
}

const DUE_BADGE_CLASS: Record<DueStatus, string> = {
  complete: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  overdue: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  soon: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  upcoming: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

// Portada de imagen: resuelve el Blob local con el hook compartido y lo pinta
// con CSS plano (nunca next/image ni URLs remotas).
function CardCoverImage({ assetId }: { assetId: string }) {
  const url = useAssetUrl(assetId);
  return (
    <div
      className="mb-2 h-20 w-full rounded-md bg-slate-200 dark:bg-slate-800"
      style={
        url
          ? { backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
          : undefined
      }
    />
  );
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
  const progress = checklistProgress(card);
  const status = dueStatus(card);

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
      {/* Franja de portada */}
      {card.cover?.type === 'color' && (
        <div
          className="mb-2 h-9 w-full rounded-md"
          style={{ backgroundColor: card.cover.color }}
        />
      )}
      {card.cover?.type === 'image' && <CardCoverImage assetId={card.cover.assetId} />}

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

      {/* Badges compactos: descripción, checklist, adjuntos y vencimiento */}
      {(card.description.trim().length > 0 || progress || (card.attachments?.length ?? 0) > 0 || status) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          {card.description.trim().length > 0 && <AlignLeft className="h-3.5 w-3.5" />}

          {progress && (
            <span
              className="inline-flex items-center gap-1"
              title={`Checklist: ${progress.done} de ${progress.total}`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span>{progress.done}/{progress.total}</span>
            </span>
          )}

          {(card.attachments?.length ?? 0) > 0 && (
            <span
              className="inline-flex items-center gap-1"
              title={`${card.attachments.length} adjunto(s)`}
            >
              <Paperclip className="h-3.5 w-3.5" />
              <span>{card.attachments.length}</span>
            </span>
          )}

          {status && card.dueDate && (
            <span
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${DUE_BADGE_CLASS[status]}`}
              title="Fecha de vencimiento"
            >
              <CalendarDays className="h-3 w-3" />
              <span>{formatDueDate(card.dueDate)}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
