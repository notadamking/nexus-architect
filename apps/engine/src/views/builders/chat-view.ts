import { writeFile, readFile } from 'fs/promises';
import type { AnyNexusEvent, ChatMessage } from '@nexus/shared';
import { ViewBuilder } from '../view-builder.js';

export class ChatViewBuilder extends ViewBuilder {
  private messages: ChatMessage[] = [];

  get fileName(): string {
    return 'chat.md';
  }

  getMessages(): ChatMessage[] {
    return [...this.messages];
  }

  async processEvent(event: AnyNexusEvent): Promise<boolean> {
    switch (event.type) {
      case 'MessagePosted':
      case 'HumanMessagePosted': {
        const { messageId, content, target, replyTo } = event.data;
        this.messages.push({
          messageId,
          content,
          sender: event.actor,
          target,
          timestamp: event.ts,
          replyTo,
        });
        return true;
      }

      default:
        return false;
    }
  }

  async save(): Promise<void> {
    const markdown = this.toMarkdown();
    await writeFile(this.filePath, markdown);
  }

  async load(): Promise<void> {
    try {
      // For chat.md, we can't really reconstruct the structured data from markdown
      // In production, we might keep a separate JSON file or rebuild from events
      // For now, start fresh and rely on event replay
      this.reset();
    } catch {
      this.reset();
    }
  }

  reset(): void {
    this.messages = [];
  }

  private toMarkdown(): string {
    let md = '# Discussion\n\n';

    for (const msg of this.messages) {
      const senderLabel = msg.sender.kind === 'human'
        ? '👤 Human'
        : msg.sender.kind === 'agent'
          ? `🤖 ${msg.sender.id}`
          : '⚙️ System';

      const time = new Date(msg.timestamp).toLocaleTimeString();
      let targetLabel = '';
      if (msg.target) {
        if (msg.target.kind === 'all') {
          targetLabel = ' → @all';
        } else if (msg.target.kind === 'channel' && msg.target.channel) {
          targetLabel = ` → #${msg.target.channel}`;
        } else if (msg.target.ids?.length) {
          targetLabel = ` → @${msg.target.ids.join(', @')}`;
        }
      }

      md += `### ${senderLabel}${targetLabel} [${time}]\n\n`;
      md += `${msg.content}\n\n`;
      md += '---\n\n';
    }

    return md;
  }
}
