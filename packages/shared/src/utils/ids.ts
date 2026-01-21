/**
 * ID generation utilities
 * Works in both Node.js and browser environments
 */

function getRandomBytes(length: number): Uint8Array {
  // Use Web Crypto API (available in browsers and modern Node.js)
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    const array = new Uint8Array(length);
    globalThis.crypto.getRandomValues(array);
    return array;
  }
  // Fallback for older Node.js environments
  throw new Error('No crypto support available');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateId(prefix: string = ''): string {
  const bytes = getRandomBytes(8);
  const id = bytesToHex(bytes);
  return prefix ? `${prefix}_${id}` : id;
}

export function generateRunId(): string {
  const now = new Date();
  const date = now.toISOString().split('T')[0];
  const time = now.toTimeString().split(' ')[0].replace(/:/g, '');
  return `run_${date}_${time}`;
}

export function generateTaskId(): string {
  return generateId('T');
}

export function generateMessageId(): string {
  return generateId('M');
}

export function generateLeaseId(): string {
  return generateId('L');
}

export function generateCheckpointId(): string {
  return generateId('CP');
}

export function generateVerificationId(): string {
  return generateId('V');
}

export function generateIntegrationId(): string {
  return generateId('I');
}

export function generatePlanId(): string {
  return generateId('P');
}

export function generateKnowledgeEntryId(): string {
  return generateId('K');
}

export function generateAgentId(): string {
  return generateId('A');
}
