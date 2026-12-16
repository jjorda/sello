export interface Label {
  id: string;
  boardId: string;
  name: string;
  color: string; // Hex o clase Tailwind controlada (ej: '#ef4444')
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