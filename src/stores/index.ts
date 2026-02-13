/**
 * Nano Stores - Island間の状態共有
 */

import { atom, map } from 'nanostores';

export const $selectedProjectId = atom<string | null>(null);
export const $selectedBoardId = atom<string | null>(null);
export const $selectedCardId = atom<string | null>(null);

export const $selectedCard = atom<{
  id: string;
  projectId: string;
  title: string;
  body: string;
  type: string;
  tags: string;
  outLinks: string;
  inLinks?: Array<{ id: string; title: string }>;
  createdAt: string;
  updatedAt: string;
} | null>(null);

export const $boardState = atom<{
  lanes: Array<{ id: string; boardId: string; title: string; order: number; createdAt: string }>;
  boardCards: Array<{ id: string; boardId: string; laneId: string; cardId: string; order: number }>;
}>({ lanes: [], boardCards: [] });

export const $cardIndex = atom<Record<string, { id: string; title: string; type: string; tags: string; updatedAt: string }>>({});

export const $dirty = atom<boolean>(false);

export const $filters = map<{
  search: string;
  types: string[];
  tags: string[];
}>({
  search: '',
  types: [],
  tags: [],
});

export const $loading = atom<boolean>(false);
export const $error = atom<string | null>(null);
export const $refreshCardsTrigger = atom<number>(0);
