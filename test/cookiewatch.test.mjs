import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { watchProfileCookie } from '../lib/cookiewatch.js'

const OLD = 'SESSDATA=old-' + 'a'.repeat(120)
const NEW = 'SESSDATA=new-' + 'b'.repeat(120)

async function setup(cookieOnDisk) {
  const root = await mkdtemp(join(tmpdir(), 'bili-cw-'))
  const profile = join(root, 'profiles', 'web')
  await mkdir(profile, { recursive: true })
  await writeFile(join(profile, 'cordis.patch.yml'), 'plugins:\n  - id: dsh-bili\n    config:\n      sessdata: "' + NEW + '"\n', 'utf8')
  const cookieFile = join(root, 'cookie.txt')
  await writeFile(cookieFile, cookieOnDisk + '\n', 'utf8')
  return { root, cookieFile, profile }
}

test('cookie 基线：磁盘内容相同则事件同步不写文件', async () => {
  const { root, cookieFile } = await setup(NEW)
  const old = process.env.DSH_HOME
  try {
    process.env.DSH_HOME = root
    let updated = 0
    const watcher = watchProfileCookie({ cookieFile, log: () => {}, onCookie: () => { updated += 1 } })
    watcher.sync(true)
    watcher.stop()
    assert.equal(updated, 0)
    assert.equal((await readFile(cookieFile, 'utf8')).trim(), NEW)
  } finally {
    if (old === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = old
    await rm(root, { recursive: true, force: true })
  }
})

test('cookie 变化：sync 写文件并热更新', async () => {
  const { root, cookieFile, profile } = await setup(OLD)
  const old = process.env.DSH_HOME
  try {
    process.env.DSH_HOME = root
    let updated = ''
    const watcher = watchProfileCookie({ cookieFile, log: () => {}, onCookie: value => { updated = value } })
    watcher.sync(true)
    watcher.stop()
    assert.equal((await readFile(cookieFile, 'utf8')).trim(), NEW)
    assert.equal(updated, NEW)
    assert.ok(profile.includes('web'))
  } finally {
    if (old === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = old
    await rm(root, { recursive: true, force: true })
  }
})

test('别人保存：只改 mtime、cookie 未变时不写不热更新', async () => {
  const { root, cookieFile, profile } = await setup(NEW)
  const old = process.env.DSH_HOME
  try {
    process.env.DSH_HOME = root
    let updated = 0
    const watcher = watchProfileCookie({ cookieFile, log: () => {}, onCookie: () => { updated += 1 } })
    const yml = join(profile, 'cordis.patch.yml')
    await utimes(yml, new Date(), new Date())
    watcher.sync(false)
    watcher.stop()
    assert.equal(updated, 0)
    assert.equal((await readFile(cookieFile, 'utf8')).trim(), NEW)
  } finally {
    if (old === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = old
    await rm(root, { recursive: true, force: true })
  }
})
