import type { Card } from '@/types/kanban';

// Helper puro (sin JSX ni estado) para los badges compactos de card-item y
// para que las vistas Tabla/Calendario de la fase siguiente reutilicen el
// mismo cálculo en vez de copiar JSX.

export type DueStatus = 'complete' | 'overdue' | 'soon' | 'upcoming';

const SOON_WINDOW_MS = 24 * 60 * 60 * 1000; // "próxima": vence en menos de un día

export function dueStatus(card: Card, now: Date = new Date()): DueStatus | null {
  if (!card.dueDate) return null;
  if (card.dueComplete) return 'complete';
  const due = new Date(card.dueDate).getTime();
  if (Number.isNaN(due)) return null;
  const current = now.getTime();
  if (current > due) return 'overdue';
  if (due - current <= SOON_WINDOW_MS) return 'soon';
  return 'upcoming';
}

export function checklistProgress(card: Card): { done: number; total: number } | null {
  const items = (card.checklists ?? []).flatMap((cl) => cl.items ?? []);
  if (items.length === 0) return null;
  const done = items.filter((i) => i.done).length;
  return { done, total: items.length };
}

// Conversión única entre el <input type="date"> nativo (yyyy-mm-dd local) y el
// ISO UTC que se persiste SIEMPRE en dueDate. Se fija al final del día local:
// la tarjeta no aparece vencida hasta que termine el día elegido.
export function dueDateFromInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const local = new Date(`${trimmed}T23:59:59.999`);
  if (Number.isNaN(local.getTime())) return null;
  return local.toISOString();
}

export function dueDateToInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Pintado local corto (ej: "16 dic") para badges; nunca compara cadenas.
export function formatDueDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
