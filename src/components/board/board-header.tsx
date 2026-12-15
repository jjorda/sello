'use client';

import { useState, useRef, useEffect } from 'react';
import { HardDrive, Layers } from 'lucide-react';
import { useBoardStore } from '@/store/use-board-store';
import { SelloLogo } from '@/components/brand/sello-logo';


export function BoardHeader() {
  const board = useBoardStore((s) => s.board);
  const updateBoardTitle = useBoardStore((s) => s.updateBoardTitle);

  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(board?.title ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  if (!board) return null;

  const handleSave = async () => {
    setIsEditing(false);
    if (title.trim() && title.trim() !== board.title) {
      await updateBoardTitle(title);
    } else {
      setTitle(board.title);
    }
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-black/25 px-4 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-lg bg-white/10 px-2.5 py-1.5 text-white">
          <Layers className="h-4 w-4 text-sky-400" />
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
      </div>

      <div className="flex items-center gap-2">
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