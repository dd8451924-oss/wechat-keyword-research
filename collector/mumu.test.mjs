import test from 'node:test'
import assert from 'node:assert/strict'
import { localTarget } from './mumu.mjs'

test('accept only the requested running MuMu loopback instance', () => {
  const d = {index:'0', adb_host_ip:'127.0.0.1', adb_port:12345, is_android_started:true}
  assert.equal(localTarget([d], '0'), '127.0.0.1:12345')
  assert.throws(() => localTarget([d], '1'))
  for (const patch of [{adb_host_ip:'example.org'}, {adb_port:0}, {is_android_started:false}])
    assert.throws(() => localTarget([{...d,...patch}], '0'))
})
