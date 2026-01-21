import { writeFile, readFile } from 'fs/promises';
import type { AnyNexusEvent, LeaseView } from '@nexus/shared';
import { ViewBuilder } from '../view-builder.js';

export class LocksViewBuilder extends ViewBuilder {
  private leases: Map<string, LeaseView> = new Map();

  get fileName(): string {
    return 'locks.json';
  }

  getLeases(): LeaseView[] {
    return Array.from(this.leases.values());
  }

  // Alias for backwards compatibility with tests
  getLocks(): LeaseView[] {
    return this.getLeases();
  }

  getLease(leaseId: string): LeaseView | undefined {
    return this.leases.get(leaseId);
  }

  async processEvent(event: AnyNexusEvent): Promise<boolean> {
    switch (event.type) {
      case 'LeaseAcquired': {
        const { leaseId, scope, agentId, taskId, expiresAt } = event.data;
        this.leases.set(leaseId, {
          leaseId,
          scope,
          owner: { agentId, taskId },
          expiresAt,
        });
        return true;
      }

      case 'LeaseReclaimed': {
        const { leaseId } = event.data;
        if (this.leases.has(leaseId)) {
          this.leases.delete(leaseId);
          return true;
        }
        return false;
      }

      case 'AgentTerminated': {
        // Remove all leases owned by terminated agent
        const { agentId } = event.data;
        let changed = false;
        for (const [leaseId, lease] of this.leases) {
          if (lease.owner.agentId === agentId) {
            this.leases.delete(leaseId);
            changed = true;
          }
        }
        return changed;
      }

      default:
        return false;
    }
  }

  async save(): Promise<void> {
    const data = { leases: this.getLeases() };
    await writeFile(this.filePath, JSON.stringify(data, null, 2));
  }

  async load(): Promise<void> {
    try {
      const content = await readFile(this.filePath, 'utf-8');
      const data = JSON.parse(content);
      this.leases.clear();
      for (const lease of data.leases || []) {
        this.leases.set(lease.leaseId, lease);
      }
    } catch {
      this.reset();
    }
  }

  reset(): void {
    this.leases.clear();
  }
}
