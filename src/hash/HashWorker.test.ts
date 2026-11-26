//
// Iside Hash
//
// (C) 2026 Alessio Saltarin
// Licensed with ISC (see LICENSE)
//

import { describe, expect, it } from 'vitest'
import { ALGORITHMS, HashWorker } from './HashWorker'

const ABC = {
  md5: '900150983cd24fb0d6963f7d28e17f72',
  ripemd160: '8eb208f7e05d987a9b044a8e98c6b087f15a0bfc',
  sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  sha512:
    'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
  'sha3-256': '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532',
  keccak256: '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45',
  shake128: '5881092dd818bf5cf8a3ddb793fbcba7',
  shake256: '483366601360a8771c6863080cc4114d8db44530f8f1e1ee4f94ea37e78b5739',
}

describe('HashWorker.hashText', () => {
  it('hashes "abc" with every algorithm', () => {
    expect(HashWorker.hashText('abc')).toEqual(ABC)
  })

  it('hashes the empty string', () => {
    const r = HashWorker.hashText('', ['md5', 'sha256'])
    expect(r.md5).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(r.sha256).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })

  it('hashes "The quick brown fox jumps over the lazy dog"', () => {
    const r = HashWorker.hashText('The quick brown fox jumps over the lazy dog', ['md5', 'ripemd160'])
    expect(r.md5).toBe('9e107d9d372bb6826bd81d3542a419d6')
    expect(r.ripemd160).toBe('37f332f68db77bd9d7edd4969571ad671cf9dd3b')
  })

  it('encodes text as UTF-8', () => {
    const fromBytes = new HashWorker(['sha256']).update(new Uint8Array([0xc3, 0xa9])).digest()
    expect(HashWorker.hashText('é', ['sha256'])).toEqual(fromBytes)
  })

  it('only returns the requested algorithms', () => {
    expect(Object.keys(HashWorker.hashText('abc', ['sha256']))).toEqual(['sha256'])
  })

  it('supports custom SHAKE output length', () => {
    const r = HashWorker.hashText('abc', ['shake128'], { shakeOutputBytes: { shake128: 32 } })
    expect(r.shake128).toHaveLength(64)
    expect(r.shake128!.startsWith(ABC.shake128)).toBe(true)
  })

  it('rejects an empty algorithm list', () => {
    expect(() => new HashWorker([])).toThrow()
  })
})

describe('HashWorker incremental / blob', () => {
  it('gives the same result when text is fed in chunks', () => {
    const w = new HashWorker(ALGORITHMS)
    w.update('a').update('b').update('c')
    expect(w.digest()).toEqual(ABC)
  })

  it('cannot be used after digest()', () => {
    const w = new HashWorker(['md5'])
    w.digest()
    expect(() => w.update('x')).toThrow()
    expect(() => w.digest()).toThrow()
  })

  it('hashes a Blob in several chunks and reports progress', async () => {
    const progress: number[] = []
    const r = await HashWorker.hashBlob(new Blob(['abc']), ALGORITHMS, {
      chunkSize: 1,
      onProgress: (p) => progress.push(p),
    })
    expect(r).toEqual(ABC)
    expect(progress.at(-1)).toBe(1)
    expect(progress).toEqual([...progress].sort((a, b) => a - b))
  })

  it('can be aborted', async () => {
    const ctrl = new AbortController()
    ctrl.abort()
    await expect(
      HashWorker.hashBlob(new Blob(['abc']), ['md5'], { signal: ctrl.signal }),
    ).rejects.toThrow()
  })
})
