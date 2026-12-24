import test from 'node:test'
import assert from 'node:assert/strict'
import { checkDevice } from './check.mjs'

test('reject USB and network targets before invoking adb', () => {
  for (const id of ['usb', '127.0.0.1:5555', undefined])
    assert.throws(() => checkDevice(id, assert.fail), /Local emulator required/)
})
test('stop on failed emulator check', () => {
  assert.throws(() => checkDevice('emulator-5554', () => '0'), /Not an emulator/)
})
test('all commands scoped to one emulator', () => {
  const replies = ['1', '1', 'x86_64,arm64-v8a', 'package:com.tencent.mm', 'mCurrentFocus=Window{ com.tencent.mm/.Main}']
  assert.deepEqual(checkDevice('emulator-5554', (...args) => {
    assert.deepEqual(args.slice(0,3), ['-s','emulator-5554','shell'])
    return replies.shift()
  }), { arm64:true, installed:true, foreground:true })
})
