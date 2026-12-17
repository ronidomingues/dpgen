// Tipos mínimos da implementação de referência, só para os testes em TypeScript.
export function generatePassword(input: {
  master: string
  service: string
  login: string
  counter: number
  policy: {
    length: number
    lower: boolean
    upper: boolean
    digits: boolean
    symbols: boolean
    symbolSet: 'safe' | 'extended' | 'limited'
    excludeAmbiguous: boolean
  }
  cost: 'fast' | 'balanced' | 'high'
}): string
export function buildSalt(service: string, login: string, counter: number, policy: unknown): Buffer
export function normalizeService(value: string): string
export function normalizeField(value: string): string
export function normalizeSecret(value: string): string
