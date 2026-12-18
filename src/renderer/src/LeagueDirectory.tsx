import { useRef, useState } from 'react'
import type { Bootstrap } from '@shared/bridge'
import { saveLeagueDirectory } from './league-settings'

export function LeagueDirectory({ boot, onBoot, disabled }: { boot: Bootstrap; onBoot: (boot: Bootstrap) => void; disabled?: boolean }) {
  const [directory, setDirectory] = useState(boot.leagueDir ?? '')
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const [message, setMessage] = useState('')
  const pending = useRef(false)
  const chinese = boot.locale === 'zh-CN'
  const chooseFolder = window.aram.chooseLeagueFolder

  async function browse() {
    if (!chooseFolder || pending.current || disabled) return
    pending.current = true
    setPicking(true)
    setMessage('')
    try {
      const result = await chooseFolder()
      if (!result.ok) throw new Error('directory-picker')
      if (result.data.leagueDir) setDirectory(result.data.leagueDir)
    } catch {
      setMessage(chinese ? '无法打开文件夹选择窗口，请手动输入游戏目录。' : 'Could not open the folder picker. Enter the game directory manually.')
    } finally {
      pending.current = false
      setPicking(false)
    }
  }

  async function save() {
    if (pending.current || disabled) return
    pending.current = true
    setBusy(true)
    setMessage(chinese ? '正在保存并连接客户端…' : 'Saving and connecting to League…')
    try {
      const result = await saveLeagueDirectory(window.aram, {
        locale: boot.locale, timeZone: boot.timeZone, offline: boot.offline,
        imageDownloads: boot.imageDownloads, leagueDir: directory.trim() || null
      })
      if (!result.ok) {
        setMessage(chinese ? '连接失败，请确认客户端已登录后重试。' : 'Connection failed. Sign in to League and try again.')
        return
      }
      onBoot(result.data)
      setMessage(result.data.offline || result.data.mode === 'demo'
        ? (chinese ? '路径已保存；关闭离线模式后可连接客户端。' : 'Directory saved. Turn off offline mode to connect.')
        : result.data.discovery.state === 'found' && result.data.activeAccountId
          ? (chinese ? '已连接，正在同步对局。' : 'Connected. Syncing your matches.')
          : (chinese ? '未找到可用客户端，请确认目录正确且客户端已登录。' : 'League was not found. Check the directory and sign in to the client.'))
    } catch {
      setMessage(chinese ? '连接失败，请稍后重试。' : 'Connection failed. Please try again.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return <section className="league-directory">
    <label>{chinese ? '英雄联盟游戏目录' : 'League of Legends directory'}
      <input type="text" data-testid="league-directory" value={directory} disabled={busy || picking || disabled}
        placeholder="D:\Riot Games\League of Legends"
        onChange={event => { setDirectory(event.target.value); setMessage('') }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void save() } }} />
    </label>
    <p className="note">{chinese ? '选择包含 LeagueClient.exe 的目录。打开客户端并登录后，保存即可开始导入。' : 'Enter the folder containing LeagueClient.exe. Open League and sign in, then save to import.'}</p>
    <div className="actions">
      {chooseFolder ? <button type="button" className="app-action" disabled={busy || picking || disabled} onClick={() => void browse()}>
        {chinese ? '选择文件夹' : 'Choose folder'}
      </button> : null}
      <button type="button" className="app-action app-action-primary" data-testid="save-league-directory"
        disabled={busy || picking || disabled} aria-busy={busy} onClick={() => void save()}>
        {busy ? (chinese ? '正在连接…' : 'Connecting…') : (chinese ? '保存并连接' : 'Save and connect')}
      </button>
    </div>
    {message ? <p role="status" data-testid="league-directory-status">{message}</p> : null}
  </section>
}
