import { useEffect, useRef, useState } from 'react'
import type { Algorithm, HashResult } from './hash/HashWorker'
import type { HashInput, WorkerRequest, WorkerResponse } from './hash/protocol'

export interface HasherState {
  result: HashResult | null
  progress: number
  busy: boolean
  error: string | null
}

const IDLE: HasherState = { result: null, progress: 0, busy: false, error: null }

/** Hashes `input` in a Web Worker whenever the input or algorithms change. */
export function useHasher(input: HashInput | null, algorithms: Algorithm[]): HasherState {
  const [state, setState] = useState<HasherState>(IDLE)
  const workerRef = useRef<Worker | null>(null)
  const idRef = useRef(0)

  useEffect(() => {
    const worker = new Worker(new URL('./hash/hash.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const msg = e.data
      if (msg.id !== idRef.current) return
      if (msg.type === 'progress') setState((s) => ({ ...s, progress: msg.value }))
      else if (msg.type === 'result') setState({ result: msg.result, progress: 1, busy: false, error: null })
      else setState({ ...IDLE, error: msg.message })
    }
    workerRef.current = worker
    return () => worker.terminate()
  }, [])

  useEffect(() => {
    const worker = workerRef.current
    if (!worker) return
    const id = ++idRef.current
    worker.postMessage({ type: 'cancel', id: id - 1 } satisfies WorkerRequest)
    if (!input || algorithms.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState(IDLE)
      return
    }
    setState((s) => ({ ...s, progress: 0, busy: true, error: null }))
    worker.postMessage({ type: 'hash', id, input, algorithms } satisfies WorkerRequest)
    return () => worker.postMessage({ type: 'cancel', id } satisfies WorkerRequest)
  }, [input, algorithms])

  return state
}
