import { anonymousName } from '@shared/privacy'
import { downloadRecapPng } from './export-png'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Bootstrap, IconCatalog, MatchPage, SyncView } from '@shared/bridge'
import type { IconInput } from '@shared/schemas'
import { t, type MessageKey } from '@shared/i18n'
import type { DashboardModel, DatePreset, Locale, MatchDetail } from '@shared/types'
import { Recap } from './Recap'
import { Story } from './Story'
import { ARCHMAGE_CHAMPIONS, BUILD_CHAMPIONS, JEWELED_GAUNTLET_IDS, PURIST_CASTER_AUGMENT, jeweledGrid } from '@shared/story-builds'
import { syncFinished } from '@shared/sync-status'
import { ImportPage } from './ImportPage'

const destinations = ['summary', 'report', 'import'] as const
type Route = 'home' | typeof destinations[number]

const navigation = {
  summary: { zh: ['年终总结', '打开统计面板、英雄排行和对局记录'], en: ['Year-end summary', 'Open the dashboard, champion rankings and match history'] },
  report: { zh: ['年度报告', '上下滑动，回看这一年的海斗故事'], en: ['Year in review', 'Swipe through your Mayhem story'] },
  import: { zh: ['数据导入', '连接英雄联盟客户端并同步战绩'], en: ['Import data', 'Connect to League and import your match history'] }
}

function readRoute(): Route {
  const path = location.hash.slice(2)
  return destinations.find((destination) => location.hash.startsWith('#/') && destination === path) ?? 'home'
}

const presets: Array<{ id: DatePreset; label: MessageKey }> = [
  { id: 'last7', label: 'presetLast7' },
  { id: 'last30', label: 'presetLast30' },
  { id: 'lastWeek', label: 'presetLastWeek' },
  { id: 'thisYear', label: 'presetThisYear' },
  { id: 'all', label: 'presetAll' },
  { id: 'custom', label: 'presetCustom' }
]

const noticeKey: Record<string, MessageKey> = {
  'demo-only': 'demoOnlyBanner',
  'client-unavailable': 'clientUnavailable',
  'partial-import': 'partialImport',
  'unverified-import': 'unverifiedImport'
}

function iconRequest(dash: DashboardModel, page: MatchPage | null, firstChampionId?: number | null): IconInput {
  return {
    locale: dash.locale,
    championIds: [...new Set([
      ...(firstChampionId == null ? [] : [firstChampionId]),
      ...Object.values(BUILD_CHAMPIONS),
      ...ARCHMAGE_CHAMPIONS,
      245, 157,
      ...jeweledGrid(dash.poster.story?.jeweled?.byChampion ?? {}).map(([id]) => id),
      ...dash.poster.cards.flatMap((card) => card.championId == null ? [] : [card.championId]),
      ...dash.champions.map((row) => row.championId),
      ...(dash.poster.story?.opponents ?? []).map((row) => row.championId),
      ...dash.poster.playedWith.flatMap((row) => row.championId == null ? [] : [row.championId]),
      ...(page?.matches ?? []).flatMap((match) => match.championId == null ? [] : [match.championId])
    ])].slice(0, 200),
    itemIds: dash.items.rows.map((row) => row.itemId).slice(0, 400),
    augmentIds: [...new Set([
      String(PURIST_CASTER_AUGMENT), JEWELED_GAUNTLET_IDS[1],
      ...(dash.poster.story?.late?.retired.map((row) => row.id) ?? []),
      ...(dash.poster.story?.mainChampion?.augments.map((row) => row.id) ?? []),
      ...dash.augments.rows.map((row) => row.augmentId)
    ])].slice(0, 400),
    profileIconIds: [...new Set([dash.profile?.profileIconId, ...dash.poster.playedWith.map(row => row.profileIconId)]
      .filter((id): id is number => id != null))].slice(0, 24)
  }
}

export function App() {
  const [route, setRoute] = useState<Route>(readRoute)
  const [boot, setBoot] = useState<Bootstrap | null>(null)
  const [dataRevision, setDataRevision] = useState(0)
  const [preset, setPreset] = useState<DatePreset>('all')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [championId, setChampionId] = useState<number | null>(null)
  const [augmentId, setAugmentId] = useState<string | null>(null)
  const [itemId, setItemId] = useState<number | null>(null)
  const [summary, setSummary] = useState<{ scope: string; dash: DashboardModel | null; page: MatchPage | null } | null>(null)
  const [lastSync, setLastSync] = useState<SyncView | null>(null)
  const [demoPending, setDemoPending] = useState(false)
  const [demoError, setDemoError] = useState(false)
  const [detail, setDetail] = useState<MatchDetail | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [storyOpening, setStoryOpening] = useState<{ global: DashboardModel; year: DashboardModel } | null>(null)
  const [storyRetry, setStoryRetry] = useState(0)
  const [storyError, setStoryError] = useState('')
  const [title, setTitle] = useState('')
  const [anonymous, setAnonymous] = useState(() => localStorage.getItem('aram-anonymous') === 'true')
  const [anonymousAlias, setAnonymousAlias] = useState(() => localStorage.getItem('aram-anonymous-alias') ?? '')
  const [includeAlias, setIncludeAlias] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [exportMessage, setExportMessage] = useState('')
  const [exporting, setExporting] = useState(false)
  const [material, setMaterial] = useState<'glass' | 'solid'>(() => localStorage.getItem('aram-material') === 'solid' ? 'solid' : 'glass')
  const [iconsLoading, setIconsLoading] = useState(false)
  const [icons, setIcons] = useState<IconCatalog | null>(null)

  const locale: Locale = boot?.locale ?? 'zh-CN'
  const lang = locale === 'zh-CN' ? 'zh' : 'en'
  const accountId = boot?.activeAccountId ?? ''
  const timeZone = boot?.timeZone ?? 'UTC'
  const summaryScope = JSON.stringify([boot?.mode, accountId, locale, timeZone])
  const dash = summary?.scope === summaryScope ? summary.dash : null
  const page = summary?.scope === summaryScope ? summary.page : null
  const reportDash = storyOpening?.global
  const visibleDash = route === 'report' ? reportDash : route === 'summary' ? dash : null
  const iconRequestKey = boot?.mode === 'real' && visibleDash?.locale === locale
    ? JSON.stringify(iconRequest(visibleDash, route === 'summary' ? page : null, route === 'report' ? reportDash?.poster.story?.first?.championId : null)) : null
  const canDownloadIcons = boot?.offline === false && boot.imageDownloads === 'auto'
  const text = (key: MessageKey) => t(locale, key)
  const range = useMemo(() => ({
    accountId,
    preset,
    customStart: preset === 'custom' && customStart ? customStart : null,
    customEnd: preset === 'custom' && customEnd ? customEnd : null,
    timeZone,
    locale,
    championId,
    augmentId,
    itemId
  }), [accountId, timeZone, preset, customStart, customEnd, locale, championId, augmentId, itemId])
  const reportRange = useMemo(() => ({
    accountId, timeZone, locale, preset: 'all' as const,
    customStart: null, customEnd: null, championId: null, augmentId: null, itemId: null
  }), [accountId, timeZone, locale])

  useEffect(() => { document.documentElement.lang = locale === 'zh-CN' ? 'zh-CN' : 'en' }, [locale])
  useEffect(() => {
    document.title = route === 'home' ? 'ARAM Mayhem' : `${navigation[route][lang][0]} · ARAM Mayhem`
  }, [route, lang])
  useEffect(() => {
    const onNavigate = () => {
      setRoute(readRoute())
      setSettingsOpen(false)
      setDetail(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onNavigate)
    return () => window.removeEventListener('hashchange', onNavigate)
  }, [])

  useEffect(() => {
    if (!window.aram) return
    void window.aram.bootstrap().then((result) => {
      if (result.ok) setBoot(result.data)
    })
    return window.aram.onSyncProgress((progress) => {
      if (progress.runId === 'players' || progress.runId === 'profile') {
        setDataRevision(current => current + 1)
        return
      }
      setLastSync(progress)
      if (syncFinished(progress.state)) {
        void window.aram.bootstrap().then(result => {
          if (result.ok) setBoot(result.data)
          setDataRevision(current => current + 1)
        })
      }
    })
  }, [])

  useEffect(() => {
    if (route !== 'summary' || !accountId) return
    let ignore = false
    void Promise.all([window.aram.dashboardQuery(range), window.aram.matchesList({ ...range, cursor: null })])
      .then(([dashboard, matches]) => {
        if (ignore) return
        setSummary({ scope: summaryScope, dash: dashboard.ok ? dashboard.data : null, page: matches.ok ? matches.data : null })
      })
    return () => { ignore = true }
  }, [route, accountId, range, summaryScope, dataRevision])

  useEffect(() => {
    setStoryOpening(null)
    setStoryError('')
    if (route !== 'report' || !accountId) return
    let ignore = false
    void Promise.all([
      window.aram.dashboardQuery(reportRange),
      window.aram.dashboardQuery({ ...reportRange, preset: 'thisYear' })
    ]).then(([global, year]) => {
      if (!global.ok || !year.ok) throw new Error('report-load')
      if (!ignore) setStoryOpening({ global: global.data, year: year.data })
    }).catch(() => {
      if (!ignore) setStoryError(lang === 'zh' ? '读取年度报告失败，请重试。' : 'Could not load the report. Try again.')
    })
    return () => { ignore = true }
  }, [route, accountId, boot?.hasCachedMatches, reportRange, storyRetry, lang])

  useEffect(() => {
    if (!iconRequestKey) {
      setIcons(null)
      setIconsLoading(false)
      return
    }
    setIconsLoading(true)
    const request = JSON.parse(iconRequestKey) as IconInput
    let cancel = false
    function mergeIcons(catalog: IconCatalog) {
      setIcons((previous) => ({
        champions: { ...previous?.champions, ...catalog.champions },
        items: { ...previous?.items, ...catalog.items },
        augments: { ...previous?.augments, ...catalog.augments },
        profileIcons: { ...previous?.profileIcons, ...catalog.profileIcons }
      }))
    }
    void (async () => {
      const cached = await window.aram.icons({ ...request, cacheOnly: true })
      if (cancel) return
      const catalog = cached.ok ? cached.data : null
      if (catalog) mergeIcons(catalog)
      if (!canDownloadIcons) return

      const current = catalog?.versionCheckDue ? null : catalog
      const championIds = request.championIds.filter(id => !current?.champions[id]?.portrait || !current.champions[id]?.splash)
      const itemIds = request.itemIds.filter(id => !current?.items[id]?.icon)
      const augmentIds = request.augmentIds.filter(id => !current?.augments[id]?.colored)
      const profileIconIds = (request.profileIconIds ?? []).filter(id => !current?.profileIcons?.[id])
      const largestGroup = Math.max(championIds.length, itemIds.length, augmentIds.length, profileIconIds.length)
      for (let offset = 0; offset < largestGroup && !cancel; offset += 12) {
        const result = await window.aram.icons({
          locale: request.locale,
          championIds: championIds.slice(offset, offset + 12),
          itemIds: itemIds.slice(offset, offset + 12),
          augmentIds: augmentIds.slice(offset, offset + 12),
          profileIconIds: profileIconIds.slice(offset, offset + 12)
        })
        if (!cancel && result.ok) mergeIcons(result.data)
      }
    })().finally(() => { if (!cancel) setIconsLoading(false) })
    return () => { cancel = true }
  }, [iconRequestKey, canDownloadIcons])

  async function exportPng() {
    if (!boot?.activeAccountId || !dash || dash.locale !== locale || iconsLoading || exporting) return
    setExporting(true)
    setExportMessage('')
    try {
      if (anonymous || location.protocol === 'http:' || location.protocol === 'https:') {
        const filename = await downloadRecapPng({ title: anonymous ? '' : title, includeAlias: anonymous || includeAlias })
        setExportMessage(`${text('exportSaved')} ${filename}`)
      } else {
        const result = await window.aram.exportPng({ ...range, accountId: boot.activeAccountId, title: title || text('storyTitle'), includeAlias })
        if (!result.ok) throw new Error(result.error.code === 'disk_full' ? text('diskFull') : result.error.message)
        setExportMessage(result.data.canceled ? text('exportCanceled') : result.data.path ?? text('exportSaved'))
      }
    } catch {
      setExportMessage(locale === 'zh-CN' ? '导出失败，请等待图片加载完成后重试。' : 'Export failed. Wait for images to load, then try again.')
    } finally { setExporting(false) }
  }

  if (!boot) return <main className="shell"><p>{text('loading')}</p></main>
  if (boot.schemaBlocked) return <main className="welcome"><h1>{text('schemaTooNew')}</h1></main>
  if (boot.recoveryPath) {
    return (
      <main className="welcome">
        <h1>{text('corruption')}</h1>
        <p>{boot.recoveryPath}</p>
      </main>
    )
  }
  const realAlias = visibleDash?.accountAlias ?? boot.accounts.find((account) => account.accountId === accountId)?.alias ?? ''
  const alias = anonymous ? anonymousName(anonymousAlias, locale) : realAlias
  const home = lang === 'zh' ? '首页' : 'Home'
  const appTitle = 'ARAM Mayhem'
  const noHistory = !accountId || (boot.mode === 'real' && !boot.hasCachedMatches)
  const importLink = <a className="app-action app-action-primary" href="#/import">{navigation.import[lang][0]}</a>
  const syncRunning = lastSync != null && !syncFinished(lastSync.state)
  async function openDemo(destination: 'summary' | 'report') {
    if (demoPending || syncRunning) return
    setDemoPending(true)
    setDemoError(false)
    try {
      const result = await window.aram.useDemo()
      if (!result.ok) throw new Error('demo-load')
      setBoot(result.data)
      location.hash = `#/${destination}`
    } catch {
      setDemoError(true)
    } finally {
      setDemoPending(false)
    }
  }
  const demoButton = (destination: 'summary' | 'report') => boot.mode === 'real' && !syncRunning
    ? <button className="app-action" type="button" data-testid="preview-demo" disabled={demoPending} onClick={() => void openDemo(destination)}>
      {demoPending ? text('loading') : text('tryDemo')}
    </button>
    : null
  const openSettings = () => setSettingsOpen(true)
  const changeMaterial = (next: 'glass' | 'solid') => {
    setMaterial(next)
    localStorage.setItem('aram-material', next)
  }
  return (
    <div className="shell app-shell" data-material={material} data-route={route}>
      <header className="app-header">
        {route === 'home' ? <span className="app-wordmark">{appTitle}</span> : <a className="app-action app-back" href="#/"><span aria-hidden="true">←</span> {home}</a>}
        <button className="app-action" type="button" aria-haspopup="dialog" onClick={openSettings}>{text('settings')}</button>
      </header>
      <main>
      {demoError ? <p className="notice" role="alert">{lang === 'zh' ? '无法打开演示，请重试。' : 'Could not open the demo. Try again.'}</p> : null}
      {route === 'home' ? <section className="app-landing">
        <h1>{lang === 'zh' ? '海斗回顾' : 'Your Mayhem Recap'}</h1>
        <nav className="app-destinations" aria-label={lang === 'zh' ? '应用功能' : 'App features'}>
          {destinations.map((destination) => <a className="app-destination" key={destination} href={`#/${destination}`} data-testid={`nav-${destination}`}>
            <span className="app-destination-copy"><strong>{navigation[destination][lang][0]}</strong><span>{navigation[destination][lang][1]}</span></span>
            <span className="app-destination-arrow" aria-hidden="true">→</span>
          </a>)}
        </nav>
        {noHistory ? demoButton('summary') : null}
      </section> : null}
      {route === 'import' ? <ImportPage boot={boot} progress={lastSync} onBoot={setBoot} /> : null}
      {route === 'report' ? <section className="app-state">
        <h1>{navigation.report[lang][0]}</h1>
        {noHistory || (reportDash && reportDash.emptyKind !== 'none') ? <>
          <p>{lang === 'zh' ? '导入海斗对局后即可查看年度报告。' : 'Import Mayhem matches to view your year in review.'}</p>
          <div className="actions">{importLink}{demoButton('report')}</div>
        </> : storyError ? <>
          <p role="alert">{storyError}</p>
          <button type="button" className="app-action" onClick={() => setStoryRetry((value) => value + 1)}>{lang === 'zh' ? '重试' : 'Try again'}</button>
        </> : !reportDash ? <p role="status">{text('loading')}</p> : null}
      </section> : null}
      {route === 'summary' && noHistory ? <section className="app-state">
        <h1>{navigation.summary[lang][0]}</h1>
        <p>{lang === 'zh' ? '导入战绩后即可查看统计、排行和对局记录。' : 'Import matches to view your stats, rankings and match history.'}</p>
        <div className="actions">{importLink}{demoButton('summary')}</div>
      </section> : null}
      {route === 'summary' && !noHistory ? <article className="poster">
        <header className="poster-tools">
          <nav className="toolbar" aria-label={text('inclusiveDates')}>
            {presets.map((item) => <button key={item.id} type="button" data-testid={`preset-${item.id}`} aria-pressed={preset === item.id} onClick={() => { setPreset(item.id) }}>{text(item.label)}</button>)}
            {preset === 'custom' ? <><input data-testid="custom-start" aria-label={text('customStart')} type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} /><input data-testid="custom-end" aria-label={text('customEnd')} type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} /></> : null}
            <span className="range-label">{text('lastScan')}: {dash?.lastScanLabel ?? text('neverScanned')}</span>
          </nav>
          <div className="actions">
            <button type="button" className="primary" onClick={() => void exportPng()} data-testid="export" disabled={exporting || iconsLoading || !dash || dash.locale !== locale} aria-busy={exporting}>{exporting ? (locale === 'zh-CN' ? '正在导出…' : 'Exporting…') : text('exportPng')}</button>
          </div>
        </header>
        {exportMessage ? <p className="export-status" role="status">{exportMessage}</p> : null}
        {dash?.notices.filter((notice) => notice !== 'client-unavailable').map((notice) => <p key={notice} className="notice" data-testid={`notice-${notice}`}>{text(noticeKey[notice] ?? 'coverageLimited')}</p>)}
        {(championId != null || augmentId || itemId != null) ? (
          <div className="chips">
            {championId != null ? <button className="chip" type="button" onClick={() => setChampionId(null)}>{text('filterChampion')} {text('removeFilter')}</button> : null}
            {augmentId ? <button className="chip" type="button" onClick={() => setAugmentId(null)}>{augmentId}</button> : null}
            {itemId != null ? <button className="chip" type="button" onClick={() => setItemId(null)}>{text('filterItem')} {itemId}</button> : null}
            <button type="button" onClick={() => { setChampionId(null); setAugmentId(null); setItemId(null) }}>{text('resetFilters')}</button>
          </div>
        ) : null}
        <Recap
          dash={dash}
          matches={page?.matches ?? []}
          locale={locale}
          alias={alias}
          anonymous={anonymous}
          badge={dash?.mode === 'demo' ? text('badgeDemo') : text('badgeLocal')}
          demo={dash?.mode === 'demo'}
          icons={icons}
          onChampion={setChampionId}
          onAugment={setAugmentId}
          onItem={setItemId}
          onOpen={(match) => {
            void window.aram.matchDetail({ accountId: boot.activeAccountId ?? '', platformId: match.platformId, gameId: match.gameId, locale, timeZone: boot.timeZone }).then((result) => {
              if (result.ok) setDetail(result.data)
            })
          }}
        />

      </article> : null}
      </main>
      {route === 'report' && storyOpening && !noHistory && storyOpening.global.locale === locale && storyOpening.global.emptyKind === 'none' ? <Story dash={storyOpening.global} openingData={storyOpening} range={reportRange} icons={icons} alias={alias} anonymous={anonymous} includeAlias={includeAlias} settingsOpen={settingsOpen} onSettings={openSettings} onClose={() => { location.hash = '#/' }} /> : null}
      {detail ? <aside className="drawer" role="dialog" aria-label={text('drawerTitle')}><button type="button" onClick={() => setDetail(null)}>{text('close')}</button><h2>{icons?.champions[String(detail.championId)]?.name || detail.championName}</h2><p>{detail.startLabel}</p><p>{detail.resultLabel} · {detail.durationLabel}</p><p>{detail.kdaLabel} · {detail.damageLabel}</p><p>{detail.augments.map((augment) => icons?.augments[augment.augmentId]?.name || augment.augmentId).join(' / ') || text('augmentUnavailable')}</p></aside> : null}
      {settingsOpen ? <Settings material={material} setMaterial={changeMaterial} anonymous={anonymous} setAnonymous={(value) => {setAnonymous(value);localStorage.setItem('aram-anonymous',String(value));setExportMessage('')}} anonymousAlias={anonymousAlias} setAnonymousAlias={(value) => {setAnonymousAlias(value);localStorage.setItem('aram-anonymous-alias',value);setExportMessage('')}} boot={boot} title={title} setTitle={setTitle} includeAlias={includeAlias} setIncludeAlias={setIncludeAlias} confirmDelete={confirmDelete} setConfirmDelete={setConfirmDelete} onClose={() => { setSettingsOpen(false); setConfirmDelete(false) }} onBoot={setBoot} /> : null}
    </div>
  )
}

function Settings(props: {
  material: 'glass' | 'solid'
  setMaterial: (value: 'glass' | 'solid') => void
  anonymous: boolean
  setAnonymous: (value:boolean)=>void
  anonymousAlias: string
  setAnonymousAlias: (value:string)=>void
  boot: Bootstrap
  title: string
  setTitle: (value: string) => void
  includeAlias: boolean
  setIncludeAlias: (value: boolean) => void
  confirmDelete: boolean
  setConfirmDelete: (value: boolean) => void
  onClose: () => void
  onBoot: (boot: Bootstrap) => void
}) {
  const { boot, onBoot, onClose } = props
  const text = (key: MessageKey) => t(boot.locale, key)
  const [offline, setOffline] = useState(boot.offline)
  const [downloads, setDownloads] = useState(boot.imageDownloads)
  const [timeZone, setTimeZone] = useState(boot.timeZone)
  const dialog = useRef<HTMLDialogElement>(null)
  const [saveError, setSaveError] = useState(false)
  useEffect(() => { dialog.current?.showModal() }, [])
  const save = (patch: Partial<{ locale: Locale; timeZone: string; offline: boolean; imageDownloads: 'auto' | 'never'; leagueDir: string }>) => {
    void window.aram.updateSettings({
      locale: patch.locale ?? boot.locale,
      timeZone: patch.timeZone ?? timeZone,
      offline: patch.offline ?? offline,
      imageDownloads: patch.imageDownloads ?? downloads,
      leagueDir: patch.leagueDir ?? boot.leagueDir
    }).then((result) => {
      setSaveError(!result.ok)
      if (result.ok) onBoot(result.data)
    }).catch(() => setSaveError(true))
  }
  return (
    <dialog ref={dialog} className="app-settings" onClose={onClose} aria-labelledby="app-settings-title">
      <header><h2 id="app-settings-title">{text('settingsTitle')}</h2><button type="button" className="app-action" onClick={() => dialog.current?.close()}>{text('close')}</button></header>
      {saveError ? <p role="alert">{boot.locale === 'zh-CN' ? '设置保存失败，请检查输入后重试。' : 'Could not save settings. Check your input and try again.'}</p> : null}
      <label><input data-testid="anonymous-toggle" type="checkbox" checked={props.anonymous} onChange={event=>props.setAnonymous(event.target.checked)} />{boot.locale==='zh-CN'?'匿名模式（页面与 PNG）':'Anonymous mode (dashboard and PNG)'}</label>
      {props.anonymous ? <label>{boot.locale==='zh-CN'?'匿名昵称':'Anonymous name'}<input data-testid="anonymous-name" maxLength={32} value={props.anonymousAlias} placeholder={boot.locale==='zh-CN'?'召唤师':'Summoner'} onChange={event=>props.setAnonymousAlias(event.target.value)} /></label> : null}
      <label>{text('locale')}<select data-testid="language-switch" value={boot.locale} onChange={(event) => save({ locale: event.target.value as Locale })}><option value="zh-CN">{text('chinese')}</option><option value="en">{text('english')}</option></select></label>
      <label>{text('timezone')}<input type="text" value={timeZone} onChange={(event) => setTimeZone(event.target.value)} onBlur={() => { if (timeZone !== boot.timeZone) save({ timeZone }) }} /></label>
      <label>{boot.locale === 'zh-CN' ? '统计面板外观' : 'Dashboard appearance'}<select value={props.material} onChange={(event) => props.setMaterial(event.target.value === 'solid' ? 'solid' : 'glass')}><option value="glass">{boot.locale === 'zh-CN' ? '玻璃' : 'Glass'}</option><option value="solid">{boot.locale === 'zh-CN' ? '实色' : 'Solid'}</option></select></label>
      <label><input type="checkbox" checked={offline} onChange={(event) => { setOffline(event.target.checked); save({ offline: event.target.checked }) }} /> {text('offline')}</label>
      <p className="note">{text('offlineHelp')}</p>
      <label>{text('imageDownloads')}<select value={downloads} onChange={(event) => { const imageDownloads = event.target.value === 'never' ? 'never' : 'auto'; setDownloads(imageDownloads); save({ imageDownloads }) }}><option value="auto">{text('imageAuto')}</option><option value="never">{text('imageNever')}</option></select></label>
      <p>{text('storagePath')}: {boot.storagePath} <button type="button" onClick={() => void window.aram.openLocation('data')}>{text('openFolder')}</button></p>
      <p>{text('logPath')}: {boot.logPath} <button type="button" onClick={() => void window.aram.openLocation('logs')}>{text('openFolder')}</button></p>
      <label>{text('exportTitle')}<input type="text" value={props.title} onChange={(event) => props.setTitle(event.target.value)} /></label>
      <label><input type="checkbox" checked={props.includeAlias} onChange={(event) => props.setIncludeAlias(event.target.checked)} /> {text('includeAlias')}</label>
      <label><input type="checkbox" checked={props.confirmDelete} onChange={(event) => props.setConfirmDelete(event.target.checked)} /> {text('deleteConfirmCheck')}</label>
      <button type="button" disabled={!props.confirmDelete || !boot.activeAccountId} onClick={() => boot.activeAccountId && void window.aram.deleteAccount({ accountId: boot.activeAccountId, confirmed: true }).then((result) => { if (result.ok) { props.setConfirmDelete(false); onBoot(result.data) } })}>{text('confirmDelete')}</button>
    </dialog>
  )
}
