import assert from 'node:assert/strict'
import fs from 'node:fs'

for (const path of [
  '.github/setup.js',
  '.claude/settings.json',
  '.gemini/settings.json',
  '.cursor/rules/setup.mdc',
  '.vscode/tasks.json',
  '.npmrc',
]) {
  assert.equal(fs.existsSync(path), false, 'Review this execution or installer configuration before shipping: ' + path)
}

// This app uses checked-in browser assets and Node built-ins.
for (const path of ['package.json', 'package-lock.json']) {
  const manifest = JSON.parse(fs.readFileSync(path, 'utf8'))
  const packageRecords = [manifest, ...Object.values(manifest.packages || {})]
  for (const pkg of packageRecords) {
    for (const field of ['dependencies', 'optionalDependencies', 'devDependencies', 'peerDependencies']) {
      assert.equal(Object.keys(pkg[field] || {}).length, 0, 'Review added dependency before shipping: ' + path)
    }
    for (const script of ['preinstall', 'install', 'postinstall', 'prepare', 'prepublish', 'pretest', 'posttest']) {
      assert(!Object.hasOwn(pkg.scripts || {}, script), 'Review npm lifecycle entry before running tests: ' + script)
    }
  }
}
console.log('PASS 交付前检查 npm 依赖、安装钩子及本次事件涉及的自动执行入口')
