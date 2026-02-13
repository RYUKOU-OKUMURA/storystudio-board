import { useStore } from '@nanostores/react';
import { useEffect, useState, useCallback } from 'react';
import { $selectedCardId, $selectedCard, $dirty, $cardIndex, $selectedProjectId, $error, $refreshCardsTrigger } from '../stores';
import { getCard, updateCard, deleteCard } from '../lib/api';
import { LoadingSpinner } from './LoadingSpinner';

const CARD_TYPES = ['idea', 'claim', 'evidence', 'example', 'asset', 'task', 'script'] as const;

export default function RightPaneIsland() {
  const cardId = useStore($selectedCardId);
  const card = useStore($selectedCard);
  const dirty = useStore($dirty);
  const cardIndex = useStore($cardIndex);
  const projectId = useStore($selectedProjectId);

  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState({ title: '', body: '', type: 'idea', tags: '' });

  useEffect(() => {
    if (!cardId) {
      $selectedCard.set(null);
      return;
    }
    let cancelled = false;
    getCard(cardId)
      .then((data) => {
        if (!cancelled && data) {
          $selectedCard.set(data);
          setEdit({
            title: data.title,
            body: data.body,
            type: data.type,
            tags: data.tags,
          });
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [cardId]);

  useEffect(() => {
    if (card) {
      setEdit({
        title: card.title,
        body: card.body,
        type: card.type,
        tags: card.tags,
      });
    }
  }, [card?.id]);

  const handleChange = useCallback(
    (field: keyof typeof edit, value: string) => {
      setEdit((prev) => ({ ...prev, [field]: value }));
      $dirty.set(true);
    },
    []
  );

  const handleSave = useCallback(async () => {
    if (!cardId) return;
    setSaving(true);
    try {
      const updated = await updateCard({
        cardId,
        title: edit.title,
        body: edit.body,
        type: edit.type,
        tags: edit.tags,
      });
      $selectedCard.set(updated);
      $cardIndex.set({
        ...cardIndex,
        [cardId]: {
          id: updated.id,
          title: updated.title,
          type: updated.type,
          tags: updated.tags,
          updatedAt: updated.updatedAt,
        },
      });
      $dirty.set(false);
    } catch (e) {
      $error.set((e as Error).message);
    } finally {
      setSaving(false);
    }
  }, [cardId, edit, cardIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSave]);

  const handleDelete = useCallback(async () => {
    if (!cardId || !confirm('このカードを削除しますか？')) return;
    try {
      await deleteCard(cardId);
      $selectedCardId.set(null);
      $selectedCard.set(null);
      $refreshCardsTrigger.set(Date.now());
    } catch (e) {
      $error.set((e as Error).message);
    }
  }, [cardId]);

  if (!cardId) {
    return (
      <div className="flex h-full items-center justify-center text-slate-500">
        カードを選択してください
      </div>
    );
  }

  if (!card) {
    return (
      <div className="flex h-full items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  let outLinks: string[] = [];
  try {
    outLinks = JSON.parse(card.outLinks || '[]');
  } catch {}

  const inLinks = card.inLinks ?? [];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 flex items-center justify-between border-b border-slate-700 px-3 py-2">
        <span className="text-sm text-slate-400">
          {dirty ? 'Unsaved' : 'Saved'}
          {saving && ' (保存中...)'}
        </span>
        <button
          type="button"
          className="rounded bg-slate-600 px-3 py-1 text-sm hover:bg-slate-500 disabled:opacity-50"
          onClick={handleSave}
          disabled={saving || !dirty}
        >
          Save
        </button>
      </div>

      <div className="flex-1 overflow-auto p-3">
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">タイトル</label>
            <input
              type="text"
              className="w-full rounded border border-slate-600 bg-slate-800 px-3 py-2"
              value={edit.title}
              onChange={(e) => handleChange('title', e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">本文</label>
            <textarea
              className="h-40 w-full rounded border border-slate-600 bg-slate-800 px-3 py-2 text-sm"
              value={edit.body}
              onChange={(e) => handleChange('body', e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">タイプ</label>
            <select
              className="w-full rounded border border-slate-600 bg-slate-800 px-3 py-2"
              value={edit.type}
              onChange={(e) => handleChange('type', e.target.value)}
            >
              {CARD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">タグ (カンマ区切り)</label>
            <input
              type="text"
              className="w-full rounded border border-slate-600 bg-slate-800 px-3 py-2"
              value={edit.tags}
              onChange={(e) => handleChange('tags', e.target.value)}
            />
          </div>

          {outLinks.length > 0 && (
            <div>
              <h4 className="mb-1 text-xs font-medium text-slate-400">リンク</h4>
              <ul className="space-y-1">
                {outLinks.map((name) => (
                  <li key={name}>
                    <span className="text-sm text-slate-300">[[{name}]]</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {inLinks.length > 0 && (
            <div>
              <h4 className="mb-1 text-xs font-medium text-slate-400">バックリンク</h4>
              <ul className="space-y-1">
                {inLinks.map((link) => (
                  <li key={link.id}>
                    <button
                      type="button"
                      className="text-sm text-slate-300 hover:underline"
                      onClick={() => $selectedCardId.set(link.id)}
                    >
                      {link.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            className="rounded border border-red-400/50 px-3 py-1 text-sm text-red-400 hover:bg-red-400/50"
            onClick={handleDelete}
          >
            削除
          </button>
        </div>
      </div>
    </div>
  );
}
