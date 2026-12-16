'use client';

import { useState, useRef, useEffect } from 'react';
import { HardDrive, Columns3, Plus, Trash2, Image as ImageIcon } from 'lucide-react';
import { useBoardStore } from '@/store/use-board-store';
import { SelloLogo } from '@/components/brand/sello-logo';

const COLOR_PRESETS = ['#0f172a', '#1e293b', '#7f1d1d', '#14532d', '#1e3a8a', '#3b0764'];
const GRADIENT_PRESETS = [
  'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%)',
  'linear-gradient(135deg, #4c1d95 0%, #155e75 100%)',
  'linear-gradient(135deg, #7f1d1d 0%, #0f172a 100%)',
  'linear-gradient(135deg, #064e3b 0%, #0c4a6e 100%)',
];

export function BoardHeader() {
  const board = useBoardStore((s) => s.board);
  const boards = useBoardStore((s) => s.boards);
  const updateBoardTitle = useBoardStore((s) => s.updateBoardTitle);
  const selectBoard = useBoardStore((s) => s.selectBoard);
  const addBoard = useBoardStore((s) => s.addBoard);
  const removeBoard = useBoardStore((s) => s.removeBoard);
  const updateBoardBackground = useBoardStore((s) => s.updateBoardBackground);
  const setBoardBackgroundImage = useBoardStore((s) => s.setBoardBackgroundImage);

  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(board?.title ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  const [isBoardMenuOpen, setIsBoardMenuOpen] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState('');

  const [isBackgroundMenuOpen, setIsBackgroundMenuOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  // Resincroniza el input de renombrado cuando cambia el tablero activo o su
  // título, para que no quede texto del tablero anterior tras cambiar de tablero.
  // Ajuste de estado derivado en render (no en un efecto).
  const boardKey = board ? `${board.id}|${board.title}` : '';
  const [syncedBoardKey, setSyncedBoardKey] = useState(boardKey);
  if (syncedBoardKey !== boardKey) {
    setSyncedBoardKey(boardKey);
    setTitle(board?.title ?? '');
    setIsEditing(false);
  }

  if (!board) return null;

  const handleSave = async () => {
    setIsEditing(false);
    if (title.trim() && title.trim() !== board.title) {
      await updateBoardTitle(title);
    } else {
      setTitle(board.title);
    }
  };

  const handleCreateBoard = async () => {
    if (!newBoardTitle.trim()) return;
    await addBoard(newBoardTitle);
    setNewBoardTitle('');
    setIsBoardMenuOpen(false);
  };

  const handleRemoveBoard = async (boardId: string, boardTitle: string) => {
    const confirmed = window.confirm(
      `¿Eliminar el tablero "${boardTitle}"? Se borrarán sus listas, tarjetas, etiquetas y fondo. Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;
    await removeBoard(boardId);
    setIsBoardMenuOpen(false);
  };

  const handleBackgroundImage = async (file: File | undefined) => {
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (!file) return;
    await setBoardBackgroundImage(file);
    setIsBackgroundMenuOpen(false);
  };

  const menuButtonClass =
    'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium text-white/90 transition hover:bg-white/15';
  const panelClass =
    'absolute right-0 top-11 z-50 w-72 rounded-xl border border-white/10 bg-slate-900 p-3 text-sm text-white shadow-xl';

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-black/25 px-4 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-1.5 text-white">
          <SelloLogo size={16} />
          <span className="text-sm font-bold tracking-tight">Sello</span>
        </div>

        <span className="text-white/20">/</span>

        {isEditing ? (
          <input
            ref={inputRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleSave}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
              if (e.key === 'Escape') {
                setTitle(board.title);
                setIsEditing(false);
              }
            }}
            className="rounded bg-white/15 px-2.5 py-1 text-base font-semibold text-white outline-none ring-2 ring-sky-400"
          />
        ) : (
          <button
            onClick={() => {
              setTitle(board.title);
              setIsEditing(true);
            }}
            className="rounded px-2.5 py-1 text-base font-semibold text-white transition hover:bg-white/10"
            title="Haz clic para renombrar el tablero"
          >
            {board.title}
          </button>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsBoardMenuOpen((v) => !v);
              setIsBackgroundMenuOpen(false);
            }}
            className={menuButtonClass}
            title="Cambiar, crear o eliminar tableros"
          >
            <Columns3 className="h-4 w-4" />
            <span>Tableros ({boards.length})</span>
          </button>

          {isBoardMenuOpen && (
            <>
              <button
                type="button"
                aria-label="Cerrar menú"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setIsBoardMenuOpen(false)}
              />
              <div className={panelClass}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Tableros
                </p>
                <ul className="mb-3 max-h-64 space-y-1 overflow-y-auto">
                  {boards.map((b) => (
                    <li key={b.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsBoardMenuOpen(false);
                          void selectBoard(b.id);
                        }}
                        className={`flex-1 truncate rounded-md px-2.5 py-1.5 text-left text-sm transition hover:bg-white/10 ${
                          b.id === board.id ? 'bg-white/15 font-semibold text-white' : 'text-slate-200'
                        }`}
                        title={b.title}
                      >
                        {b.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveBoard(b.id, b.title)}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-500/20 hover:text-red-300"
                        title={`Eliminar "${b.title}"`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleCreateBoard();
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    placeholder="Nombre del nuevo tablero..."
                    value={newBoardTitle}
                    onChange={(e) => setNewBoardTitle(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-slate-800 px-2.5 py-1.5 text-sm text-white outline-none focus:border-sky-500"
                  />
                  <button
                    type="submit"
                    className="flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Crear
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsBackgroundMenuOpen((v) => !v);
              setIsBoardMenuOpen(false);
            }}
            className={menuButtonClass}
            title="Cambiar el fondo del tablero"
          >
            <ImageIcon className="h-4 w-4" />
            <span>Fondo</span>
          </button>

          {isBackgroundMenuOpen && (
            <>
              <button
                type="button"
                aria-label="Cerrar menú"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setIsBackgroundMenuOpen(false)}
              />
              <div className={panelClass}>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Colores
                </p>
                <div className="mb-3 flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        setIsBackgroundMenuOpen(false);
                        void updateBoardBackground(color);
                      }}
                      className={`h-7 w-7 rounded-md border transition hover:scale-110 ${
                        board.background === color ? 'border-sky-400' : 'border-white/20'
                      }`}
                      style={{ background: color }}
                      title={color}
                    />
                  ))}
                </div>

                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Degradados
                </p>
                <div className="mb-3 flex flex-wrap gap-2">
                  {GRADIENT_PRESETS.map((gradient) => (
                    <button
                      key={gradient}
                      type="button"
                      onClick={() => {
                        setIsBackgroundMenuOpen(false);
                        void updateBoardBackground(gradient);
                      }}
                      className={`h-7 w-14 rounded-md border transition hover:scale-105 ${
                        board.background === gradient ? 'border-sky-400' : 'border-white/20'
                      }`}
                      style={{ background: gradient }}
                      title="Degradado"
                    />
                  ))}
                </div>

                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Imagen local
                </p>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleBackgroundImage(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-full rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
                  title="La imagen se guarda como Blob local en IndexedDB, sin subir a ninguna red"
                >
                  Elegir imagen de este equipo...
                </button>
              </div>
            </>
          )}
        </div>

        <div
          className="flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300"
          title="Tus datos se guardan exclusivamente en la memoria IndexedDB de este navegador"
        >
          <HardDrive className="h-3.5 w-3.5" />
          <span>Modo Local</span>
        </div>
      </div>
    </header>
  );
}
