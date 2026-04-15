export function detectRuntime(): 'node' | 'bun' {
  if (typeof (globalThis as any).Bun !== 'undefined') {
    return 'bun'
  }
  return 'node'
}
