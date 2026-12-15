'use client';

import { useState } from 'react';
import { AlignLeft, Check, Plus, Tag, Trash2, X } from 'lucide-react';
import { useBoardStore } from '@/store/use-board-store';

const PRESET_COLORS = [
  '#ef4444', // Rojo
  '#f97316', // Naranja
  '#eab308', // Amarillo
  '#22c55e', // Verde
  '#14b8a6', // Turquesa
  '#3b82f6', // Azul
  '#6366f1', // Índigo
  '#a855f7', // Morado
  '#ec4899', // Rosa
  '#64748b', // Gris pizarra
];

export function CardDetailModal() {
  const selectedCardId = useBoardStore((s) => s.selectedCardId);
  const setSelectedCardId = useBoardStore((s) => s.setSelectedCardId);
  const cards = useBoardStore((s) => s.cards);
  const lists = useBoardStore((s) => s.lists);
  const labels = useBoardStore((s) => s.labels);
  const updateCard = useBoardStore((s) => s.updateCard);
  const deleteCard = useBoardStore((s) => s.deleteCard);
  const addLabel = useBoardStore((s) => s.addLabel);
  const deleteLabel = useBoardStore((s) => s.deleteLabel);

  const card = cards.find((c) => c.id === selectedCardId);

  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [lastSyncedId, setLastSyncedId] = useState<string | null>(null);

  // Estado creación de etiqueta
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(PRESET_COLORS[5]);

  if (!card) return null;

  // Sincronizar estado local al cambiar de tarjeta sin useEffect
  if (card.id !== lastSyncedId) {
    setLastSyncedId(card.id);
    setTitle(card.title);
    setDescription(card.description);
  }

  const list = lists.find((l) => l.id === card.listId);

  const handleSaveTitle = async () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== card.title) {
      await updateCard(card.id, { title: trimmed });
    } else {
      setTitle(card.title);
    }
  };

  const handleSaveDescription = async () => {
    if (description !== card.description) {
      await updateCard(card.id, { description });
    }
  };

  const toggleLabel = async (labelId: string) => {
    const exists = card.labelIds.includes(labelId);
    const nextLabelIds = exists
      ? card.labelIds.filter((id) => id !== labelId)
      : [...card.labelIds, labelId];
    await updateCard(card.id, { labelIds: nextLabelIds });
  };

  const handleCreateLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    const created = await addLabel(newLabelName, newLabelColor);
    if (created) {
      await updateCard(card.id, { labelIds: [...card.labelIds, created.id] });
      setNewLabelName('');
    }
  };

  return (
    <div
      onClick={() => setSelectedCardId(null)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Cabecera del Modal */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex-1">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              className="w-full rounded-md bg-transparent px-1.5 py-1 text-lg font-bold text-slate-900 outline-none focus:bg-slate-100 focus:ring-2 focus:ring-sky-500 dark:text-white dark:focus:bg-slate-800"
            />
            <p className="mt-0.5 px-1.5 text-xs text-slate-500">
              En la lista <span className="font-semibold text-slate-700 dark:text-slate-300">{list?.title}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSelectedCardId(null)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo scrollable */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-6 md:grid-cols-3">
          {/* Columna izquierda: Descripción */}
          <div className="space-y-4 md:col-span-2">
            <div>
              <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                <AlignLeft className="h-4 w-4 text-slate-500" />
                <span>Descripción</span>
              </label>
              <textarea
                rows={7}
                placeholder="Añade una descripción más detallada, notas técnicas o enlaces..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={handleSaveDescription}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-800 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Columna derecha: Etiquetas ilimitadas y acciones */}
          <div className="space-y-5">
            <div>
              <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Tag className="h-3.5 w-3.5" />
                <span>Etiquetas (ilimitadas)</span>
              </h3>

              {/* Lista de etiquetas del tablero */}
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {labels.map((label) => {
                  const isSelected = card.labelIds.includes(label.id);
                  return (
                    <div key={label.id} className="group flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleLabel(label.id)}
                        style={{ backgroundColor: label.color }}
                        className="flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-semibold text-white shadow-xs transition hover:opacity-90"
                      >
                        <span className="truncate">{label.name}</span>
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteLabel(label.id)}
                        className="rounded p-1 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                        title="Eliminar etiqueta del tablero"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Crear nueva etiqueta */}
              <form
                onSubmit={handleCreateLabel}
                className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <p className="mb-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Nueva etiqueta
                </p>
                <input
                  type="text"
                  placeholder="Nombre de etiqueta..."
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                  className="mb-2 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />

                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {PRESET_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewLabelColor(color)}
                      style={{ backgroundColor: color }}
                      className={`h-5 w-5 rounded-full transition ${
                        newLabelColor === color ? 'scale-110 ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={newLabelColor}
                    onChange={(e) => setNewLabelColor(e.target.value)}
                    className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                    title="Color personalizado"
                  />
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Crear y asignar</span>
                </button>
              </form>
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => deleteCard(card.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Eliminar tarjeta</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}