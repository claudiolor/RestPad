import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  BodyConfig,
  BodyVersion,
  Collection,
  RequestDefinition,
  WorkspaceSnapshot,
} from '../../../shared/models';
import { getClient } from '../api/client';

interface Draft {
  collectionId: string;
  original: RequestDefinition;
  current: RequestDefinition;
}

function locate(
  collections: Collection[],
  requestId: string | null,
): { collectionId: string; request: RequestDefinition } | null {
  if (!requestId) return null;
  for (const collection of collections) {
    const stack = [...collection.items];
    while (stack.length) {
      const node = stack.shift()!;
      if (node.kind === 'request' && node.id === requestId) {
        const { id, name, method, url, query, headers, auth, body } = node;
        return {
          collectionId: collection.id,
          request: structuredClone({ id, name, method, url, query, headers, auth, body }),
        };
      }
      if (node.kind === 'folder') stack.unshift(...node.items);
    }
  }
  return null;
}

export function useWorkspace() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [loadError, setLoadError] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [versions, setVersions] = useState<BodyVersion[]>([]);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setWorkspace(await getClient().getWorkspace());
      setLoadError('');
    } catch (error) {
      setLoadError((error as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saved = useMemo(
    () => locate(workspace?.collections ?? [], selectedRequestId),
    [workspace, selectedRequestId],
  );
  const draft = selectedRequestId ? drafts[selectedRequestId] : undefined;
  const collectionId = draft?.collectionId ?? saved?.collectionId ?? null;
  const request = draft?.current ?? saved?.request ?? null;
  const dirty = Boolean(draft && JSON.stringify(draft.original) !== JSON.stringify(draft.current));

  const refreshVersions = useCallback(async () => {
    if (!selectedRequestId) {
      setVersions([]);
      return;
    }
    setVersions(await getClient().listBodyVersions(selectedRequestId));
  }, [selectedRequestId]);
  useEffect(() => {
    void refreshVersions().catch(() => setVersions([]));
  }, [refreshVersions]);

  const selectRequest = useCallback(
    (requestId: string | null) => setSelectedRequestId(requestId),
    [],
  );
  const updateRequest = useCallback(
    (current: RequestDefinition) => {
      if (!selectedRequestId || (!saved && !draft)) return;
      setDrafts((all) => {
        const existing = all[selectedRequestId];
        const base = existing ?? {
          collectionId: collectionId!,
          original: saved!.request,
          current: saved!.request,
        };
        return { ...all, [selectedRequestId]: { ...base, current: structuredClone(current) } };
      });
    },
    [collectionId, draft, saved, selectedRequestId],
  );

  const saveSelected = useCallback(async (): Promise<BodyVersion | null> => {
    if (!selectedRequestId || !collectionId || !request || !dirty || saving) return null;
    setSaving(true);
    try {
      const version = await getClient().saveRequest(collectionId, request);
      setDrafts((all) => ({
        ...all,
        [selectedRequestId]: {
          collectionId,
          original: structuredClone(request),
          current: structuredClone(request),
        },
      }));
      await refresh();
      await refreshVersions();
      return version;
    } finally {
      setSaving(false);
    }
  }, [collectionId, dirty, refresh, refreshVersions, request, saving, selectedRequestId]);

  const discardSelected = useCallback(() => {
    if (!selectedRequestId) return;
    setDrafts((all) => {
      const currentDraft = all[selectedRequestId];
      if (!currentDraft) return all;
      return {
        ...all,
        [selectedRequestId]: { ...currentDraft, current: structuredClone(currentDraft.original) },
      };
    });
  }, [selectedRequestId]);

  const createNamedVersion = useCallback(
    async (name: string, body: BodyConfig) => {
      if (!selectedRequestId) return;
      await getClient().createNamedBodyVersion(selectedRequestId, name, body);
      await refreshVersions();
    },
    [refreshVersions, selectedRequestId],
  );

  const deleteVersion = useCallback(
    async (versionId: string) => {
      if (!selectedRequestId) return;
      await getClient().deleteBodyVersion(selectedRequestId, versionId);
      await refreshVersions();
    },
    [refreshVersions, selectedRequestId],
  );

  const renameVersion = useCallback(
    async (versionId: string, name: string) => {
      if (!selectedRequestId) return;
      await getClient().renameBodyVersion(selectedRequestId, versionId, name);
      await refreshVersions();
    },
    [refreshVersions, selectedRequestId],
  );

  return {
    workspace,
    loadError,
    request,
    collectionId,
    selectedRequestId,
    dirty,
    saving,
    versions,
    refresh,
    selectRequest,
    updateRequest,
    saveSelected,
    discardSelected,
    createNamedVersion,
    deleteVersion,
    renameVersion,
  };
}
