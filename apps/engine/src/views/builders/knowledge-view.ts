import { writeFile, readFile } from 'fs/promises';
import type { AnyNexusEvent, KnowledgeEntry } from '@nexus/shared';
import { ViewBuilder } from '../view-builder.js';

export class KnowledgeViewBuilder extends ViewBuilder {
  private entries: Map<string, KnowledgeEntry> = new Map();

  get fileName(): string {
    return 'knowledge.json';
  }

  getEntries(): KnowledgeEntry[] {
    return Array.from(this.entries.values());
  }

  getEntry(entryId: string): KnowledgeEntry | undefined {
    return this.entries.get(entryId);
  }

  // Get the next order value for a parent (or root level)
  private getNextOrder(parentId?: string): number {
    const siblings = Array.from(this.entries.values()).filter(
      e => e.parentId === parentId
    );
    if (siblings.length === 0) return 0;
    return Math.max(...siblings.map(s => s.order)) + 1;
  }

  // Get all children of an entry (for cascade delete)
  private getDescendants(entryId: string): string[] {
    const descendants: string[] = [];
    const children = Array.from(this.entries.values()).filter(
      e => e.parentId === entryId
    );
    for (const child of children) {
      descendants.push(child.entryId);
      descendants.push(...this.getDescendants(child.entryId));
    }
    return descendants;
  }

  async processEvent(event: AnyNexusEvent): Promise<boolean> {
    switch (event.type) {
      case 'KnowledgeUpdated': {
        const { entryId, title, content, tags } = event.data;
        const existing = this.entries.get(entryId);
        if (existing) {
          // Update existing entry
          this.entries.set(entryId, {
            ...existing,
            title,
            content,
            tags,
            updatedAt: event.ts,
          });
        } else {
          // Create new entry with default hierarchy fields
          this.entries.set(entryId, {
            entryId,
            title,
            content,
            tags,
            type: 'page',
            order: this.getNextOrder(undefined),
            createdAt: event.ts,
            updatedAt: event.ts,
          });
        }
        return true;
      }

      case 'KnowledgeCreated': {
        const { entryId, title, type, parentId, order, icon, content, tags } = event.data;
        this.entries.set(entryId, {
          entryId,
          title,
          content: content ?? '',
          tags,
          type,
          parentId,
          order: order ?? this.getNextOrder(parentId),
          icon,
          createdAt: event.ts,
          updatedAt: event.ts,
        });
        return true;
      }

      case 'KnowledgeDeleted': {
        const { entryId } = event.data;
        // Cascade delete: remove entry and all descendants
        const toDelete = [entryId, ...this.getDescendants(entryId)];
        for (const id of toDelete) {
          this.entries.delete(id);
        }
        return true;
      }

      case 'KnowledgeMoved': {
        const { entryId, newParentId, newOrder } = event.data;
        const entry = this.entries.get(entryId);
        if (entry) {
          entry.parentId = newParentId;
          entry.order = newOrder;
          entry.updatedAt = event.ts;
          return true;
        }
        return false;
      }

      default:
        return false;
    }
  }

  async save(): Promise<void> {
    const entries = this.getEntries();
    await writeFile(this.filePath, JSON.stringify(entries, null, 2));
  }

  async load(): Promise<void> {
    try {
      const content = await readFile(this.filePath, 'utf-8');
      const entries: KnowledgeEntry[] = JSON.parse(content);
      this.entries.clear();
      for (const entry of entries) {
        this.entries.set(entry.entryId, entry);
      }
    } catch {
      // File doesn't exist or is invalid, start fresh
      this.reset();
    }
  }

  reset(): void {
    this.entries.clear();
  }
}
