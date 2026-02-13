/**
 * GAS API クライアント
 * プリフライト回避のため POST は Content-Type: text/plain で送信
 */

const API_URL = import.meta.env.PUBLIC_GAS_API_URL || '';

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function getJson<T>(url: string): Promise<ApiResponse<T>> {
  const res = await fetch(url);
  const json = (await res.json()) as ApiResponse<T>;
  if (!json.ok) {
    throw new Error(json.error || 'API error');
  }
  return json;
}

async function postJson<T>(url: string, body: unknown): Promise<ApiResponse<T>> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as ApiResponse<T>;
  if (!json.ok) {
    throw new Error(json.error || 'API error');
  }
  return json;
}

function buildUrl(action: string, params: Record<string, string> = {}): string {
  const url = new URL(API_URL);
  url.searchParams.set('action', action);
  Object.entries(params).forEach(([k, v]) => {
    if (v) url.searchParams.set(k, v);
  });
  return url.toString();
}

// --- GET ---

export async function listProjects() {
  const json = await getJson<Array<{ id: string; title: string; description: string; createdAt: string; updatedAt: string }>>(
    buildUrl('listProjects')
  );
  return json.data ?? [];
}

export async function listBoards(projectId: string) {
  const json = await getJson<Array<{ id: string; projectId: string; title: string; templateKey: string; createdAt: string; updatedAt: string }>>(
    buildUrl('listBoards', { projectId })
  );
  return json.data ?? [];
}

export async function listLanes(boardId: string) {
  const json = await getJson<Array<{ id: string; boardId: string; title: string; order: number; createdAt: string }>>(
    buildUrl('listLanes', { boardId })
  );
  return json.data ?? [];
}

export async function listCards(projectId: string, search?: string) {
  const params: Record<string, string> = { projectId };
  if (search) params.search = search;
  const json = await getJson<Array<{ id: string; title: string; type: string; tags: string; updatedAt: string }>>(
    buildUrl('listCards', params)
  );
  return json.data ?? [];
}

export async function getCard(cardId: string) {
  const json = await getJson<{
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
  }>(buildUrl('getCard', { cardId }));
  return json.data ?? null;
}

export async function listBoardCards(boardId: string) {
  const json = await getJson<Array<{ id: string; boardId: string; laneId: string; cardId: string; order: number }>>(
    buildUrl('listBoardCards', { boardId })
  );
  return json.data ?? [];
}

// --- POST ---

export async function createProject(body: { title: string; description?: string }) {
  const json = await postJson<{ id: string; title: string; description: string; createdAt: string; updatedAt: string }>(
    API_URL,
    { action: 'createProject', ...body }
  );
  return json.data!;
}

export async function deleteProject(projectId: string) {
  await postJson(API_URL, { action: 'deleteProject', projectId });
}

export async function createBoard(body: { projectId: string; title: string; templateKey?: string }) {
  const json = await postJson<{ id: string; projectId: string; title: string; templateKey: string; createdAt: string; updatedAt: string }>(
    API_URL,
    { action: 'createBoard', ...body }
  );
  return json.data!;
}

export async function deleteBoard(boardId: string) {
  await postJson(API_URL, { action: 'deleteBoard', boardId });
}

export async function createCard(body: { projectId: string; title: string; body?: string; type?: string; tags?: string }) {
  const json = await postJson<{ id: string; projectId: string; title: string; body: string; type: string; tags: string; outLinks: string; createdAt: string; updatedAt: string }>(
    API_URL,
    { action: 'createCard', ...body }
  );
  return json.data!;
}

export async function updateCard(body: { cardId: string; title?: string; body?: string; type?: string; tags?: string }) {
  const json = await postJson<{ id: string; projectId: string; title: string; body: string; type: string; tags: string; outLinks: string; createdAt: string; updatedAt: string }>(
    API_URL,
    { action: 'updateCard', ...body }
  );
  return json.data!;
}

export async function deleteCard(cardId: string) {
  await postJson(API_URL, { action: 'deleteCard', cardId });
}

export async function upsertBoardCard(body: { boardId: string; laneId: string; cardId: string; order?: number }) {
  const json = await postJson<{ id: string; boardId: string; laneId: string; cardId: string; order: number }>(
    API_URL,
    { action: 'upsertBoardCard', ...body }
  );
  return json.data!;
}

export async function deleteBoardCard(boardCardId: string) {
  await postJson(API_URL, { action: 'deleteBoardCard', boardCardId });
}
