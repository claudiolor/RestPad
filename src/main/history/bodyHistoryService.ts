import { rm } from 'node:fs/promises';
import type { BodyConfig, BodyVersion } from '../../shared/models';
import { newId } from '../../shared/models';
import type { WorkspaceStore } from '../store/workspaceStore';

export class BodyHistoryService {
  constructor(
    private readonly store: WorkspaceStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  list(requestId: string): Promise<BodyVersion[]> {
    return this.store.locked(`history:${requestId}`, () => this.store.history(requestId).read());
  }

  async recordAutomatic(requestId: string, body: BodyConfig): Promise<BodyVersion> {
    return this.store.locked(`history:${requestId}`, async () => {
      const [document, settings] = [
        this.store.history(requestId),
        await this.store.settings.read(),
      ];
      const version = this.createVersion(requestId, body, null);
      const versions = [version, ...(await document.read())];
      let automaticCount = 0;
      const retained = versions.filter((candidate) => {
        if (candidate.name !== null) return true;
        automaticCount += 1;
        return automaticCount <= settings.automaticBodyVersionLimit;
      });
      await document.write(retained);
      return version;
    });
  }

  async createNamed(requestId: string, name: string, body: BodyConfig): Promise<BodyVersion> {
    const trimmedName = name.trim();
    if (!trimmedName) throw new Error('A version name is required.');
    return this.store.locked(`history:${requestId}`, async () => {
      const document = this.store.history(requestId);
      const version = this.createVersion(requestId, body, trimmedName);
      await document.write([version, ...(await document.read())]);
      return version;
    });
  }

  async rename(requestId: string, versionId: string, name: string): Promise<void> {
    const trimmedName = name.trim();
    if (!trimmedName) throw new Error('A version name is required.');
    await this.store.locked(`history:${requestId}`, async () => {
      await this.store.history(requestId).update((versions) =>
        versions.map((version) => {
          if (version.id !== versionId) return version;
          if (version.name === null)
            throw new Error('Automatic versions cannot be renamed. Save a named version instead.');
          return { ...version, name: trimmedName };
        }),
      );
    });
  }

  async delete(requestId: string, versionId: string): Promise<void> {
    await this.store.locked(`history:${requestId}`, async () => {
      const document = this.store.history(requestId);
      const versions = await document.read();
      if (!versions.some((version) => version.id === versionId))
        throw new Error('Body version not found.');
      await document.write(versions.filter((version) => version.id !== versionId));
    });
  }

  async deleteRequestHistory(requestId: string): Promise<void> {
    await this.store.locked(`history:${requestId}`, () =>
      rm(this.store.history(requestId).filePath, { force: true }),
    );
  }

  private createVersion(requestId: string, body: BodyConfig, name: string | null): BodyVersion {
    return {
      id: newId(),
      requestId,
      body: structuredClone(body),
      createdAt: this.now().toISOString(),
      name,
    };
  }
}
