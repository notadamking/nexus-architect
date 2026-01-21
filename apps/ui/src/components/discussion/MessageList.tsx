import { User, Bot, Settings, MessageSquare } from 'lucide-react';
import type { ChatMessage } from '@nexus/shared';

interface MessageListProps {
  messages: ChatMessage[];
}

export function MessageList({ messages }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <div className="message-list empty">
        <MessageSquare size={24} className="empty-icon" />
        <p>No messages yet. Start the conversation!</p>
      </div>
    );
  }

  return (
    <div className="message-list">
      {messages.map((message) => (
        <MessageItem key={message.messageId} message={message} />
      ))}
    </div>
  );
}

interface MessageItemProps {
  message: ChatMessage;
}

function MessageItem({ message }: MessageItemProps) {
  const isHuman = message.sender.kind === 'human';
  const isSystem = message.sender.kind === 'system';

  const getSenderIcon = () => {
    if (isHuman) return <User size={14} />;
    if (isSystem) return <Settings size={14} />;
    return <Bot size={14} />;
  };

  return (
    <div className={`message-item ${message.sender.kind}`}>
      <div className="message-header">
        <span className={`message-sender ${message.sender.kind}`}>
          {getSenderIcon()} {message.sender.id}
        </span>
        <span className="message-time">
          {new Date(message.timestamp).toLocaleTimeString()}
        </span>
      </div>

      <div className="message-content">
        <MessageContent content={message.content} />
      </div>

      {message.target && (
        <div className="message-targets">
          <span className="target-badge">
            @{message.target.kind}{message.target.ids ? `: ${message.target.ids.join(', ')}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}

interface MessageContentProps {
  content: string;
}

function MessageContent({ content }: MessageContentProps) {
  // Parse and highlight @mentions
  const parts = content.split(/(@\w+)/g);

  return (
    <p>
      {parts.map((part, index) => {
        if (part.startsWith('@')) {
          return (
            <span key={index} className="mention">
              {part}
            </span>
          );
        }
        return part;
      })}
    </p>
  );
}
