import { minBytes, maxBytes } from '../../../packages/contracts/package.ts'

// The first message declares a byte count. Only a complete frame sequence
// may be acknowledged and forwarded to the package verifier.
export function createAssembly() {
  const chunks: ArrayBuffer[] = []
  let total = 0,
    count = 0
  return (data: unknown) => {
    if (!total) {
      if (typeof data !== 'string' || !/^\d{1,8}$/.test(data) || +data < minBytes || +data > maxBytes)
        throw Error('Invalid package length')
      total = +data
      return
    }
    if (
      !(data instanceof ArrayBuffer) ||
      !data.byteLength ||
      count + data.byteLength > total ||
      chunks.length >= 4096
    )
      throw Error('Invalid package chunk')
    count += data.byteLength
    chunks.push(data)
    return { percent: Math.floor((count * 100) / total), complete: count === total ? chunks : undefined }
  }
}
