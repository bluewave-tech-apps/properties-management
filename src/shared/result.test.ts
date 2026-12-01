import { describe, it, expect } from 'vitest'
import { ok, err, isOk, isErr, unwrap } from './result'

describe('Result', () => {
  it('ok', () => {
    const r = ok(5)
    expect(isOk(r)).toBe(true)
    expect(isErr(r)).toBe(false)
    expect(unwrap(r)).toBe(5)
  })
  it('err', () => {
    const r = err('boom')
    expect(isErr(r)).toBe(true)
    expect(isOk(r)).toBe(false)
  })
  it('unwrap throws on err', () => {
    expect(() => unwrap(err('x'))).toThrow()
  })
})
