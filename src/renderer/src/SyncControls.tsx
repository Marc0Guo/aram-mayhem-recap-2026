import { useRef, useState } from 'react'
import type { Bootstrap, SyncView } from '@shared/bridge'
import { syncError, syncFinished, syncStateLabel } from '@shared/sync-status'
import { t } from '@shared/i18n'

type Kind = 'manual' | 'continue' | 'rebuild'
export function SyncControls({ boot, progress: current, busy }: { boot: Bootstrap; progress: SyncView | null; busy: boolean }) {
  const [pending, setPending] = useState(false)
  const [waitingRun, setWaitingRun] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [cancellingRun, setCancellingRun] = useState<string | null>(null)
  const pendingRef = useRef(false)
  const chinese = boot.locale === 'zh-CN'
  const running = !!current && !syncFinished(current.state)
  const waiting = !!waitingRun && current?.runId !== waitingRun
  const unavailable = boot.mode === 'demo' ? 'demo' : boot.offline ? 'offline' : !boot.activeAccountId ? 'missing_account' : boot.discovery.state !== 'found' ? 'client_unavailable' : ''
  const progressLabel = chinese ? '对局读取进度' : 'Match reading progress'
  const queued = current?.detailsQueued ?? 0
  const processed = current?.detailsProcessed ?? 0
  const detailPhase = current?.state === 'fetching' || current?.state === 'committing'
  async function start(kind: Kind) {
    if (pendingRef.current || running || waiting || busy || unavailable) return
    pendingRef.current = true
    setPending(true)
    setError('')
    setCancellingRun(null)
    try {
      const result = await window.aram.syncStart({ accountId: boot.activeAccountId, kind })
      if (result.ok) setWaitingRun(result.data.runId)
      else setError(syncError(result.error.code, boot.locale))
    } catch { setError(syncError('network', boot.locale)) }
    finally { pendingRef.current = false; setPending(false) }
  }
  async function cancel() {
    if (!current) return
    setCancellingRun(current.runId)
    try {
      const result = await window.aram.syncCancel({ runId: current.runId })
      if (!result.ok) { setError(syncError(result.error.code, boot.locale)); setCancellingRun(null) }
    } catch { setError(syncError('network', boot.locale)); setCancellingRun(null) }
  }
  const advanced = ['continue', 'rebuild'] as const
  return <section className="sync-controls" data-testid="sync-controls">
    {pending || waiting ? <div className="import-progress" role="status">
      <p>{chinese ? '正在启动导入…' : 'Starting import…'}</p>
      <progress aria-label={progressLabel} />
    </div> : null}
    {current && !pending && !waiting ? <div className="import-progress" data-testid="import-progress">
      <div className="import-progress-head"><strong role="status">{syncStateLabel(current.state, boot.locale)}</strong>
        {detailPhase && queued > 0 ? <span>{chinese ? '已处理待查对局' : 'Queued matches processed'} {processed.toLocaleString(boot.locale)} / {queued.toLocaleString(boot.locale)}</span> : null}
      </div>
      {running ? <progress aria-label={progressLabel} max={detailPhase && queued > 0 ? queued : undefined} value={detailPhase && queued > 0 ? processed : undefined} /> : null}
      <dl className="import-counts">
        {([[t(boot.locale, 'discovered'), current.discovered], [t(boot.locale, 'saved'), current.committed], [t(boot.locale, 'skipped'), current.skipped], [t(boot.locale, 'failed'), current.failed]] as const).map(([label, count]) =>
          <div key={label}><dt>{label}</dt><dd>{count.toLocaleString(boot.locale)}</dd></div>)}
      </dl>
      {running ? <button type="button" className="app-action" disabled={cancellingRun === current.runId} onClick={() => void cancel()}>{cancellingRun === current.runId ? (chinese ? '正在取消…' : 'Cancelling…') : (chinese ? '取消导入' : 'Cancel import')}</button> : null}
    </div> : null}
    {error ? <p role="alert" data-testid="sync-error">{error}</p> : null}
    {unavailable && !running ? <p role="status">{syncError(unavailable, boot.locale)}</p> : null}
    {!unavailable && !running ? <div className="import-sync-actions">
      <button type="button" className="app-action app-action-primary" data-testid="sync-manual" disabled={pending || waiting || busy} onClick={() => void start('manual')}>
        {chinese ? '导入最新对局' : 'Import latest matches'}
      </button>
      <details className="import-advanced">
        <summary>{chinese ? '更多导入选项' : 'More import options'}</summary>
        <div className="actions">{advanced.map(kind => <button key={kind} type="button" className="app-action" data-testid={'sync-' + kind}
          disabled={pending || waiting || busy} onClick={() => void start(kind)}>{t(boot.locale, kind === 'continue' ? 'continueSync' : 'rebuild')}</button>)}</div>
      </details>
    </div> : null}
  </section>
}
