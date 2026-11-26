/// <reference lib="webworker" />
import { HashWorker } from './HashWorker'
import type { WorkerRequest, WorkerResponse } from './protocol'

const controllers = new Map<number, AbortController>()
const post = (message: WorkerResponse) => self.postMessage(message)

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data
  if (msg.type === 'cancel') {
    controllers.get(msg.id)?.abort()
    return
  }

  const controller = new AbortController()
  controllers.set(msg.id, controller)
  try {
    const { input, algorithms } = msg
    const result =
      input.type === 'text'
        ? HashWorker.hashText(input.text, algorithms)
        : await HashWorker.hashBlob(input.file, algorithms, {
            signal: controller.signal,
            onProgress: (value) => post({ type: 'progress', id: msg.id, value }),
          })
    post({ type: 'result', id: msg.id, result })
  } catch (error) {
    if (!controller.signal.aborted) {
      post({ type: 'error', id: msg.id, message: error instanceof Error ? error.message : String(error) })
    }
  } finally {
    controllers.delete(msg.id)
  }
}
