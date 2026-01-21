import { useState, useRef, useEffect } from 'react';
import { useStore } from '../../store/index.js';
import { MessageInput } from './MessageInput.js';
import { MessageList } from './MessageList.js';
import { AtAllConfirmModal } from './AtAllConfirmModal.js';

export function DiscussionPanel() {
  const { chat, agents } = useStore((s) => s.views);
  const config = useStore((s) => s.config);
  const sendCommand = useStore((s) => s.sendCommand);
  const [showAtAllConfirm, setShowAtAllConfirm] = useState(false);
  const [pendingMessage, setPendingMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeAgentCount = agents.filter((a) => a.status === 'running').length;
  const atAllThreshold = config?.ui?.atAllThreshold ?? 2;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat]);

  const handleSend = async (content: string) => {
    const targets = parseTargets(content);
    const hasAtAll = targets.includes('@all');

    if (hasAtAll && activeAgentCount >= atAllThreshold) {
      setPendingMessage(content);
      setShowAtAllConfirm(true);
      return;
    }

    await sendMessage(content, targets);
  };

  const sendMessage = async (content: string, targets: string[]) => {
    await sendCommand({
      type: 'chat:post',
      content,
      targets,
    });
  };

  const handleAtAllConfirm = async () => {
    const targets = parseTargets(pendingMessage);
    await sendMessage(pendingMessage, targets);
    setShowAtAllConfirm(false);
    setPendingMessage('');
  };

  const handleAtAllCancel = () => {
    setShowAtAllConfirm(false);
    setPendingMessage('');
  };

  return (
    <div className="discussion-panel">
      <div className="discussion-header">
        <h3>Discussion</h3>
        <span className="message-count">{chat.length} messages</span>
      </div>

      <MessageList messages={chat} />
      <div ref={messagesEndRef} />

      <MessageInput onSend={handleSend} agents={agents} />

      {showAtAllConfirm && (
        <AtAllConfirmModal
          message={pendingMessage}
          activeAgents={agents.filter((a) => a.status === 'running')}
          onConfirm={handleAtAllConfirm}
          onCancel={handleAtAllCancel}
        />
      )}
    </div>
  );
}

function parseTargets(content: string): string[] {
  const mentionRegex = /@(\w+|all)/g;
  const matches = content.match(mentionRegex) || [];
  return [...new Set(matches)];
}
