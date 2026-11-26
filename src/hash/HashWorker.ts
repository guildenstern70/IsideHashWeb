//
// Iside Hash
//
// (C) 2026 Alessio Saltarin
// Licensed with ISC (see LICENSE)
//

import { md5, ripemd160 } from '@noble/hashes/legacy.js'
import { sha256, sha512 } from '@noble/hashes/sha2.js'
import { keccak_256, sha3_256, shake128, shake256 } from '@noble/hashes/sha3.js'
import { bytesToHex } from '@noble/hashes/utils.js'

export const ALGORITHMS = [
  'md5',
  'ripemd160',
  'sha256',
  'sha512',
  'sha3-256',
  'keccak256',
  'shake128',
  'shake256',
] as const

export type Algorithm = (typeof ALGORITHMS)[number]
export type HashResult = Partial<Record<Algorithm, string>>

export interface HashOptions {
  /** Output length in bytes for SHAKE128 / SHAKE256 (defaults: 16 and 32). */
  shakeOutputBytes?: Partial<Record<'shake128' | 'shake256', number>>
}

/** Minimal incremental hasher interface shared by all algorithms. */
interface Hasher {
  update(data: Uint8Array): unknown
  digest(): Uint8Array
}

const DEFAULT_CHUNK_SIZE = 4 * 1024 * 1024

function createHasher(algorithm: Algorithm, options: HashOptions): Hasher {
  switch (algorithm) {
    case 'md5':
      return md5.create()
    case 'ripemd160':
      return ripemd160.create()
    case 'sha256':
      return sha256.create()
    case 'sha512':
      return sha512.create()
    case 'sha3-256':
      return sha3_256.create()
    case 'keccak256':
      return keccak_256.create()
    case 'shake128':
      return shake128.create({ dkLen: options.shakeOutputBytes?.shake128 ?? 16 })
    case 'shake256':
      return shake256.create({ dkLen: options.shakeOutputBytes?.shake256 ?? 32 })
    default:
      throw new Error(`Unsupported algorithm: ${algorithm satisfies never}`)
  }
}

/**
 * Computes several hashes in a single pass over the input.
 * Feed data with `update()` (in as many chunks as you like), then call `digest()`.
 */
export class HashWorker {
  private readonly hashers: [Algorithm, Hasher][]
  private finished = false

  constructor(
    algorithms: readonly Algorithm[] = ALGORITHMS,
    options: HashOptions = {},
  ) {
    if (algorithms.length === 0) throw new Error('At least one algorithm is required')
    this.hashers = [...new Set(algorithms)].map((a) => [a, createHasher(a, options)])
  }

  update(data: Uint8Array | string): this {
    if (this.finished) throw new Error('Hash already finalized')
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
    for (const [, hasher] of this.hashers) hasher.update(bytes)
    return this
  }

  /** Returns lowercase hex digests keyed by algorithm. Can be called once. */
  digest(): HashResult {
    if (this.finished) throw new Error('Hash already finalized')
    this.finished = true
    const result: HashResult = {}
    for (const [algorithm, hasher] of this.hashers) {
      result[algorithm] = bytesToHex(hasher.digest())
    }
    return result
  }

  /** Hashes a text (UTF-8 encoded). */
  static hashText(
    text: string,
    algorithms: readonly Algorithm[] = ALGORITHMS,
    options: HashOptions = {},
  ): HashResult {
    return new HashWorker(algorithms, options).update(text).digest()
  }

  /** Hashes a File/Blob chunk by chunk, so large files are never fully in memory. */
  static async hashBlob(
    blob: Blob,
    algorithms: readonly Algorithm[] = ALGORITHMS,
    options: HashOptions & {
      chunkSize?: number
      /** Called with a value in [0, 1] after each chunk. */
      onProgress?: (fraction: number) => void
      signal?: AbortSignal
    } = {},
  ): Promise<HashResult> {
    const { chunkSize = DEFAULT_CHUNK_SIZE, onProgress, signal } = options
    const worker = new HashWorker(algorithms, options)
    for (let offset = 0; offset < blob.size; offset += chunkSize) {
      signal?.throwIfAborted()
      const buffer = await blob.slice(offset, offset + chunkSize).arrayBuffer()
      worker.update(new Uint8Array(buffer))
      onProgress?.(Math.min(1, (offset + chunkSize) / blob.size))
    }
    onProgress?.(1)
    return worker.digest()
  }
}
