export interface Label {
  id: string;
  boardId: string;
  name: string;
  color: string; // Hex o clase Tailwind controlada (ej: '#ef4444')
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Checklist {
  id: string;
  title: string;
  items: ChecklistItem[];
}

export type CardCover =
  | { type: 'color'; color: string }
  | { type: 'image'; assetId: string };

// Metadato de lista para pintar el adjunto sin leer el Blob: el Asset es la
// fuente de verdad del archivo; borrar el adjunto SIEMPRE borra también el asset.
export interface CardAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  assetId: string;
}

export interface CustomFieldOption {
  id: string;
  label: string;
}

export interface CustomFieldDef {
  id: string;
  name: string;
  type: 'text' | 'number' | 'select' | 'date';
  // Solo para select: el valor de la tarjeta guarda el id de la opción
  // (mismo estilo que labelIds referencian Label.id), nunca su texto.
  options?: CustomFieldOption[];
}

export interface Card {
  id: string;
  boardId: string;
  listId: string;
  title: string;
  description: string;
  position: number; // Orden fraccional (ej: 1000, 2000, 1500)
  labelIds: string[]; // Etiquetas ilimitadas
  createdAt: string;
  updatedAt: string;
  // Fase 3 (tarjetas pro). Los repositorios normalizan tarjetas viejas con
  // estos defaults al leer y al crear, así la UI nunca ve undefined.
  checklists: Checklist[];
  dueDate: string | null; // SIEMPRE ISO UTC (toISOString()) o null
  dueComplete: boolean;
  cover: CardCover | null;
  attachments: CardAttachment[];
  // {[fieldId]: string | number}; para select guarda el id de opción.
  // Para date guarda 'yyyy-mm-dd' local tal cual (sin semántica horaria).
  customFieldValues: Record<string, string | number>;
}

export interface List {
  id: string;
  boardId: string;
  title: string;
  position: number;
  createdAt: string;
}

export interface Board {
  id: string;
  title: string;
  background: string; // Color hex, gradiente CSS o 'image:<assetId>' en Fase 2
  createdAt: string;
  updatedAt: string;
  customFields: CustomFieldDef[]; // Definiciones del tablero (Fase 3)
}

export interface BoardData {
  board: Board;
  lists: List[];
  cards: Card[];
  labels: Label[];
}

// Imagen guardada como Blob local en IndexedDB (fondo en Fase 2; portadas y
// adjuntos en fases posteriores). Nunca contiene una URL remota.
export interface Asset {
  id: string;
  boardId: string; // Tablero dueño: permite borrar en cascada y exportar/importar
  blob: Blob;
  mimeType: string; // Necesario para reconstruir el Blob al exportar/importar el zip
  fileName: string;
  createdAt: string;
}
