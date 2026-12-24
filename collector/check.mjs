import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export function checkDevice(serial, run) {
  if (!/^emulator-\d{4,5}$/.test(serial)) throw Error('Local emulator required')
  const shell = (...args) => run('-s', serial, 'shell', ...args).trim()
  if (shell('getprop', 'ro.kernel.qemu') !== '1') throw Error('Not an emulator')
  if (shell('getprop', 'sys.boot_completed') !== '1') throw Error('Boot pending')
  return {
    arm64: shell('getprop', 'ro.product.cpu.abilist').split(',').includes('arm64-v8a'),
    installed: shell('pm', 'list', 'packages', 'com.tencent.mm').split(/\r?\n/).includes('package:com.tencent.mm'),
    foreground: /mCurrentFocus=.*com\.tencent\.mm\//.test(shell('dumpsys', 'window', 'windows'))
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(checkDevice(process.argv[2], (...args) =>
    execFileSync(process.env.ADB || 'adb', args, { encoding: 'utf8', timeout: 15000 })))
}
