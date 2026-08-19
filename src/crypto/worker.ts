/// <reference lib="webworker" />

/**
 * Argon2id com 64 MiB trava a thread principal por 1–2 s num celular mediano —
 * tempo suficiente para o navegador acusar "página não responde". Rodando aqui,
 * a UI continua fluida e mostra o progresso.
 *
 * Efeito colateral bem-vindo: a senha-mestra vive na memória deste worker, que
 * é descartado assim que o app termina.
 */

import { DerivationError, generatePassword } from './derive'
import type { DeriveRequest, DeriveResponse } from './worker-protocol'

const ctx = self as unknown as DedicatedWorkerGlobalScope

ctx.onmessage = async (event: MessageEvent<DeriveRequest>) => {
  const { id, input } = event.data
  const startedAt = performance.now()
  try {
    const password = await generatePassword(input)
    const response: DeriveResponse = {
      id,
      ok: true,
      password,
      elapsedMs: Math.round(performance.now() - startedAt),
    }
    ctx.postMessage(response)
  } catch (error) {
    const response: DeriveResponse = {
      id,
      ok: false,
      kind: error instanceof DerivationError ? error.kind : 'unknown',
      message: error instanceof Error ? error.message : String(error),
    }
    ctx.postMessage(response)
  }
}
