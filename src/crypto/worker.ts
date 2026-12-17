/// <reference lib="webworker" />

/**
 * Argon2id com 64 MiB trava a thread principal por 1–2 s num celular mediano —
 * tempo suficiente para o navegador acusar "página não responde". Rodando aqui,
 * a UI continua fluida e mostra o progresso.
 *
 * Efeito colateral bem-vindo: a senha-mestra vive na memória deste worker. A
 * página o encerra (`terminate`) assim que a derivação ou a conferência termina
 * e em "Limpar tudo".
 */

import { DerivationError, fingerprintBytes, generatePassword } from './derive'
import type { WorkerRequest, WorkerResponse } from './worker-protocol'

const ctx = self as unknown as DedicatedWorkerGlobalScope

ctx.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data
  const startedAt = performance.now()
  try {
    if (request.op === 'fingerprint') {
      const bytes = await fingerprintBytes(request.master)
      const response: WorkerResponse = { op: 'fingerprint', id: request.id, ok: true, bytes }
      ctx.postMessage(response)
      return
    }
    const password = await generatePassword(request.input)
    const response: WorkerResponse = {
      op: 'derive',
      id: request.id,
      ok: true,
      password,
      elapsedMs: Math.round(performance.now() - startedAt),
    }
    ctx.postMessage(response)
  } catch (error) {
    const response: WorkerResponse = {
      op: request.op,
      id: request.id,
      ok: false,
      kind: error instanceof DerivationError ? error.kind : 'unknown',
      message: error instanceof Error ? error.message : String(error),
    }
    ctx.postMessage(response)
  }
}
