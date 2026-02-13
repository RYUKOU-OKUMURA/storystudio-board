import { useStore } from '@nanostores/react';
import { useEffect, useState } from 'react';
import {
  $selectedProjectId,
  $selectedBoardId,
  $selectedCardId,
  $cardIndex,
  $filters,
  $loading,
  $error,
  $refreshCardsTrigger,
} from '../stores';
import {
  listProjects,
  listBoards,
  listCards,
  createProject,
  createBoard,
  deleteProject,
  deleteBoard,
} from '../lib/api';
import { LoadingSpinner } from './LoadingSpinner';
import { SkeletonCardList } from './SkeletonCardList';

const CARD_TYPES = ['idea', 'claim', 'evidence', 'example', 'asset', 'task', 'script'] as const;

export default function LeftPane() {
  const projectId = useStore($selectedProjectId);
  const boardId = useStore($selectedBoardId);
  const refreshTrigger = useStore($refreshCardsTrigger);
  const cardIndex = useStore($cardIndex);
  const filters = useStore($filters);
  const loading = useStore($loading);
  const error = useStore($error);

  const [projects, setProjects] = useState<Array<{ id: string; title: string; description: string }>>([]);
  const [boards, setBoards] = useState<Array<{ id: string; title: string; templateKey: string }>>([]);
  const [cards, setCards] = useState<Array<{ id: string; title: string; type: string; tags: string; updatedAt: string }>>([]);
  const [showNewProject, setShowNewProject] = useState(false);
  const [showNewBoard, setShowNewBoard] = useState(false);
  const [showNewCard, setShowNewCard] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  useEffect(() => {
    let cancelled = false;
    $loading.set(true);
    $error.set(null);
    listProjects()
      .then((data) => {
        if (!cancelled) setProjects(data);
      })
      .catch((e) => {
        if (!cancelled) $error.set(e.message);
      })
      .finally(() => {
        if (!cancelled) $loading.set(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!projectId) {
      setBoards([]);
      setCards([]);
      $cardIndex.set({});
      return;
    }
    let cancelled = false;
    $loading.set(true);
    listBoards(projectId)
      .then((data) => {
        if (!cancelled) setBoards(data);
      })
      .catch((e) => {
        if (!cancelled) $error.set(e.message);
      })
      .finally(() => {
        if (!cancelled) $loading.set(false);
      });
    return () => { cancelled = true; };
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    listCards(projectId, filters.search || undefined)
      .then((data) => {
        if (!cancelled) {
          setCards(data);
          const index: Record<string, { id: string; title: string; type: string; tags: string; updatedAt: string }> = {};
          data.forEach((c) => { index[c.id] = c; });
          $cardIndex.set(index);
        }
      })
      .catch((e) => {
        if (!cancelled) $error.set(e.message);
      });
    return () => { cancelled = true; };
  }, [projectId, filters.search, refreshTrigger]);

  const filteredCards = cards.filter((c) => {
    if (filters.types.length && !filters.types.includes(c.type)) return false;
    if (filters.tags.length) {
      const cardTags = c.tags ? c.tags.split(',').map((t) => t.trim()) : [];
      const hasTag = filters.tags.some((t) => cardTags.includes(t));
      if (!hasTag) return false;
    }
    return true;
  });

  const handleCreateProject = async () => {
    if (!newTitle.trim()) return;
    try {
      const p = await createProject({ title: newTitle.trim(), description: newDesc });
      setProjects((prev) => [...prev, p]);
      setShowNewProject(false);
      setNewTitle('');
      setNewDesc('');
      $selectedProjectId.set(p.id);
    } catch (e) {
      $error.set((e as Error).message);
    }
  };

  const handleCreateBoard = async () => {
    if (!projectId || !newTitle.trim()) return;
    try {
      const b = await createBoard({ projectId, title: newTitle.trim(), templateKey: 'youtube-script-v1' });
      setBoards((prev) => [...prev, b]);
      setShowNewBoard(false);
      setNewTitle('');
      $selectedBoardId.set(b.id);
    } catch (e) {
      $error.set((e as Error).message);
    }
  };

  const handleCreateCard = async () => {
    if (!projectId || !newTitle.trim()) return;
    try {
      const c = await createCard({ projectId, title: newTitle.trim() });
      setCards((prev) => [...prev, { id: c.id, title: c.title, type: c.type, tags: c.tags, updatedAt: c.updatedAt }]);
      $cardIndex.set({ ...cardIndex, [c.id]: { id: c.id, title: c.title, type: c.type, tags: c.tags, updatedAt: c.updatedAt } });
      setShowNewCard(false);
      setNewTitle('');
    } catch (e) {
      $error.set((e as Error).message);
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!confirm('このプロジェクトを削除しますか？')) return;
    try {
      await deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (projectId === id) $selectedProjectId.set(null);
    } catch (e) {
      $error.set((e as Error).message);
    }
  };

  const handleDeleteBoard = async (id: string) => {
    if (!confirm('このボードを削除しますか？')) return;
    try {
      await deleteBoard(id);
      setBoards((prev) => prev.filter((b) => b.id !== id));
      if (boardId === id) $selectedBoardId.set(null);
    } catch (e) {
      $error.set((e as Error).message);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 p-3">
        <input
          type="search"
          placeholder="検索..."
          className="w-full rounded border border-slate-600 bg-slate-800 px-3 py-2 text-sm"
          value={filters.search}
          onChange={(e) => $filters.set({ ...filters, search: e.target.value })}
        />
      </div>

      <div className="flex-1 overflow-auto p-3">
        <section className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-400">Projects</h2>
            <button
              type="button"
              className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-700 hover:text-white"
              onClick={() => setShowNewProject(true)}
            >
              + New
            </button>
          </div>
          {showNewProject && (
            <div className="mb-2 space-y-2 rounded border border-slate-600 p-2">
              <input
                type="text"
                placeholder="タイトル"
                className="w-full rounded border border-slate-600 bg-slate-800 px-2 py-1 text-sm"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <input
                type="text"
                placeholder="説明"
                className="w-full rounded border border-slate-600 bg-slate-800 px-2 py-1 text-sm"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  className="rounded bg-slate-600 px-2 py-1 text-xs hover:bg-slate-500"
                  onClick={handleCreateProject}
                >
                  作成
                </button>
                <button
                  type="button"
                  className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-700"
                  onClick={() => { setShowNewProject(false); setNewTitle(''); setNewDesc(''); }}
                >
                  キャンセル
                </button>
              </div>
            </div>
          )}
          {loading && projects.length === 0 ? (
            <div className="space-y-1">
              <div className="h-8 animate-pulse rounded bg-slate-700" />
              <div className="h-8 animate-pulse rounded bg-slate-700" />
            </div>
          ) : (
            <ul className="space-y-1">
              {projects.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-slate-700 ${
                      projectId === p.id ? 'bg-slate-700' : ''
                    }`}
                    onClick={() => $selectedProjectId.set(p.id)}
                  >
                    <span className="truncate">{p.title}</span>
                    <button
                      type="button"
                      className="ml-1 shrink-0 text-slate-500 hover:text-red-400"
                      onClick={(e) => { e.stopPropagation(); handleDeleteProject(p.id); }}
                    >
                      ×
                    </button>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {projectId && (
          <section className="mb-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-medium text-slate-400">Boards</h2>
              <button
                type="button"
                className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-700 hover:text-white"
                onClick={() => setShowNewBoard(true)}
              >
                + New
              </button>
            </div>
            {showNewBoard && (
              <div className="mb-2 space-y-2 rounded border border-slate-600 p-2">
                <input
                  type="text"
                  placeholder="ボード名"
                  className="w-full rounded border border-slate-600 bg-slate-800 px-2 py-1 text-sm"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="rounded bg-slate-600 px-2 py-1 text-xs hover:bg-slate-500"
                    onClick={handleCreateBoard}
                  >
                    作成
                  </button>
                  <button
                    type="button"
                    className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-700"
                    onClick={() => { setShowNewBoard(false); setNewTitle(''); }}
                  >
                    キャンセル
                  </button>
                </div>
              </div>
            )}
            <ul className="space-y-1">
              {boards.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-slate-700 ${
                      boardId === b.id ? 'bg-slate-700' : ''
                    }`}
                    onClick={() => $selectedBoardId.set(b.id)}
                  >
                    <span className="truncate">{b.title}</span>
                    <button
                      type="button"
                      className="ml-1 shrink-0 text-slate-500 hover:text-red-400"
                      onClick={(e) => { e.stopPropagation(); handleDeleteBoard(b.id); }}
                    >
                      ×
                    </button>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {projectId && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-medium text-slate-400">Cards</h2>
              <button
                type="button"
                className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-700 hover:text-white"
                onClick={() => setShowNewCard(true)}
              >
                + New
              </button>
            </div>
            <div className="mb-2 flex flex-wrap gap-1">
              {CARD_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`rounded px-2 py-0.5 text-xs ${
                    filters.types.includes(t) ? 'bg-slate-600' : 'bg-slate-700/50 text-slate-400 hover:bg-slate-600'
                  }`}
                  onClick={() => {
                    const next = filters.types.includes(t)
                      ? filters.types.filter((x) => x !== t)
                      : [...filters.types, t];
                    $filters.set({ ...filters, types: next });
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            {showNewCard && (
              <div className="mb-2 space-y-2 rounded border border-slate-600 p-2">
                <input
                  type="text"
                  placeholder="カード名"
                  className="w-full rounded border border-slate-600 bg-slate-800 px-2 py-1 text-sm"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="rounded bg-slate-600 px-2 py-1 text-xs hover:bg-slate-500"
                    onClick={handleCreateCard}
                  >
                    作成
                  </button>
                  <button
                    type="button"
                    className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-700"
                    onClick={() => { setShowNewCard(false); setNewTitle(''); }}
                  >
                    キャンセル
                  </button>
                </div>
              </div>
            )}
            {loading && cards.length === 0 ? (
              <SkeletonCardList count={5} />
            ) : (
              <ul className="space-y-1">
                {filteredCards.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-700"
                      onClick={() => $selectedCardId.set(c.id)}
                    >
                      <span className="block truncate font-medium">{c.title}</span>
                      <span className="text-xs text-slate-500">{c.type}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {error && (
        <div className="flex shrink-0 items-center justify-between bg-red-900/50 px-3 py-2 text-sm text-red-300">
          <span>{error}</span>
          <button type="button" onClick={() => $error.set(null)} className="ml-2 hover:text-red-100">
            ×
          </button>
        </div>
      )}
    </div>
  );
}
