'use client';

import { useEffect, useState, useRef } from 'react';
import { Plus, X, Loader2 } from 'lucide-react';
import { useBoardStore } from '@/store/use-board-store';
import { BoardHeader } from './board-header';
import { BoardList } from './board-list';

export function BoardCanvas() {
  const board = useBoardStore((s) => s.board);
  const lists = useBoardStore((s) => s.lists);
  const cards = useBoardStore((s) => s.cards);
  const isLoading = useBoardStore((s) => s.isLoading);
  const initBoard = useBoardStore((s) => s.initBoard);
  const addList = useBoardStore((s) => s.addList);

  const [isAddingList, setIsAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    initBoard();
  }, [initBoard]);

  useEffect(() => {
    if (isAddingList) {
      inputRef.current?.focus();
    }
  }, [isAddingList]);

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    await addList(newListTitle);
    setNewListTitle('');
    inputRef.current?.focus();
  };

  if (isLoading || !board) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-900 text-white">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
          <span>Abriendo bóveda local de Sello...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{ background: board.background }}
    >
      <BoardHeader />

      {/* Área horizontal de listas */}
      <main className="flex flex-1 items-start gap-4 overflow-x-auto overflow-y-hidden p-4">
        {lists.map((list) => {
          const listCards = cards
            .filter((c) => c.listId === list.id)
            .sort((a, b) => a.position - b.position);

          return <BoardList key={list.id} list={list} cards={listCards} />;
        })}

        {/* Botón / Formulario para añadir otra lista */}
        <div className="w-72 shrink-0">
          {isAddingList ? (
            <form
              onSubmit={handleCreateList}
              className="rounded-xl bg-slate-100 p-2.5 shadow-md dark:bg-slate-900"
            >
              <input
                ref={inputRef}
                type="text"
                placeholder="Título de la lista..."
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsAddingList(false);
                    setNewListTitle('');
                  }
                }}
                className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                >
                  Añadir lista
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingList(false);
                    setNewListTitle('');
                  }}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingList(true)}
              className="flex w-full items-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-white/25"
            >
              <Plus className="h-4 w-4" />
              <span>Añadir otra lista</span>
            </button>
          )}
        </div>
      </main>
    </div>
  );
}