'use client';

import { useRef, useState } from 'react';
import {
  AlignLeft,
  CalendarDays,
  Check,
  Download,
  Image as ImageIcon,
  ListChecks,
  Paperclip,
  Plus,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { CardAttachment, CustomFieldDef } from '@/types/kanban';
import { useBoardStore } from '@/store/use-board-store';
import { useAssetUrl } from '@/lib/use-asset-url';
import { dueStatus, formatDueDate } from '@/lib/card-badges';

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

const FIELD_TYPE_LABELS: Record<CustomFieldDef['type'], string> = {
  text: 'Texto',
  number: 'Número',
  select: 'Lista',
  date: 'Fecha',
};

const inputClass =
  'w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white';

// Portada grande del modal: Blob local resuelto con el hook compartido y
// pintado con CSS plano (nunca next/image ni URLs remotas).
function ModalCoverImage({ assetId }: { assetId: string }) {
  const url = useAssetUrl(assetId);
  return (
    <div
      className="mb-4 h-36 w-full rounded-xl bg-slate-200 dark:bg-slate-800"
      style={
        url
          ? { backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
          : undefined
      }
    />
  );
}

// Miniatura de adjunto: imagen si el mime lo es, icono si no.
function AttachmentThumb({ attachment }: { attachment: CardAttachment }) {
  const url = useAssetUrl(attachment.mimeType.startsWith('image/') ? attachment.assetId : null);
  if (attachment.mimeType.startsWith('image/') && url) {
    return (
      <div
        className="h-9 w-9 shrink-0 rounded-md bg-slate-200 dark:bg-slate-800"
        style={{ backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }}
      />
    );
  }
  return <Paperclip className="h-4 w-4 shrink-0 text-slate-400" />;
}

const sectionTitleClass =
  'mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500';

export function CardDetailModal() {
  const selectedCardId = useBoardStore((s) => s.selectedCardId);
  const setSelectedCardId = useBoardStore((s) => s.setSelectedCardId);
  const cards = useBoardStore((s) => s.cards);
  const lists = useBoardStore((s) => s.lists);
  const labels = useBoardStore((s) => s.labels);
  const board = useBoardStore((s) => s.board);
  const repository = useBoardStore((s) => s.repository);
  const updateCard = useBoardStore((s) => s.updateCard);
  const deleteCard = useBoardStore((s) => s.deleteCard);
  const addLabel = useBoardStore((s) => s.addLabel);
  const deleteLabel = useBoardStore((s) => s.deleteLabel);

  // Tarjetas pro (Fase 3)
  const setCardCover = useBoardStore((s) => s.setCardCover);
  const setCardCoverImage = useBoardStore((s) => s.setCardCoverImage);
  const removeCardCover = useBoardStore((s) => s.removeCardCover);
  const addCardAttachment = useBoardStore((s) => s.addCardAttachment);
  const removeCardAttachment = useBoardStore((s) => s.removeCardAttachment);
  const addChecklist = useBoardStore((s) => s.addChecklist);
  const removeChecklist = useBoardStore((s) => s.removeChecklist);
  const addChecklistItem = useBoardStore((s) => s.addChecklistItem);
  const toggleChecklistItem = useBoardStore((s) => s.toggleChecklistItem);
  const removeChecklistItem = useBoardStore((s) => s.removeChecklistItem);
  const convertChecklistItemToCard = useBoardStore((s) => s.convertChecklistItemToCard);
  const setCardDueDate = useBoardStore((s) => s.setCardDueDate);
  const toggleCardDueComplete = useBoardStore((s) => s.toggleCardDueComplete);
  const setCustomFieldValue = useBoardStore((s) => s.setCustomFieldValue);
  const addCustomField = useBoardStore((s) => s.addCustomField);
  const updateCustomField = useBoardStore((s) => s.updateCustomField);
  const removeCustomField = useBoardStore((s) => s.removeCustomField);
  const addCustomFieldOption = useBoardStore((s) => s.addCustomFieldOption);
  const removeCustomFieldOption = useBoardStore((s) => s.removeCustomFieldOption);

  const card = cards.find((c) => c.id === selectedCardId);

  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [lastSyncedId, setLastSyncedId] = useState<string | null>(null);

  // Estado creación de etiqueta
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(PRESET_COLORS[5]);

  // Inputs de creación (borradores solo de texto pendiente de enviar, no de
  // datos de la tarjeta: cada acción persiste al instante).
  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [newItemText, setNewItemText] = useState<Record<string, string>>({});
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState<CustomFieldDef['type']>('text');
  const [isFieldTypeMenuOpen, setIsFieldTypeMenuOpen] = useState(false);
  const [optionDrafts, setOptionDrafts] = useState<Record<string, string>>({});
  const [openSelectField, setOpenSelectField] = useState<string | null>(null);

  const coverImageInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  if (!card) return null;

  // Sincronizar estado local al cambiar de tarjeta sin useEffect
  if (card.id !== lastSyncedId) {
    setLastSyncedId(card.id);
    setTitle(card.title);
    setDescription(card.description);
    setNewItemText({});
    setOptionDrafts({});
    setOpenSelectField(null);
    setIsFieldTypeMenuOpen(false);
  }

  const list = lists.find((l) => l.id === card.listId);
  const customFields = board?.customFields ?? [];
  const values = card.customFieldValues ?? {};
  const dueState = dueStatus(card);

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

  const handleCoverImage = async (file: File | undefined) => {
    if (coverImageInputRef.current) coverImageInputRef.current.value = '';
    if (!file) return;
    await setCardCoverImage(card.id, file);
  };

  const handleAddAttachments = async (files: FileList | null) => {
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      await addCardAttachment(card.id, file);
    }
  };

  // Descarga con object URL efímero creado desde el Blob y revocado tras el
  // clic: nunca el URL cacheado del helper, que otras portadas siguen usando.
  const handleDownloadAttachment = async (attachmentId: string) => {
    const attachment = card.attachments.find((a) => a.id === attachmentId);
    if (!attachment) return;
    const asset = await repository.getAsset(attachment.assetId);
    if (!asset) return;
    const url = URL.createObjectURL(asset.blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = attachment.fileName || asset.fileName || 'adjunto';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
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
          {/* Columna izquierda: portada, descripción, checklists, vencimiento,
              adjuntos y valores de campos personalizados */}
          <div className="space-y-5 md:col-span-2">
            {card.cover?.type === 'image' && <ModalCoverImage assetId={card.cover.assetId} />}
            {card.cover?.type === 'color' && (
              <div
                className="h-20 w-full rounded-xl"
                style={{ backgroundColor: card.cover.color }}
              />
            )}

            <div>
              <label className={sectionTitleClass}>
                <AlignLeft className="h-4 w-4 text-slate-500" />
                <span>Descripción</span>
              </label>
              <textarea
                rows={5}
                placeholder="Añade una descripción más detallada, notas técnicas o enlaces..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={handleSaveDescription}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-800 outline-none transition focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100"
              />
            </div>

            {/* Checklists */}
            <div>
              <h3 className={sectionTitleClass}>
                <ListChecks className="h-4 w-4 text-slate-500" />
                <span>Checklists</span>
              </h3>

              <div className="space-y-4">
                {(card.checklists ?? []).map((checklist) => {
                  const done = checklist.items.filter((i) => i.done).length;
                  const total = checklist.items.length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  return (
                    <div
                      key={checklist.id}
                      className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"
                    >
                      <div className="mb-1.5 flex items-center gap-2">
                        <p className="flex-1 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {checklist.title}
                        </p>
                        <span className="text-[11px] text-slate-500">{done}/{total}</span>
                        <button
                          type="button"
                          onClick={() => void removeChecklist(card.id, checklist.id)}
                          className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                          title="Eliminar checklist"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <ul className="mb-2 space-y-1">
                        {checklist.items.map((item) => (
                          <li key={item.id} className="group flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void toggleChecklistItem(card.id, checklist.id, item.id)}
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                                item.done
                                  ? 'border-emerald-500 bg-emerald-500 text-white'
                                  : 'border-slate-300 hover:border-emerald-500 dark:border-slate-600'
                              }`}
                              title={item.done ? 'Marcar como pendiente' : 'Marcar como hecho'}
                            >
                              {item.done && <Check className="h-2.5 w-2.5" />}
                            </button>
                            <span
                              className={`flex-1 truncate text-xs ${
                                item.done
                                  ? 'text-slate-400 line-through dark:text-slate-500'
                                  : 'text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {item.text}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void convertChecklistItemToCard(card.id, checklist.id, item.id)
                              }
                              className="rounded p-1 text-slate-400 opacity-0 transition hover:bg-sky-50 hover:text-sky-600 group-hover:opacity-100 dark:hover:bg-sky-950/50"
                              title="Convertir en tarjeta de la misma lista"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeChecklistItem(card.id, checklist.id, item.id)}
                              className="rounded p-1 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:hover:bg-red-950/50"
                              title="Eliminar ítem"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const text = (newItemText[checklist.id] ?? '').trim();
                          if (!text) return;
                          void addChecklistItem(card.id, checklist.id, text);
                          setNewItemText({ ...newItemText, [checklist.id]: '' });
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          placeholder="Añadir un ítem..."
                          value={newItemText[checklist.id] ?? ''}
                          onChange={(e) =>
                            setNewItemText({ ...newItemText, [checklist.id]: e.target.value })
                          }
                          className={inputClass}
                        />
                        <button
                          type="submit"
                          className="shrink-0 rounded-md bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
                        >
                          Añadir
                        </button>
                      </form>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = newChecklistTitle.trim();
                  if (!text) return;
                  void addChecklist(card.id, text);
                  setNewChecklistTitle('');
                }}
                className="mt-3 flex items-center gap-1.5"
              >
                <input
                  type="text"
                  placeholder="Nueva checklist (título)..."
                  value={newChecklistTitle}
                  onChange={(e) => setNewChecklistTitle(e.target.value)}
                  className={inputClass}
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-md bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
                >
                  Crear
                </button>
              </form>
            </div>

            {/* Fecha de vencimiento */}
            <div>
              <h3 className={sectionTitleClass}>
                <CalendarDays className="h-4 w-4 text-slate-500" />
                <span>Vencimiento</span>
                {dueState && card.dueDate && (
                  <span
                    className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal ${
                      dueState === 'complete'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : dueState === 'overdue'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                    }`}
                  >
                    {formatDueDate(card.dueDate)}
                  </span>
                )}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={card.dueDate ? new Date(card.dueDate).toISOString().slice(0, 10) : ''}
                  onChange={(e) => {
                    const iso = e.target.value
                      ? new Date(`${e.target.value}T23:59:59.999`).toISOString()
                      : null;
                    void setCardDueDate(card.id, iso);
                  }}
                  className={inputClass + ' max-w-44'}
                />
                {card.dueDate && (
                  <>
                    <button
                      type="button"
                      onClick={() => void toggleCardDueComplete(card.id)}
                      className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        card.dueComplete
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                      }`}
                    >
                      {card.dueComplete ? 'Completada' : 'Marcar completada'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void setCardDueDate(card.id, null)}
                      className="rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Quitar fecha
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Adjuntos */}
            <div>
              <h3 className={sectionTitleClass}>
                <Paperclip className="h-4 w-4 text-slate-500" />
                <span>Adjuntos</span>
              </h3>

              <input
                ref={attachmentInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => void handleAddAttachments(e.target.files)}
              />
              <button
                type="button"
                onClick={() => attachmentInputRef.current?.click()}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Los archivos se guardan como Blobs locales en IndexedDB, sin subir a ninguna red"
              >
                Añadir adjuntos de este equipo...
              </button>

              {(card.attachments?.length ?? 0) > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {card.attachments.map((attachment) => (
                    <li
                      key={attachment.id}
                      className="group flex items-center gap-2 rounded-lg border border-slate-200 p-1.5 dark:border-slate-800"
                    >
                      <AttachmentThumb attachment={attachment} />
                      <span className="flex-1 truncate text-xs text-slate-700 dark:text-slate-200">
                        {attachment.fileName}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDownloadAttachment(attachment.id)}
                        className="rounded p-1 text-slate-400 transition hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-950/50"
                        title="Descargar copia local"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeCardAttachment(card.id, attachment.id)}
                        className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                        title="Quitar adjunto"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Valores de campos personalizados de esta tarjeta */}
            {customFields.length > 0 && (
              <div>
                <h3 className={sectionTitleClass}>
                  <SlidersHorizontal className="h-4 w-4 text-slate-500" />
                  <span>Campos personalizados</span>
                </h3>

                <div className="space-y-2">
                  {customFields.map((field) => {
                    const rawValue = values[field.id];
                    const valueKey = `${card.id}|${field.id}|${String(rawValue ?? '')}`;

                    return (
                      <div key={field.id} className="flex items-center gap-2">
                        <span className="w-28 shrink-0 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                          {field.name}
                        </span>

                        {field.type === 'text' && (
                          <input
                            key={valueKey}
                            type="text"
                            defaultValue={rawValue === undefined ? '' : String(rawValue)}
                            placeholder="Sin valor"
                            onBlur={(e) => {
                              const text = e.target.value.trim();
                              void setCustomFieldValue(card.id, field.id, text === '' ? null : text);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className={inputClass}
                          />
                        )}

                        {field.type === 'number' && (
                          <input
                            key={valueKey}
                            type="number"
                            defaultValue={rawValue === undefined ? '' : String(rawValue)}
                            placeholder="Sin valor"
                            onBlur={(e) => {
                              const raw = e.target.value.trim();
                              const parsed = raw === '' ? null : Number(raw);
                              void setCustomFieldValue(
                                card.id,
                                field.id,
                                parsed !== null && Number.isNaN(parsed) ? null : parsed
                              );
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className={inputClass}
                          />
                        )}

                        {field.type === 'date' && (
                          <input
                            key={valueKey}
                            type="date"
                            defaultValue={typeof rawValue === 'string' ? rawValue : ''}
                            onChange={(e) =>
                              void setCustomFieldValue(
                                card.id,
                                field.id,
                                e.target.value === '' ? null : e.target.value
                              )
                            }
                            className={inputClass + ' max-w-44'}
                          />
                        )}

                        {field.type === 'select' && (
                          <div className="relative flex-1">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenSelectField((prev) => (prev === field.id ? null : field.id))
                              }
                              className={inputClass + ' text-left'}
                            >
                              {(field.options ?? []).find((o) => o.id === rawValue)?.label ??
                                'Sin valor'}
                            </button>

                            {openSelectField === field.id && (
                              <>
                                <button
                                  type="button"
                                  aria-label="Cerrar menú"
                                  className="fixed inset-0 z-40 cursor-default"
                                  onClick={() => setOpenSelectField(null)}
                                />
                                <div className="absolute right-0 top-9 z-50 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800">
                                  {rawValue !== undefined && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenSelectField(null);
                                        void setCustomFieldValue(card.id, field.id, null);
                                      }}
                                      className="w-full rounded px-2 py-1 text-left text-xs text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                                    >
                                      Sin valor
                                    </button>
                                  )}
                                  {(field.options ?? []).map((option) => (
                                    <button
                                      key={option.id}
                                      type="button"
                                      onClick={() => {
                                        setOpenSelectField(null);
                                        void setCustomFieldValue(card.id, field.id, option.id);
                                      }}
                                      className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700 ${
                                        option.id === rawValue ? 'font-semibold' : ''
                                      }`}
                                    >
                                      <span className="truncate">{option.label}</span>
                                      {option.id === rawValue && (
                                        <Check className="h-3 w-3 shrink-0 text-emerald-500" />
                                      )}
                                    </button>
                                  ))}
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Columna derecha: etiquetas, portada, gestor de definiciones y acciones */}
          <div className="space-y-5">
            <div>
              <h3 className={sectionTitleClass}>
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

            {/* Portada */}
            <div>
              <h3 className={sectionTitleClass}>
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Portada</span>
              </h3>

              <div className="mb-2 flex flex-wrap gap-1.5">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => void setCardCover(card.id, color)}
                    style={{ backgroundColor: color }}
                    className={`h-6 w-6 rounded-md border transition hover:scale-110 ${
                      card.cover?.type === 'color' && card.cover.color === color
                        ? 'border-sky-500 ring-2 ring-sky-500/40'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                    title={color}
                  />
                ))}
              </div>

              <input
                ref={coverImageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleCoverImage(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => coverImageInputRef.current?.click()}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="La imagen se guarda como Blob local en IndexedDB, sin subir a ninguna red"
              >
                Imagen de este equipo...
              </button>

              {card.cover && (
                <button
                  type="button"
                  onClick={() => void removeCardCover(card.id)}
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Quitar portada
                </button>
              )}
            </div>

            {/* Gestor de definiciones de campos personalizados del tablero */}
            <div>
              <h3 className={sectionTitleClass}>
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Campos del tablero</span>
              </h3>

              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {customFields.map((field) => (
                  <div
                    key={field.id}
                    className="group rounded-lg border border-slate-200 p-2 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        key={`${field.id}|${field.name}`}
                        type="text"
                        defaultValue={field.name}
                        onBlur={(e) => {
                          const text = e.target.value.trim();
                          if (text && text !== field.name) {
                            void updateCustomField(field.id, { name: text });
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                        }}
                        className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-medium text-slate-700 outline-none hover:border-slate-200 focus:border-sky-500 dark:text-slate-200 dark:hover:border-slate-700"
                      />
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {FIELD_TYPE_LABELS[field.type]}
                      </span>
                      <button
                        type="button"
                        onClick={() => void removeCustomField(field.id)}
                        className="shrink-0 rounded p-1 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:hover:bg-red-950/50"
                        title="Eliminar campo (limpia su valor en todas las tarjetas)"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {field.type === 'select' && (
                      <div className="mt-1.5 space-y-1">
                        {(field.options ?? []).map((option) => (
                          <div
                            key={option.id}
                            className="flex items-center justify-between rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800"
                          >
                            <span className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                              {option.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => void removeCustomFieldOption(field.id, option.id)}
                              className="rounded p-0.5 text-slate-400 transition hover:text-red-600"
                              title="Quitar opción"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const label = (optionDrafts[field.id] ?? '').trim();
                            if (!label) return;
                            void addCustomFieldOption(field.id, label);
                            setOptionDrafts({ ...optionDrafts, [field.id]: '' });
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            placeholder="Nueva opción..."
                            value={optionDrafts[field.id] ?? ''}
                            onChange={(e) =>
                              setOptionDrafts({ ...optionDrafts, [field.id]: e.target.value })
                            }
                            className={inputClass}
                          />
                          <button
                            type="submit"
                            className="shrink-0 rounded bg-slate-900 px-1.5 py-1 text-[10px] font-semibold text-white dark:bg-sky-600"
                          >
                            +
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = newFieldName.trim();
                  if (!name) return;
                  void addCustomField(name, newFieldType);
                  setNewFieldName('');
                  setIsFieldTypeMenuOpen(false);
                }}
                className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <p className="mb-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Nuevo campo
                </p>
                <input
                  type="text"
                  placeholder="Nombre del campo..."
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                  className="mb-2 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />

                {/* Menú manual de tipo, mismo patrón que board-header */}
                <div className="relative mb-2">
                  <button
                    type="button"
                    onClick={() => setIsFieldTypeMenuOpen((v) => !v)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Tipo: {FIELD_TYPE_LABELS[newFieldType]}
                  </button>
                  {isFieldTypeMenuOpen && (
                    <>
                      <button
                        type="button"
                        aria-label="Cerrar menú"
                        className="fixed inset-0 z-40 cursor-default"
                        onClick={() => setIsFieldTypeMenuOpen(false)}
                      />
                      <div className="absolute left-0 top-9 z-50 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800">
                        {(Object.keys(FIELD_TYPE_LABELS) as CustomFieldDef['type'][]).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => {
                              setNewFieldType(type);
                              setIsFieldTypeMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700 ${
                              newFieldType === type ? 'font-semibold' : ''
                            }`}
                          >
                            <span>{FIELD_TYPE_LABELS[type]}</span>
                            {newFieldType === type && <Check className="h-3 w-3 text-emerald-500" />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Crear campo</span>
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
