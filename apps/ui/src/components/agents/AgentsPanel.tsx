import { useState } from 'react';
import { Bot } from 'lucide-react';
import { useStore } from '../../store/index.js';
import { AgentCard } from './AgentCard.js';
import { AgentTerminal } from './AgentTerminal.js';
import { SpawnAgentModal } from './SpawnAgentModal.js';
import { PlannerSection } from '../planner/PlannerSection.js';
import type { AgentView, AgentDefinition } from '@nexus/shared';

export function AgentsPanel() {
  const { agents } = useStore((s) => s.views);
  const config = useStore((s) => s.config);
  const sendCommand = useStore((s) => s.sendCommand);
  const [showSpawnModal, setShowSpawnModal] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<AgentView | null>(null);

  const fleetConfig: AgentDefinition[] = config?.fleet?.agents || [];

  const handleSpawnAgent = async (agentId: string, taskId?: string) => {
    await sendCommand({
      type: 'agent:spawn',
      agentId,
      taskId,
    });
    setShowSpawnModal(false);
  };

  const handleTerminateAgent = async (agentId: string) => {
    await sendCommand({
      type: 'agent:terminate',
      agentId,
      reason: 'user_request',
    });
    if (selectedAgent?.agentId === agentId) {
      setSelectedAgent(null);
    }
  };

  const runningAgents = agents.filter((a) => a.status === 'running');

  // Filter out planner type agents from the workers list
  const workerFleetConfig = fleetConfig.filter((fc: AgentDefinition) => fc.type !== 'planner');
  const workerIdleAgents = workerFleetConfig.filter(
    (fc: AgentDefinition) => !agents.some((a) => a.agentId === fc.id && a.status === 'running')
  );

  return (
    <div className="flex flex-col h-full bg-transparent">
      {/* Fleet Header */}
      <div className="flex items-center gap-3 py-3 px-4 border-b border-border-subtle bg-bg-tertiary">
        <h3 className="m-0 text-[13px] font-semibold text-text-primary">
          Fleet
        </h3>
      </div>

      {/* Planner Subsection */}
      <PlannerSection />

      {/* Workers Subsection */}
      <div className="flex items-center gap-3 py-2 px-4 border-b border-border-subtle">
        <h4 className="m-0 text-[12px] font-medium text-text-secondary flex items-center gap-2">
          <span className="w-[5px] h-[5px] bg-emerald rounded-full" />
          Workers
        </h4>
        <div className="flex gap-2 ml-auto">
          <span className="text-[11px] font-medium py-1 px-2 rounded-full font-mono bg-[rgba(52,211,153,0.15)] text-emerald">
            {runningAgents.length} active
          </span>
          <span className="text-[11px] font-medium py-1 px-2 rounded-full font-mono bg-bg-elevated text-text-muted">
            {workerIdleAgents.length} idle
          </span>
        </div>
        <button
          className="py-2 px-3 bg-gradient-to-br from-accent to-accent-dark rounded-md text-[11px] font-semibold text-white shadow-[0_2px_6px_var(--color-accent-glow)] transition-all duration-200 hover:from-accent-light hover:to-accent hover:shadow-[0_4px_10px_var(--color-accent-glow)] hover:-translate-y-px"
          onClick={() => setShowSpawnModal(true)}
        >
          + Spawn
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 scrollbar-thin scrollbar-thumb-border-strong scrollbar-track-transparent">
        {agents.length === 0 && workerIdleAgents.length === 0 && (
          <div className="flex flex-col items-center justify-center p-8 text-center text-text-muted text-[13px]">
            <Bot size={24} className="opacity-50 mb-3" />
            <p>No worker agents configured. Add agents to fleet.json</p>
          </div>
        )}

        {runningAgents.map((agent) => (
          <AgentCard
            key={agent.agentId}
            agent={agent}
            onSelect={() => setSelectedAgent(agent)}
            onTerminate={() => handleTerminateAgent(agent.agentId)}
            isSelected={selectedAgent?.agentId === agent.agentId}
          />
        ))}

        {workerIdleAgents.map((agentDef) => (
          <AgentCard
            key={agentDef.id}
            agent={{
              agentId: agentDef.id,
              name: agentDef.name,
              type: agentDef.type,
              status: 'idle',
            }}
            onSelect={() => {}}
            onSpawn={() => handleSpawnAgent(agentDef.id)}
          />
        ))}
      </div>

      {selectedAgent && (
        <div className="border-t border-border-subtle max-h-[45%] overflow-hidden bg-bg-secondary">
          <AgentTerminal agent={selectedAgent} />
        </div>
      )}

      {showSpawnModal && (
        <SpawnAgentModal
          availableAgents={workerIdleAgents}
          onSpawn={handleSpawnAgent}
          onCancel={() => setShowSpawnModal(false)}
        />
      )}
    </div>
  );
}
