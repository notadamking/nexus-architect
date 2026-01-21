import type { Engine } from '../engine.js';
import type { LeaseView } from '@nexus/shared';

const LEASE_CHECK_INTERVAL = 5000; // 5 seconds

export class LeaseManager {
  private engine: Engine;
  private checkInterval: NodeJS.Timeout | null = null;

  constructor(engine: Engine) {
    this.engine = engine;
  }

  start(): void {
    this.checkInterval = setInterval(() => {
      this.checkExpiredLeases();
    }, LEASE_CHECK_INTERVAL);
  }

  stop(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  private async checkExpiredLeases(): Promise<void> {
    try {
      const views = await this.engine.getViews();
      const now = new Date();

      for (const lease of views.locks) {
        const expiresAt = new Date(lease.expiresAt);
        if (expiresAt <= now) {
          console.log(`Reclaiming expired lease: ${lease.leaseId}`);
          await this.engine.appendEvent(
            'LeaseReclaimed',
            { kind: 'system', id: 'engine' },
            {
              leaseId: lease.leaseId,
              reason: 'expired',
            }
          );
        }
      }
    } catch (error) {
      console.error('Error checking expired leases:', error);
    }
  }

  findLeaseByScope(scope: { kind: string; value: string | number }): LeaseView | null {
    // This is a synchronous check, may need to be async in future
    // For now, return null and let command handlers check via views
    return null;
  }

  async renewLease(leaseId: string, ttlSeconds: number = 60): Promise<boolean> {
    const views = await this.engine.getViews();
    const lease = views.locks.find((l) => l.leaseId === leaseId);

    if (!lease) {
      return false;
    }

    const newExpiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

    // Re-acquire with new expiry
    await this.engine.appendEvent(
      'LeaseAcquired',
      { kind: 'agent', id: lease.owner.agentId },
      {
        leaseId,
        scope: lease.scope,
        agentId: lease.owner.agentId,
        taskId: lease.owner.taskId,
        expiresAt: newExpiresAt,
      }
    );

    return true;
  }
}
