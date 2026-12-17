/**
 * Impressão digital da senha-mestra (conferência SOB DEMANDA).
 *
 * Três símbolos derivados da mestra. Servem para perceber um erro de digitação
 * ANTES de gerar: sem isso, uma mestra errada produz em silêncio uma senha
 * errada, e a pessoa só descobre no login.
 *
 * Endurecida depois da auditoria de segurança (2026-12-17). A versão anterior
 * usava HMAC-SHA-256 (rápido) e a atualizava a cada tecla: quem filmasse a tela
 * via a marca de cada prefixo da mestra e a recuperava caractere a caractere em
 * segundos. Agora:
 *   1. só é calculada quando a pessoa pede (botão) e some sozinha;
 *   2. nunca aparece enquanto se digita, então não há marca de prefixos;
 *   3. usa Argon2id no perfil padrão (64 MiB, 3 passagens) com um sal próprio, então
 *      testar um palpite contra a marca custa o mesmo que testar um palpite de senha
 *      (e não o de um HMAC).
 * Ainda são 24 bits visíveis da mestra completa: não fotografe nem compartilhe.
 */

import { ALGO_VERSION, DEFAULT_COST_PROFILE, type CostProfileId } from './spec'

export const FINGERPRINT_LABEL = `${ALGO_VERSION}:fingerprint`

/** Quantidade de formas disponíveis; o componente mapeia índice → SVG. */
export const FINGERPRINT_SHAPES = 16

/** Paleta legível nos dois temas. */
export const FINGERPRINT_COLORS = [
  '#F43F5E',
  '#FB7185',
  '#F97316',
  '#F59E0B',
  '#EAB308',
  '#84CC16',
  '#22C55E',
  '#10B981',
  '#14B8A6',
  '#06B6D4',
  '#0EA5E9',
  '#6366F1',
  '#8B5CF6',
  '#A855F7',
  '#D946EF',
  '#EC4899',
] as const

export interface FingerprintGlyph {
  shape: number
  color: string
}

/** Perfil de custo da marca: o padrão, o mesmo que um palpite de senha comum custa ao atacante. */
export const FINGERPRINT_COST: CostProfileId = DEFAULT_COST_PROFILE

/** Quantos bytes da derivação a marca usa: 2 por símbolo (forma e cor). */
export const FINGERPRINT_BYTES = 6

/** Converte os bytes derivados (ver `fingerprintBytes` em derive.ts) nos três símbolos. */
export function glyphsFromBytes(bytes: Uint8Array): FingerprintGlyph[] {
  if (bytes.length < FINGERPRINT_BYTES) throw new RangeError('bytes insuficientes')
  const glyphs: FingerprintGlyph[] = []
  for (let i = 0; i < 3; i += 1) {
    glyphs.push({
      shape: bytes[i * 2]! % FINGERPRINT_SHAPES,
      color: FINGERPRINT_COLORS[bytes[i * 2 + 1]! % FINGERPRINT_COLORS.length]!,
    })
  }
  return glyphs
}
