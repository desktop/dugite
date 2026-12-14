import assert from 'assert'
import { exec, resolveGitDir } from '../../lib'
import { join, resolve } from 'path'
import * as os from 'os'
import { writeFile } from 'fs/promises'
import { describe, it } from 'node:test'
import { createTestDir, initialize } from '../helpers'

describe('config', () => {
  it('sets http.sslBackend on Windows', async () => {
    if (process.platform === 'win32') {
      const result = await exec(
        ['config', '--system', 'http.sslBackend'],
        os.homedir()
      )
      assert.equal(result.stdout.trim(), 'schannel')
    }
  })

  it('unsets http.sslCAInfo on Windows', async () => {
    if (process.platform === 'win32') {
      const result = await exec(
        ['config', '--system', 'http.sslCAInfo'],
        os.homedir()
      )
      assert.equal(result.stdout.trim(), '')
    }
  })

  it('turns on useHttpPath for Azure Devops', async () => {
    const result = await exec(
      ['config', '--system', 'credential.https://dev.azure.com.useHttpPath'],
      os.homedir()
    )
    assert.equal(result.stdout.trim(), 'true')
  })

  it('defaults maintenance.strategy to gc', async () => {
    const result = await exec(
      ['config', '--system', 'maintenance.strategy'],
      os.homedir()
    )
    assert.equal(result.stdout.trim(), 'gc')
  })

  it('allows overriding maintenance.strategy via global and local config', async t => {
    const repoPath = await initialize(t, 'maintenance-strategy-override')
    const globalConfigDir = await createTestDir(t, 'dugite-global-config-')
    const globalConfigPath = join(globalConfigDir, 'gitconfig')
    await writeFile(globalConfigPath, '')

    const env = { GIT_CONFIG_GLOBAL: globalConfigPath }

    const defaultResult = await exec(
      ['config', 'maintenance.strategy'],
      repoPath,
      { env }
    )
    assert.equal(defaultResult.stdout.trim(), 'gc')

    await writeFile(globalConfigPath, '[maintenance]\n\tstrategy = geometric\n')
    const globalOverride = await exec(
      ['config', 'maintenance.strategy'],
      repoPath,
      { env }
    )
    assert.equal(globalOverride.stdout.trim(), 'geometric')

    await exec(
      ['config', '--local', 'maintenance.strategy', 'incremental'],
      repoPath,
      { env }
    )
    const localOverride = await exec(
      ['config', 'maintenance.strategy'],
      repoPath,
      { env }
    )
    assert.equal(localOverride.stdout.trim(), 'incremental')
  })

  it('uses the custom system config from dugite-native', async () => {
    if (process.platform !== 'win32') {
      const result = await exec(
        ['config', '--show-origin', '--system', 'include.path'],
        os.homedir()
      )
      const [origin, value] = result.stdout.trim().split('\t')

      const originPath = origin.substring('file:'.length)

      assert.equal(
        resolve(originPath),
        join(resolveGitDir(), 'etc', 'gitconfig')
      )

      assert.equal(value, '/etc/gitconfig')
    }
  })
})
