import { useRef, useState } from 'react'
import type { Bootstrap, SyncView } from '@shared/bridge'
import { t } from '@shared/i18n'
import { syncError, syncFinished } from '@shared/sync-status'
import { LeagueDirectory } from './LeagueDirectory'
import { SyncControls } from './SyncControls'

export function ImportPage({ boot, progress, onBoot }: {
  boot: Bootstrap
  progress: SyncView | null
  onBoot: (boot: Bootstrap) => void
}) {
  const [pending, setPending] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const pendingRef = useRef(false)
  const zh = boot.locale === 'zh-CN'
  const current = boot.mode === 'real' && (!boot.activeAccountId || progress?.accountId === boot.activeAccountId) ? progress : null
  const running = current != null && !syncFinished(current.state)
  const ready = boot.mode === 'real' && !boot.offline
  const connected = ready && boot.discovery.state === 'found' && !!boot.activeAccountId

  async function run(action: 'connect' | 'open' | 'demo' | 'real') {
    if (pendingRef.current || running) return
    pendingRef.current = true
    setPending(action)
    setMessage('')
    setError('')
    try {
      if (action === 'open') {
        const result = await window.aram.openLeague()
        if (!result.ok || result.data.message !== 'opening') {
          setError(zh ? '无法打开客户端，请手动打开英雄联盟并登录。' : 'Open League manually and sign in.')
        } else {
          setMessage(zh ? '已打开客户端，请登录后连接。' : 'League is opening. Sign in, then connect.')
        }
        return
      }
      const result = await (action === 'connect' ? window.aram.connectLeague() : action === 'demo' ? window.aram.useDemo() : window.aram.useReal())
      if (!result.ok) { setError(syncError(result.error.code, boot.locale)); return }
      onBoot(result.data)
      if (action === 'connect' && (!result.data.activeAccountId || result.data.discovery.state !== 'found')) {
        setError(syncError('client_unavailable', boot.locale))
      }
    } catch {
      setError(syncError('network', boot.locale))
    } finally {
      pendingRef.current = false
      setPending('')
    }
  }

  return <section className="app-state app-import">
    <h1>{zh ? '数据导入' : 'Import data'}</h1>
    <p>{zh ? '连接已登录的英雄联盟客户端，将可读取的海斗对局保存到本机。' : 'Connect to your signed-in League client to save available Mayhem matches on this PC.'}</p>
    <SyncControls boot={boot} progress={current} busy={!!pending} />
    <div className="actions app-import-actions">
      {ready && !connected ? <button className="app-action app-action-primary" type="button" disabled={!!pending || running} onClick={() => void run('connect')}>
        {pending === 'connect' ? (zh ? '正在连接…' : 'Connecting…') : t(boot.locale, 'connect')}
      </button> : null}
      {ready ? <button className="app-action" type="button" disabled={!!pending || running} onClick={() => void run('open')}>{t(boot.locale, 'openLeague')}</button> : null}
      <button className="app-action" type="button" disabled={!!pending || running} onClick={() => void run(boot.mode === 'demo' ? 'real' : 'demo')}>
        {pending === 'demo' || pending === 'real' ? (zh ? '正在切换…' : 'Switching…') : boot.mode === 'demo' ? (zh ? '切换到真实数据' : 'Switch to real data') : t(boot.locale, 'tryDemo')}
      </button>
    </div>
    {error ? <p role="alert">{error}</p> : null}
    {message ? <p role="status">{message}</p> : null}
    {boot.mode === 'real' ? <details className="import-directory" open={!boot.leagueDir && !connected ? true : undefined}>
      <summary>{zh ? '客户端目录' : 'League directory'}</summary>
      <LeagueDirectory key={boot.mode} boot={boot} onBoot={onBoot} disabled={!!pending || running} />
    </details> : null}
    {boot.hasCachedMatches || boot.mode === 'demo' ? <nav className="app-import-next" aria-label={zh ? '查看已导入数据' : 'View saved matches'}>
      <a className="app-action" href="#/summary">{zh ? '查看年终总结' : 'View year-end summary'}</a>
      <a className="app-action" href="#/report">{zh ? '查看年度报告' : 'View year in review'}</a>
    </nav> : null}
  </section>
}
