import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export function localTarget(devices, index) {
  const d = devices[index]
  if (!d?.is_android_started || String(d.index) !== index ||
      d.adb_host_ip !== '127.0.0.1' || !Number.isInteger(d.adb_port) ||
      d.adb_port < 1024 || d.adb_port > 65535) throw Error('MuMu unavailable')
  return d.adb_host_ip + ':' + d.adb_port
}

// Set MUMU_MANAGER and ADB to local executable paths. Pass the instance index.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const run = (exe, ...args) => execFileSync(exe, args, {encoding:'utf8', timeout:15000}).trim()
  const target = localTarget(JSON.parse(run(process.env.MUMU_MANAGER, 'info', '-v', 'all')), process.argv[2])
  run(process.env.ADB, 'connect', target)
  const shell = (...args) => run(process.env.ADB, '-s', target, 'shell', ...args)
  console.log({
    booted: shell('getprop','sys.boot_completed') === '1',
    arm64: shell('getprop','ro.product.cpu.abilist').split(',').includes('arm64-v8a'),
    installed: shell('pm','list','packages','com.tencent.mm').split(/\r?\n/).includes('package:com.tencent.mm'),
    foreground: /mCurrentFocus=.*com\.tencent\.mm\//.test(shell('dumpsys','window'))
  })
}
