import { useStore } from '@nanostores/react';
import { useEffect, useState } from 'react';
import { $selectedBoardId, $boardState, $cardIndex, $selectedCardId } from '../stores';
import { listLanes, listBoardCards, upsertBoardCard, deleteBoardCard } from '../lib/api';
import { LoadingSpinner } from './LoadingSpinner';

export default function BoardIsland() {
  const boardId = useStore($selectedBoardId);
  const boardState = useStore($boardState);
  const cardIndex = useStore($cardIndex);
  const [addingToLane, setAddingToLane] = useState<string | null>(null);

  const refreshBoard = () => {
    if (!boardId) return;
    Promise.all([listLanes(boardId), listBoardCards(boardId)])
      .then(([lanes, boardCards]) => $boardState.set({ lanes, boardCards }));
  };

  useEffect(() => {
    if (!boardId) {
      $boardState.set({ lanes: [], boardCards: [] });
      return;
    }
    let cancelled = false;
    Promise.all([listLanes(boardId), listBoardCards(boardId)])
      .then(([lanes, boardCards]) => {
        if (!cancelled) $boardState.set({ lanes, boardCards });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [boardId]);

  if (!boardId) {
    return (
      <div className="flex h-full items-center justify-center text-slate-500">
        ボードを選択してください
      </div>
    );
  }

  if (boardState.lanes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const cardsByLane = new Map<string, Array<{ id: string; boardId: string; laneId: string; cardId: string; order: number }>>();
  boardState.boardCards.forEach((bc) => {
    const arr = cardsByLane.get(bc.laneId) || [];
    arr.push(bc);
    cardsByLane.set(bc.laneId, arr);
  });
  cardsByLane.forEach((arr) => arr.sort((a, b) => a.order - b.order));

  const placedCardIds = new Set(boardState.boardCards.map((bc) => bc.cardId));
  const projectCardIds = Object.keys(cardIndex);
  const unplacedCards = projectCardIds.filter((id) => !placedCardIds.has(id));

  const moveOrder = async (bc: { id: string; laneId: string; cardId: string; order: number }, delta: number) => {
    const laneCards = (cardsByLane.get(bc.laneId) || []).sort((a, b) => a.order - b.order);
    const idx = laneCards.findIndex((c) => c.id === bc.id);
    if (idx < 0) return;
    const newIdx = Math.max(0, Math.min(laneCards.length - 1, idx + delta));
    if (newIdx === idx) return;
    const swap = laneCards[newIdx];
    await upsertBoardCard({ boardId: boardId!, laneId: bc.laneId, cardId: bc.cardId, order: swap.order });
    await upsertBoardCard({ boardId: boardId!, laneId: swap.laneId, cardId: swap.cardId, order: bc.order });
    refreshBoard();
  };

  const addCardToLane = async (laneId: string, cardId: string) => {
    const laneCards = cardsByLane.get(laneId) || [];
    const maxOrder = laneCards.length ? Math.max(...laneCards.map((c) => c.order)) : 0;
    await upsertBoardCard({ boardId: boardId!, laneId, cardId, order: maxOrder + 1 });
    setAddingToLane(null);
    refreshBoard();
  };

  const removeFromBoard = async (boardCardId: string) => {
    await deleteBoardCard(boardCardId);
    refreshBoard();
  };

  return (
    <div className="flex h-full overflow-x-auto p-4">
      {boardState.lanes.map((lane) => (
        <div
          key={lane.id}
          className="mr-4 flex w-64 shrink-0 flex-col rounded-lg border border-slate-700 bg-slate-800/50"
        >
          <h3 className="border-b border-slate-700 px-3 py-2 text-sm font-medium text-slate-300">
            {lane.title}
          </h3>
          <div className="flex-1 space-y-2 overflow-y-auto p-2">
            {(cardsByLane.get(lane.id) || []).map((bc) => {
              const card = cardIndex[bc.cardId];
              return (
                <div
                  key={bc.id}
                  className="group flex items-center gap-1 rounded border border-slate-600 bg-slate-800"
                >
                  <button
                    type="button"
                    className="flex-1 px-3 py-2 text-left text-sm hover:border-slate-500"
                    onClick={() => $selectedCardId.set(bc.cardId)}
                  >
                    {card ? card.title : '...'}
                  </button>
                  <div className="flex shrink-0 opacity-0 group-hover:opacity-100">
                    <button
                      type="button"
                      className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
                      onClick={() => moveOrder(bc, -1)}
                      title="上へ"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
                      onClick={() => moveOrder(bc, 1)}
                      title="下へ"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-red-400"
                      onClick={() => removeFromBoard(bc.id)}
                      title="ボードから削除"
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })}
            {addingToLane === lane.id ? (
              <div className="space-y-1">
                {unplacedCards.map((cardId) => {
                  const c = cardIndex[cardId];
                  return c ? (
                    <button
                      key={cardId}
                      type="button"
                      className="block w-full rounded border border-slate-600 bg-slate-800 px-2 py-1 text-left text-sm hover:bg-slate-700"
                      onClick={() => addCardToLane(lane.id, cardId)}
                    >
                      {c.title}
                    </button>
                  ) : null;
                })}
                <button
                  type="button"
                  className="text-xs text-slate-500 hover:text-slate-400"
                  onClick={() => setAddingToLane(null)}
                >
                  キャンセル
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="w-full rounded border border-dashed border-slate-600 py-2 text-center text-sm text-slate-500 hover:border-slate-500 hover:text-slate-400"
                onClick={() => setAddingToLane(lane.id)}
              >
                + カードを追加
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
