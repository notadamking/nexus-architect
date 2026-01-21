import { useState, useMemo } from 'react';
import { User, Bot, Plus, Send, MessageSquare, ListTodo, BookOpen, X } from 'lucide-react';
import { useStore } from '../../store';
import { TaskCreateModal } from '../taskboard/TaskCreateModal';
import { ChannelList } from '../chat/ChannelList';
import { MentionAutocomplete } from '../chat/MentionAutocomplete';
import { AtAllConfirmModal } from '../discussion/AtAllConfirmModal';
import { parseMentions, getMentionSuggestions, stripMentions } from '../../utils/mention-parser';

type RightTab = 'chat' | 'tasks' | 'knowledge';

const SIDEBAR_WIDTH = 360;

const TAB_ITEMS = [
  { id: 'chat' as const, icon: MessageSquare, label: 'Chat' },
  { id: 'tasks' as const, icon: ListTodo, label: 'Tasks' },
  { id: 'knowledge' as const, icon: BookOpen, label: 'KB' },
];

export function RightSidebar() {
  const [activeTab, setActiveTab] = useState<RightTab>('chat');

  return (
    <div
      className="flex flex-col h-full bg-bg-secondary border-l border-border-subtle shrink-0"
      style={{ width: SIDEBAR_WIDTH }}
    >
      {/* ═══ Tab Bar ═══ */}
      <div className="flex items-center gap-2 px-5 py-4 border-b border-border-subtle bg-bg-primary/30">
        {TAB_ITEMS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              className={`flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-accent text-bg-base shadow-sm shadow-accent/25'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover'
              }`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} strokeWidth={isActive ? 2.5 : 2} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ═══ Content ═══ */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'chat' && <ChatPanel />}
        {activeTab === 'tasks' && <TasksPanel />}
        {activeTab === 'knowledge' && <KnowledgePanel />}
      </div>
    </div>
  );
}

function ChatPanel() {
  const messages = useStore((s) => s.views.chat);
  const agents = useStore((s) => s.views.agents);
  const planner = useStore((s) => s.views.planner);
  const selectedChannelId = useStore((s) => s.views.selectedChannelId);
  const unreadCounts = useStore((s) => s.views.unreadCounts);
  const customChannels = useStore((s) => s.views.customChannels);
  const setSelectedChannel = useStore((s) => s.setSelectedChannel);
  const createChannel = useStore((s) => s.createChannel);
  const deleteChannel = useStore((s) => s.deleteChannel);
  const sendCommand = useStore((s) => s.sendCommand);
  const connectionState = useStore((s) => s.connection.state);
  const setCenterView = useStore((s) => s.setCenterView);
  const setSelectedAgentId = useStore((s) => s.setSelectedAgentId);

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showAtAllConfirm, setShowAtAllConfirm] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);

  // Determine the current channel name for prefixing messages
  const getChannelName = (): string => {
    if (!selectedChannelId) return '#all';

    // Check if it's a custom channel
    const customChannel = customChannels.find((c) => c.id === selectedChannelId);
    if (customChannel) return `#${customChannel.name}`;

    // Check if it's the planner
    if (planner?.plannerId === selectedChannelId) return '@planner';

    // Check if it's an agent
    const agent = agents.find((a) => a.agentId === selectedChannelId);
    if (agent) return `@${agent.name}`;

    return '#channel';
  };

  // Check if the current channel is an agent channel (auto-target)
  const getAutoTargetAgentId = (): string | null => {
    if (!selectedChannelId) return null;

    // Check if it's the planner
    if (planner?.plannerId === selectedChannelId) return selectedChannelId;

    // Check if it's an agent
    const agent = agents.find((a) => a.agentId === selectedChannelId);
    if (agent) return agent.agentId;

    return null;
  };

  // Filter messages by selected channel
  const filteredMessages = useMemo(() => {
    if (!selectedChannelId) return messages; // "All" shows everything

    return messages.filter(
      (msg) =>
        msg.sender.id === selectedChannelId || // From agent
        msg.target?.ids?.includes(selectedChannelId) || // To agent
        msg.target?.kind === 'all' // Broadcast
    );
  }, [messages, selectedChannelId]);

  const handleInputChange = (value: string) => {
    setInput(value);

    // Find the last @ and extract query after it
    const lastAtIndex = value.lastIndexOf('@');
    if (lastAtIndex >= 0) {
      const afterAt = value.slice(lastAtIndex + 1);
      if (!afterAt.includes(' ')) {
        const filtered = getMentionSuggestions(afterAt, agents, !!planner?.running);
        setSuggestions(filtered);
        setShowSuggestions(filtered.length > 0);
        setSelectedIndex(0);
        return;
      }
    }
    setShowSuggestions(false);
  };

  const insertSuggestion = (mention: string) => {
    const lastAtIndex = input.lastIndexOf('@');
    const newInput = input.slice(0, lastAtIndex) + mention + ' ';
    setInput(newInput);
    setShowSuggestions(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && suggestions.length > 0) {
      e.preventDefault();
      insertSuggestion(suggestions[selectedIndex]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  // Get all agents including planner for @all
  const getAllAgentIds = (): string[] => {
    const ids = agents.map((a) => a.agentId);
    if (planner?.plannerId) {
      ids.push(planner.plannerId);
    }
    return ids;
  };

  // Actually send the message to the specified targets
  const sendMessageToAgents = async (message: string, targetIds: Set<string>) => {
    setIsSending(true);

    try {
      // Get channel name for prefixing
      const channelName = getChannelName();

      // Strip @ mentions from the message before sending
      const cleanMessage = stripMentions(message);

      // 1. Post to chat (for logging/display) - keep original message with mentions
      await sendCommand({
        type: 'chat:post',
        content: message,
        target:
          targetIds.size > 0
            ? { kind: 'agent', ids: Array.from(targetIds) }
            : undefined,
      });

      // 2. Send directly to agent terminals via pty:input
      const ws = useStore.getState()._ws;
      if (ws?.readyState === WebSocket.OPEN && targetIds.size > 0) {
        // Only add channel prefix for custom channels or "All" with explicit mentions
        // Agent-specific channels don't need a prefix
        const isAgentChannel = getAutoTargetAgentId() !== null;
        const terminalMessage = isAgentChannel ? cleanMessage : `[channel: ${channelName}]: ${cleanMessage}`;

        for (const agentId of targetIds) {
          // Strategy: Send message text first, then send Enter separately with a small delay
          // This mimics how a user would type: characters first, then press Enter
          // (Some CLIs like Claude Code need this separation to process input correctly)

          // Step 1: Send the message text (without Enter)
          ws.send(JSON.stringify({
            type: 'pty:input',
            agentId,
            data: terminalMessage,
          }));

          // Step 2: Send Enter key after a short delay (50ms)
          // This gives the CLI time to process the characters before receiving Enter
          setTimeout(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: 'pty:input',
                agentId,
                data: '\r',
              }));
            }
          }, 50);
        }
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      setInput(message);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;

    const message = input.trim();

    // Parse @ mentions from the message
    const mentions = parseMentions(message, agents, planner?.plannerId ?? null);
    const targetIds = new Set<string>();
    mentions.forEach((m) => m.resolvedIds.forEach((id) => targetIds.add(id)));

    // Auto-target agent if we're in an agent-specific channel and no explicit mentions
    const autoTargetId = getAutoTargetAgentId();
    if (targetIds.size === 0 && autoTargetId) {
      // In agent-specific channel with no mentions - send directly to that agent
      targetIds.add(autoTargetId);
      setInput('');
      await sendMessageToAgents(message, targetIds);
      return;
    }

    // If no targets identified and not in agent-specific channel, show confirmation for @all
    if (targetIds.size === 0) {
      const allAgentIds = getAllAgentIds();
      if (allAgentIds.length > 0) {
        // Show confirmation modal before sending to all
        setPendingMessage(message);
        setShowAtAllConfirm(true);
        return;
      }
    }

    // Has explicit mentions - send directly
    setInput('');
    await sendMessageToAgents(message, targetIds);
  };

  // Handle confirmation from @all modal
  const handleAtAllConfirm = async () => {
    if (!pendingMessage) return;

    setShowAtAllConfirm(false);
    const message = pendingMessage;
    setPendingMessage(null);
    setInput('');

    // Send to all agents including planner
    const allTargetIds = new Set(getAllAgentIds());
    await sendMessageToAgents(message, allTargetIds);
  };

  const handleAtAllCancel = () => {
    setShowAtAllConfirm(false);
    setPendingMessage(null);
    // Don't clear input so user can edit their message
  };

  // Handle agent click - navigate to workspace and select the agent
  const handleSelectAgent = (agentId: string) => {
    setSelectedAgentId(agentId);
    setCenterView('workspace');
  };

  const isConnected = connectionState === 'connected';

  return (
    <div className="flex flex-col h-full">
      {/* ═══ Channel List ═══ */}
      <div className="px-3 pt-4 pb-2 border-b border-border-subtle">
        <ChannelList
          agents={agents}
          planner={planner}
          customChannels={customChannels}
          selectedChannelId={selectedChannelId}
          unreadCounts={unreadCounts}
          onSelectChannel={setSelectedChannel}
          onCreateChannel={createChannel}
          onDeleteChannel={deleteChannel}
          onSelectAgent={handleSelectAgent}
        />
      </div>

      {/* ═══ Messages ═══ */}
      <div className="flex-1 overflow-auto p-6">
        {filteredMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in">
            <div className="w-16 h-16 rounded-2xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
              <MessageSquare size={32} className="text-text-muted" />
            </div>
            <p className="text-[15px] font-medium text-text-secondary mb-3">No Messages Yet</p>
            <p className="text-[13px] text-text-muted max-w-[260px] leading-relaxed">
              Use @mentions to send messages to agents. Try @1, @planner, or @all.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filteredMessages.map((msg, index) => (
              <div
                key={msg.messageId}
                className={`rounded-xl p-5 animate-fade-in-up ${
                  msg.sender.kind === 'human'
                    ? 'bg-accent/10 border border-accent/20 ml-8'
                    : 'bg-bg-tertiary border border-border-subtle mr-8'
                }`}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="flex items-center gap-2.5 text-[12px] font-medium text-text-secondary">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                        msg.sender.kind === 'human' ? 'bg-accent/20' : 'bg-bg-elevated'
                      }`}
                    >
                      {msg.sender.kind === 'human' ? <User size={12} /> : <Bot size={12} />}
                    </div>
                    {msg.sender.id}
                  </span>
                  <span className="text-[11px] text-text-muted font-mono">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="text-[14px] text-text-primary whitespace-pre-wrap leading-relaxed">
                  {msg.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ═══ Input ═══ */}
      <form className="relative p-6 border-t border-border-subtle bg-bg-primary/30" onSubmit={handleSubmit}>
        {showSuggestions && (
          <MentionAutocomplete
            suggestions={suggestions}
            selectedIndex={selectedIndex}
            agents={agents}
            onSelect={insertSuggestion}
            onClose={() => setShowSuggestions(false)}
          />
        )}
        <div className="flex gap-4">
          <input
            type="text"
            value={input}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isConnected ? 'Type @1, @planner, or @all to mention agents...' : 'Connecting...'}
            disabled={!isConnected || isSending}
            className="flex-1 px-5 py-4 bg-bg-tertiary border border-border-subtle rounded-xl text-[14px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all disabled:opacity-40"
          />
          <button
            type="submit"
            disabled={!isConnected || isSending || !input.trim()}
            className="px-5 py-4 bg-accent hover:bg-accent-light text-bg-base rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-sm hover:shadow-md hover:shadow-accent/20"
          >
            <Send size={20} />
          </button>
        </div>
      </form>

      {/* ═══ @all Confirmation Modal ═══ */}
      {showAtAllConfirm && pendingMessage && (
        <AtAllConfirmModal
          message={pendingMessage}
          activeAgents={[
            // Include planner as an "agent" in the list if running
            ...(planner?.running && planner.plannerId
              ? [{ agentId: planner.plannerId, name: 'Planner', type: 'planner', status: 'running' as const }]
              : []),
            ...agents,
          ]}
          onConfirm={handleAtAllConfirm}
          onCancel={handleAtAllCancel}
        />
      )}
    </div>
  );
}

function TasksPanel() {
  const tasks = useStore((s) => s.views.tasks);
  const sendCommand = useStore((s) => s.sendCommand);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const handleCreateTask = async (data: {
    title: string;
    description: string;
    acceptanceCriteria: string[];
  }) => {
    try {
      await sendCommand({
        type: 'task:create',
        ...data,
      });
      setShowCreateModal(false);
    } catch (error) {
      console.error('Failed to create task:', error);
    }
  };

  const tasksByStatus = {
    proposed: tasks.filter((t) => t.status === 'proposed'),
    in_progress: tasks.filter((t) => t.status === 'in_progress'),
    verify: tasks.filter((t) => t.status === 'verify'),
    done: tasks.filter((t) => t.status === 'done'),
  };

  return (
    <div className="flex flex-col h-full">
      {/* ═══ Header ═══ */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
        <span className="text-[13px] text-text-muted font-medium">{tasks.length} tasks</span>
        <button
          className="flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-accent hover:bg-accent/10 rounded-xl transition-colors"
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={16} />
          Create
        </button>
      </div>

      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 text-center p-8 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
            <ListTodo size={32} className="text-text-muted" />
          </div>
          <p className="text-[15px] font-medium text-text-secondary mb-2">No Tasks Yet</p>
          <p className="text-[13px] text-text-muted mb-6 leading-relaxed max-w-[240px]">
            Create a task or chat with the planner to generate tasks.
          </p>
          <button
            className="flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-accent text-bg-base rounded-xl hover:bg-accent-light transition-colors shadow-sm"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus size={16} />
            Create Task
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-5 space-y-5">
          <TaskLane title="Proposed" tasks={tasksByStatus.proposed} status="proposed" />
          <TaskLane title="In Progress" tasks={tasksByStatus.in_progress} status="in_progress" />
          <TaskLane title="Verify" tasks={tasksByStatus.verify} status="verify" />
          <TaskLane title="Done" tasks={tasksByStatus.done} status="done" />
        </div>
      )}

      {showCreateModal && (
        <TaskCreateModal
          onSubmit={handleCreateTask}
          onCancel={() => setShowCreateModal(false)}
        />
      )}
    </div>
  );
}

const statusConfig: Record<string, { border: string; badge: string }> = {
  proposed: { border: 'border-l-text-muted', badge: 'bg-bg-elevated text-text-muted' },
  in_progress: { border: 'border-l-accent', badge: 'bg-accent/15 text-accent' },
  verify: { border: 'border-l-amber', badge: 'bg-amber/15 text-amber' },
  done: { border: 'border-l-emerald', badge: 'bg-emerald/15 text-emerald' },
};

function TaskLane({ title, tasks, status }: { title: string; tasks: any[]; status: string }) {
  if (tasks.length === 0) return null;

  const config = statusConfig[status] || statusConfig.proposed;

  return (
    <div>
      <div className="flex items-center gap-3 mb-3">
        <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">{title}</span>
        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${config.badge}`}>
          {tasks.length}
        </span>
      </div>
      <div className="space-y-3">
        {tasks.map((task, index) => (
          <div
            key={task.taskId}
            className={`p-4 rounded-xl bg-bg-tertiary/50 border border-border-subtle border-l-[3px] hover:bg-bg-tertiary transition-colors animate-fade-in-up ${config.border}`}
            style={{ animationDelay: `${index * 30}ms` }}
          >
            <div className="text-[14px] font-medium text-text-primary leading-snug">{task.title}</div>
            {task.assignedTo && (
              <div className="flex items-center gap-2 mt-3 text-[12px] text-text-muted">
                <Bot size={12} className="text-accent" />
                <span>{task.assignedTo}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function KnowledgePanel() {
  const entries = useStore((s) => s.views.knowledge);
  const sendCommand = useStore((s) => s.sendCommand);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEntry, setNewEntry] = useState({ title: '', content: '', tags: '' });

  const handleAddEntry = async () => {
    if (!newEntry.title.trim() || !newEntry.content.trim()) return;

    try {
      await sendCommand({
        type: 'knowledge:update',
        title: newEntry.title.trim(),
        content: newEntry.content.trim(),
        tags: newEntry.tags.split(',').map(t => t.trim()).filter(Boolean),
      });
      setNewEntry({ title: '', content: '', tags: '' });
      setShowAddModal(false);
    } catch (error) {
      console.error('Failed to add knowledge entry:', error);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* ═══ Header ═══ */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
        <span className="text-[13px] text-text-muted font-medium">{entries.length} entries</span>
        <button
          className="flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-accent hover:bg-accent/10 rounded-xl transition-colors"
          onClick={() => setShowAddModal(true)}
        >
          <Plus size={16} />
          Add
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 text-center p-8 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-bg-tertiary border border-border-subtle flex items-center justify-center mb-5">
            <BookOpen size={32} className="text-text-muted" />
          </div>
          <p className="text-[15px] font-medium text-text-secondary mb-2">No Entries Yet</p>
          <p className="text-[13px] text-text-muted mb-6 leading-relaxed max-w-[240px]">
            Add notes, decisions, and learnings here.
          </p>
          <button
            className="flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium bg-accent text-bg-base rounded-xl hover:bg-accent-light transition-colors shadow-sm"
            onClick={() => setShowAddModal(true)}
          >
            <Plus size={16} />
            Add Entry
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-5 space-y-4">
          {entries.map((entry, index) => (
            <div
              key={entry.entryId}
              className="p-5 rounded-xl bg-bg-tertiary/50 border border-border-subtle hover:bg-bg-tertiary transition-colors cursor-pointer animate-fade-in-up"
              style={{ animationDelay: `${index * 30}ms` }}
            >
              <div className="text-[14px] font-medium text-text-primary mb-2">{entry.title}</div>
              <div className="text-[13px] text-text-secondary line-clamp-2 leading-relaxed">
                {entry.content.slice(0, 100)}
                {entry.content.length > 100 ? '...' : ''}
              </div>
              {entry.tags && entry.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {entry.tags.map(tag => (
                    <span key={tag} className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-bg-elevated text-text-muted border border-border-subtle">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ═══ Add Entry Modal ═══ */}
      {showAddModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-[1000] animate-fade-in"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-bg-secondary border border-border-subtle rounded-2xl shadow-2xl shadow-black/40 w-full max-w-[540px] animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* ═══ Header ═══ */}
            <div
              className="flex items-center justify-between border-b border-border-subtle bg-gradient-to-b from-bg-tertiary/50 to-transparent"
              style={{ padding: '28px 32px' }}
            >
              <div>
                <h3 className="text-[20px] font-semibold text-text-primary tracking-tight">Add Knowledge Entry</h3>
                <p className="text-[14px] text-text-muted" style={{ marginTop: '6px' }}>Capture notes, decisions, or learnings</p>
              </div>
              <button
                className="p-3 rounded-xl text-text-muted hover:text-text-primary hover:bg-bg-hover transition-all"
                onClick={() => setShowAddModal(false)}
              >
                <X size={22} />
              </button>
            </div>

            {/* ═══ Form Body ═══ */}
            <div style={{ padding: '32px' }}>
              {/* Title Field */}
              <div style={{ marginBottom: '32px' }}>
                <label
                  className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest"
                  style={{ marginBottom: '12px' }}
                >
                  Title <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  value={newEntry.title}
                  onChange={(e) => setNewEntry({ ...newEntry, title: e.target.value })}
                  placeholder="Entry title"
                  autoFocus
                  className="w-full bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all"
                  style={{ padding: '16px 20px' }}
                />
              </div>

              {/* Content Field */}
              <div style={{ marginBottom: '32px' }}>
                <label
                  className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest"
                  style={{ marginBottom: '12px' }}
                >
                  Content <span className="text-error">*</span>
                </label>
                <textarea
                  value={newEntry.content}
                  onChange={(e) => setNewEntry({ ...newEntry, content: e.target.value })}
                  placeholder="Write your note here..."
                  rows={5}
                  className="w-full bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none resize-none transition-all leading-relaxed"
                  style={{ padding: '16px 20px' }}
                />
              </div>

              {/* Tags Field */}
              <div>
                <label
                  className="block text-[11px] font-bold text-text-secondary uppercase tracking-widest"
                  style={{ marginBottom: '12px' }}
                >
                  Tags
                </label>
                <input
                  type="text"
                  value={newEntry.tags}
                  onChange={(e) => setNewEntry({ ...newEntry, tags: e.target.value })}
                  placeholder="architecture, decision, todo (comma separated)"
                  className="w-full bg-bg-tertiary border border-border-subtle rounded-xl text-[15px] text-text-primary placeholder:text-text-muted focus:border-accent focus:bg-bg-elevated focus:ring-2 focus:ring-accent/20 outline-none transition-all"
                  style={{ padding: '16px 20px' }}
                />
              </div>
            </div>

            {/* ═══ Footer Actions ═══ */}
            <div
              className="flex justify-end gap-4 border-t border-border-subtle bg-bg-primary/40 rounded-b-2xl"
              style={{ padding: '24px 32px' }}
            >
              <button
                className="text-[14px] font-medium text-text-secondary hover:text-text-primary bg-bg-tertiary border border-border-subtle rounded-xl hover:bg-bg-hover transition-all"
                style={{ padding: '14px 24px' }}
                onClick={() => setShowAddModal(false)}
              >
                Cancel
              </button>
              <button
                className="text-[14px] font-semibold text-bg-base bg-accent hover:bg-accent-light rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed shadow-md shadow-accent/20 hover:shadow-lg hover:shadow-accent/30"
                style={{ padding: '14px 24px' }}
                onClick={handleAddEntry}
                disabled={!newEntry.title.trim() || !newEntry.content.trim()}
              >
                Add Entry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
