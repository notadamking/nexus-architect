import { join } from 'path';
import { readFile, writeFile } from 'fs/promises';
import {
  type NexusConfig,
  type FleetConfig,
  type UIConfig,
  type PolicyConfig,
  type AllConfigs,
  NexusConfigSchema,
  FleetConfigSchema,
  UIConfigSchema,
  PolicyConfigSchema,
  DEFAULT_NEXUS_CONFIG,
  DEFAULT_FLEET_CONFIG,
  DEFAULT_UI_CONFIG,
  DEFAULT_POLICY_CONFIG,
  SCHEMA_VERSION,
} from '@nexus/shared';

export interface SchemaVersionStatus {
  currentVersion: string;
  expectedVersion: string;
  compatible: boolean;
  message: string;
}

export class ConfigManager {
  private nexusDir: string;
  private nexusConfig: NexusConfig = DEFAULT_NEXUS_CONFIG;
  private fleetConfig: FleetConfig = DEFAULT_FLEET_CONFIG;
  private uiConfig: UIConfig = DEFAULT_UI_CONFIG;
  private policyConfig: PolicyConfig = DEFAULT_POLICY_CONFIG;

  constructor(nexusDir: string) {
    this.nexusDir = nexusDir;
  }

  get configDir(): string {
    return join(this.nexusDir, 'config');
  }

  async load(): Promise<void> {
    await Promise.all([
      this.loadNexusConfig(),
      this.loadFleetConfig(),
      this.loadUIConfig(),
      this.loadPolicyConfig(),
    ]);
  }

  private async loadNexusConfig(): Promise<void> {
    try {
      const content = await readFile(
        join(this.configDir, 'nexus.json'),
        'utf-8'
      );
      const parsed = JSON.parse(content);
      this.nexusConfig = NexusConfigSchema.parse(parsed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new Error(`Invalid nexus.json: ${error}`);
      }
    }
  }

  private async loadFleetConfig(): Promise<void> {
    try {
      const content = await readFile(
        join(this.configDir, 'fleet.json'),
        'utf-8'
      );
      const parsed = JSON.parse(content);
      this.fleetConfig = FleetConfigSchema.parse(parsed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new Error(`Invalid fleet.json: ${error}`);
      }
    }
  }

  private async loadUIConfig(): Promise<void> {
    try {
      const content = await readFile(
        join(this.configDir, 'ui.json'),
        'utf-8'
      );
      const parsed = JSON.parse(content);
      this.uiConfig = UIConfigSchema.parse(parsed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new Error(`Invalid ui.json: ${error}`);
      }
    }
  }

  private async loadPolicyConfig(): Promise<void> {
    try {
      const content = await readFile(
        join(this.configDir, 'policy.json'),
        'utf-8'
      );
      const parsed = JSON.parse(content);
      this.policyConfig = PolicyConfigSchema.parse(parsed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new Error(`Invalid policy.json: ${error}`);
      }
    }
  }

  getNexusConfig(): NexusConfig {
    return this.nexusConfig;
  }

  getFleetConfig(): FleetConfig {
    return this.fleetConfig;
  }

  getUIConfig(): UIConfig {
    return this.uiConfig;
  }

  getPolicyConfig(): PolicyConfig {
    return this.policyConfig;
  }

  getAll(): AllConfigs {
    return {
      nexus: this.nexusConfig,
      fleet: this.fleetConfig,
      ui: this.uiConfig,
      policy: this.policyConfig,
    };
  }

  async updateUIConfig(updates: Partial<UIConfig>): Promise<UIConfig> {
    // Deep merge updates with current config
    const merged = {
      ...this.uiConfig,
      panels: { ...this.uiConfig.panels, ...updates.panels },
      layout: { ...this.uiConfig.layout, ...updates.layout },
      views: { ...this.uiConfig.views, ...updates.views },
      tasksView: { ...this.uiConfig.tasksView, ...updates.tasksView },
      selections: { ...this.uiConfig.selections, ...updates.selections },
      openFilePaths: updates.openFilePaths ?? this.uiConfig.openFilePaths,
      activeFilePath: updates.activeFilePath !== undefined ? updates.activeFilePath : this.uiConfig.activeFilePath,
      atAllThreshold: updates.atAllThreshold ?? this.uiConfig.atAllThreshold,
    };

    const validated = UIConfigSchema.parse(merged);
    this.uiConfig = validated;

    await writeFile(
      join(this.configDir, 'ui.json'),
      JSON.stringify(validated, null, 2)
    );

    return this.uiConfig;
  }

  /**
   * Get the expected schema version from the shared package
   */
  getExpectedSchemaVersion(): string {
    return SCHEMA_VERSION;
  }

  /**
   * Read the schema version from the .nexus/VERSION file
   */
  async readStoredSchemaVersion(): Promise<string | null> {
    try {
      const versionPath = join(this.nexusDir, 'VERSION');
      const content = await readFile(versionPath, 'utf-8');
      return content.trim();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null; // No VERSION file exists
      }
      throw error;
    }
  }

  /**
   * Check schema version compatibility
   * Returns status indicating whether the stored version is compatible with expected
   */
  async checkSchemaVersion(): Promise<SchemaVersionStatus> {
    const expectedVersion = SCHEMA_VERSION;
    const storedVersion = await this.readStoredSchemaVersion();

    if (!storedVersion) {
      return {
        currentVersion: 'unknown',
        expectedVersion,
        compatible: true, // Allow if no VERSION file (first run or legacy)
        message: 'No VERSION file found. Assuming compatible (first run or legacy setup).',
      };
    }

    // Parse semver for comparison (major.minor.patch)
    const [storedMajor, storedMinor] = storedVersion.split('.').map(Number);
    const [expectedMajor, expectedMinor] = expectedVersion.split('.').map(Number);

    // Major version mismatch = incompatible
    if (storedMajor !== expectedMajor) {
      return {
        currentVersion: storedVersion,
        expectedVersion,
        compatible: false,
        message: `Major version mismatch: stored ${storedVersion}, expected ${expectedVersion}. Data migration may be required.`,
      };
    }

    // Minor version mismatch = warning but compatible
    if (storedMinor !== expectedMinor) {
      return {
        currentVersion: storedVersion,
        expectedVersion,
        compatible: true,
        message: `Minor version difference: stored ${storedVersion}, expected ${expectedVersion}. Some features may behave differently.`,
      };
    }

    // Versions match
    return {
      currentVersion: storedVersion,
      expectedVersion,
      compatible: true,
      message: 'Schema version is compatible.',
    };
  }

  /**
   * Write the current schema version to the .nexus/VERSION file
   * Called during initialization to establish version tracking
   */
  async writeSchemaVersion(): Promise<void> {
    const versionPath = join(this.nexusDir, 'VERSION');
    await writeFile(versionPath, SCHEMA_VERSION + '\n', 'utf-8');
  }
}
