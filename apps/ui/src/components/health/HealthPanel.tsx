import { useEffect, useState } from 'react';
import { AlertTriangle, WifiOff } from 'lucide-react';
import { useStore } from '../../store/index.js';

interface HealthInfo {
  status: 'healthy' | 'degraded' | 'stopped';
  version: string;
  uptime: number;
  runId: string | null;
  lastSeq: number;
  connectedClients: number;
}

interface ErrorEntry {
  timestamp: string;
  message: string;
  type: string;
}

export function HealthPanel() {
  const connectionState = useStore((s) => s.connection.state);
  const { agents } = useStore((s) => s.views);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [errors, setErrors] = useState<ErrorEntry[]>([]);

  useEffect(() => {
    // Fetch health info periodically
    const fetchHealth = async () => {
      try {
        const response = await fetch(`http://localhost:47800/health`);
        const data = await response.json();
        setHealth(data);
      } catch (error) {
        setHealth(null);
      }
    };

    fetchHealth();
    const interval = setInterval(fetchHealth, 5000);
    return () => clearInterval(interval);
  }, []);

  const formatUptime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  };

  const getStatusColor = () => {
    if (!health || connectionState !== 'connected') return 'status-offline';
    switch (health.status) {
      case 'healthy':
        return 'status-healthy';
      case 'degraded':
        return 'status-degraded';
      default:
        return 'status-offline';
    }
  };

  const activeAgents = agents.filter((a) => a.status === 'running').length;

  return (
    <div className="health-panel">
      <div className="health-header">
        <h3>Health</h3>
        <span className={`status-indicator ${getStatusColor()}`}>
          {connectionState === 'connected'
            ? health?.status || 'checking'
            : 'disconnected'}
        </span>
      </div>

      <div className="health-content">
        {!health ? (
          <div className="health-offline">
            <WifiOff className="offline-icon" size={32} />
            <span>Engine not responding</span>
          </div>
        ) : (
          <>
            <div className="health-stats">
              <div className="stat-item">
                <span className="stat-label">Version</span>
                <span className="stat-value">{health.version}</span>
              </div>

              <div className="stat-item">
                <span className="stat-label">Uptime</span>
                <span className="stat-value">{formatUptime(health.uptime)}</span>
              </div>

              <div className="stat-item">
                <span className="stat-label">Run ID</span>
                <span className="stat-value mono">
                  {health.runId?.slice(0, 12) || 'N/A'}
                </span>
              </div>

              <div className="stat-item">
                <span className="stat-label">Events</span>
                <span className="stat-value">{health.lastSeq}</span>
              </div>

              <div className="stat-item">
                <span className="stat-label">Clients</span>
                <span className="stat-value">{health.connectedClients}</span>
              </div>

              <div className="stat-item">
                <span className="stat-label">Active Agents</span>
                <span className="stat-value">{activeAgents}</span>
              </div>
            </div>

            {errors.length > 0 && (
              <div className="health-errors">
                <h4><AlertTriangle size={14} /> Recent Errors</h4>
                {errors.map((error, index) => (
                  <div key={index} className="error-item">
                    <span className="error-time">
                      {new Date(error.timestamp).toLocaleTimeString()}
                    </span>
                    <span className="error-type">{error.type}</span>
                    <span className="error-message">{error.message}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
