import { useState } from 'react';
import { useStore } from '../../store/index.js';
import type { AgentDefinition } from '@nexus/shared';

interface SpawnAgentModalProps {
  availableAgents: AgentDefinition[];
  onSpawn: (agentId: string, taskId?: string) => void;
  onCancel: () => void;
}

export function SpawnAgentModal({
  availableAgents,
  onSpawn,
  onCancel,
}: SpawnAgentModalProps) {
  const { tasks } = useStore((s) => s.views);
  const [selectedAgent, setSelectedAgent] = useState<string>('');
  const [selectedTask, setSelectedTask] = useState<string>('');

  const availableTasks = tasks.filter(
    (t) => t.status === 'ready' || t.status === 'in_progress'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgent) return;
    onSpawn(selectedAgent, selectedTask || undefined);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-[4px] flex items-center justify-center z-[1000]" onClick={onCancel}>
      <div className="bg-bg-secondary border border-border rounded-lg shadow-lg p-6 max-w-[480px] w-full" onClick={(e) => e.stopPropagation()}>
        <h3 className="m-0 mb-4 text-[16px] font-semibold text-text-primary flex items-center gap-2 before:content-[''] before:w-[10px] before:h-[10px] before:bg-gradient-to-br before:from-emerald before:to-cyan before:rounded-full">
          Spawn Agent
        </h3>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block mb-2 text-[13px] font-medium text-text-secondary">Select Agent</label>
            {availableAgents.length === 0 ? (
              <p className="text-text-muted text-[13px] py-6 text-center bg-bg-tertiary rounded-lg border border-dashed border-border">
                No idle agents available
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {availableAgents.map((agent) => (
                  <label
                    key={agent.id}
                    className={`flex items-start gap-3 p-4 bg-bg-tertiary rounded-lg cursor-pointer border-2 border-transparent transition-all duration-200 hover:bg-bg-elevated hover:border-border ${
                      selectedAgent === agent.id ? 'border-accent bg-[rgba(99,102,241,0.05)] shadow-[0_0_20px_var(--color-accent-glow)]' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="agent"
                      value={agent.id}
                      checked={selectedAgent === agent.id}
                      onChange={(e) => setSelectedAgent(e.target.value)}
                      className="mt-1 accent-accent"
                    />
                    <div className="flex flex-col gap-1 flex-1">
                      <span className="font-semibold text-[13px] text-text-primary">{agent.name}</span>
                      <span className="text-[11px] text-accent-light capitalize">{agent.type}</span>
                      {agent.description && (
                        <span className="text-[13px] text-text-muted mt-1 leading-[1.5]">{agent.description}</span>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="mb-4">
            <label className="block mb-2 text-[13px] font-medium text-text-secondary">Assign to Task (optional)</label>
            <select
              value={selectedTask}
              onChange={(e) => setSelectedTask(e.target.value)}
              className="w-full p-3 bg-bg-tertiary border border-border rounded-md text-[13px] text-text-primary cursor-pointer transition-all duration-200 appearance-none bg-[url('data:image/svg+xml,%3Csvg_xmlns=%27http://www.w3.org/2000/svg%27_width=%2712%27_height=%2712%27_viewBox=%270_0_12_12%27%3E%3Cpath_fill=%27%236b7280%27_d=%27M3_4.5L6_7.5L9_4.5%27/%3E%3C/svg%3E')] bg-no-repeat bg-[right_12px_center] pr-8 hover:border-border-strong focus:outline-none focus:border-accent focus:shadow-[0_0_0_3px_var(--color-accent-glow)]"
            >
              <option value="">No task assignment</option>
              {availableTasks.map((task) => (
                <option key={task.taskId} value={task.taskId}>
                  {task.title} ({task.taskId.slice(0, 8)})
                </option>
              ))}
            </select>
            <p className="mt-2 text-[11px] text-text-muted italic">
              Assigning to a task creates an isolated git worktree
            </p>
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-border-subtle">
            <button
              type="button"
              className="py-3 px-5 bg-bg-tertiary border border-border rounded-md text-[13px] font-medium text-text-secondary transition-all duration-200 hover:bg-bg-elevated hover:border-border-strong hover:text-text-primary"
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="py-3 px-5 bg-gradient-to-br from-emerald to-[#059669] rounded-md font-semibold text-[13px] text-white shadow-[0_2px_8px_rgba(52,211,153,0.3)] transition-all duration-200 hover:from-[#4ade80] hover:to-emerald hover:shadow-[0_4px_12px_rgba(52,211,153,0.4)] hover:-translate-y-px disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
              disabled={!selectedAgent}
            >
              Spawn Agent
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
