import type { AnyNexusEvent } from '@nexus/shared';

/**
 * Abstract base class for view builders
 * Each view builder is responsible for maintaining a derived view from events
 */
export abstract class ViewBuilder {
  protected viewsDir: string;
  protected dirty = false;

  constructor(viewsDir: string) {
    this.viewsDir = viewsDir;
  }

  abstract get fileName(): string;

  get filePath(): string {
    return `${this.viewsDir}/${this.fileName}`;
  }

  /**
   * Process an event and update internal state
   * Returns true if the view was modified
   */
  abstract processEvent(event: AnyNexusEvent): Promise<boolean>;

  /**
   * Save the current view state to disk
   */
  abstract save(): Promise<void>;

  /**
   * Load the view state from disk
   */
  abstract load(): Promise<void>;

  /**
   * Reset the view to initial state
   */
  abstract reset(): void;
}
