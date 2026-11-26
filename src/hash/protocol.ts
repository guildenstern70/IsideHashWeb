import type { Algorithm, HashResult } from './HashWorker'

export type HashInput = { type: 'text'; text: string } | { type: 'file'; file: File }

export type WorkerRequest =
  | { type: 'hash'; id: number; input: HashInput; algorithms: Algorithm[] }
  | { type: 'cancel'; id: number }

export type WorkerResponse =
  | { type: 'progress'; id: number; value: number }
  | { type: 'result'; id: number; result: HashResult }
  | { type: 'error'; id: number; message: string }
