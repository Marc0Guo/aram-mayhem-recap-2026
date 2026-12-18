import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { toBlob } from 'html-to-image'
import type { IconCatalog } from '@shared/bridge'
import type { RangeInput } from '@shared/schemas'
import type { DashboardModel, KdaMetric } from '@shared/types'
import { t } from '@shared/i18n'
import background from './assets/mayhem-background.jpg'
import { StoryLatePage } from './late-story'
import { buildStoryPages, type StoryPage, type StoryTile } from './story-pages'
import { StoryBuildPage } from './StoryBuildPage'
import './story.css'

interface Props {
  dash: DashboardModel
  openingData: { global: DashboardModel; year: DashboardModel }
  range: RangeInput
  icons: IconCatalog | null
  alias: string
  anonymous: boolean
  includeAlias: boolean
  settingsOpen: boolean
  onSettings: () => void
  onClose: () => void
}

export function Story({ dash, openingData, range, icons, alias, anonymous, includeAlias, settingsOpen, onSettings, onClose }: Props) {
  const { totals, numerator, deaths, eligibleN } = openingData.year.metrics.aggregateKda
  const games = openingData.year.metrics.games.value
  const [legacyTotals, setLegacyTotals] = useState<KdaMetric['totals']>()
  const combat = totals === undefined ? legacyTotals : totals
  const pages = useMemo(() => buildStoryPages(dash, openingData, icons, alias, anonymous, combat), [dash, openingData, icons, alias, anonymous, combat])
  const [index, setIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const wheel = useRef({ time: 0, distance: 0, consumed: false })
  const zh = dash.locale === 'zh-CN'
  const page = pages[Math.min(index, pages.length - 1)]
  const intro = index === 0
  const overview = index === 1
  const buildLayout = !!(page.build || page.augmentStory)
  const opening = intro || overview || buildLayout || !!page.mainChampion || !!page.rankedChampions || !!page.augmentOverview || !!page.rhythm || !!page.winHours || !!page.marathon || !!page.late || !!page.championRates || !!page.companions
  const waitingForTotals = overview && totals === undefined && legacyTotals === undefined && numerator != null
  const last = index === pages.length - 1
  const unavailable = zh ? '暂无可用记录' : 'No records available'
  const days = dash.activity.filter((day) => day.games > 0)
  const globalDays = openingData.global.activity.filter((day) => day.games > 0)
  const footer = dash.preset === 'all' && days.length
    ? `${days[0].date} – ${days.at(-1)?.date} · ${dash.timeZone}`
    : dash.rangeLabel
  const demoLabel = dash.mode === 'demo' ? t(dash.locale, 'watermark') : ''
  const footerText = [demoLabel, !opening && !last ? footer : ''].filter(Boolean).join(' · ')
  const dense = (page.tiles?.length ?? 0) >= 4 || !!page.ribbon?.length || page.layout === 'portraits'
  const sparse = !page.tiles?.length && !page.chart && !page.ribbon?.length

  useEffect(() => {
    const element = dialog.current
    if (!settingsOpen && element && !element.open) element.showModal()
  }, [settingsOpen])
  useLayoutEffect(() => {
    const frame = surface.current
    const body = frame?.querySelector('.story-content-body')
    if (!frame || !body) return
    const fit = () => fitStoryContent(frame)
    const observer = new ResizeObserver(fit)
    observer.observe(frame)
    observer.observe(body)
    fit()
    return () => observer.disconnect()
  }, [index])
  useEffect(() => {
    if (totals !== undefined || numerator == null) return
    const controller = new AbortController()
    setLegacyTotals(undefined)
    const yearRange: RangeInput = { ...range, preset: 'thisYear', customStart: null, customEnd: null, championId: null, augmentId: null, itemId: null }
    void readLegacyTotals(yearRange, games, { numerator, deaths, eligibleN }, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setLegacyTotals(result) })
      .catch(() => { if (!controller.signal.aborted) setLegacyTotals(null) })
    return () => controller.abort()
  }, [range, totals, numerator, deaths, eligibleN, games])

  function navigate(next: number) {
    setIndex(Math.max(0, Math.min(next, pages.length - 1)))
    setMessage('')
  }

  async function save() {
    if (!surface.current || saving || waitingForTotals) return
    setSaving(true)
    setMessage('')
    try {
      await saveStoryPage(surface.current, index, last && !anonymous && !includeAlias ? t(dash.locale, 'storyTitle') : null)
      setMessage(t(dash.locale, 'exportSaved'))
    } catch {
      setMessage(t(dash.locale, 'exportFailed'))
    } finally {
      setSaving(false)
      const activeDialog = dialog.current
      if (activeDialog?.open && !activeDialog.contains(document.activeElement)) activeDialog.focus()
    }
  }

  return (
    <dialog ref={dialog} className="story-dialog" aria-label={zh ? '乱斗年终故事' : 'Mayhem Year in Review'} onClose={onClose}
      onKeyDown={(event) => {
        if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'ArrowRight', 'ArrowLeft'].includes(event.key)) {
          event.preventDefault()
          navigate(index + (['ArrowDown', 'PageDown', 'ArrowRight'].includes(event.key) ? 1 : -1))
        }
      }}>
      <div className="story-stage">
        <div className="story-frame" ref={surface} data-tone={page.tone} data-density={intro ? 'intro' : overview ? 'overview' : buildLayout ? 'build' : page.mainChampion ? 'main-champion' : page.rankedChampions ? 'ranked-champions' : page.championRates ? 'champion-rates' : page.augmentOverview ? 'augment-overview' : page.rhythm ? `rhythm-${page.rhythm.mode}` : page.winHours ? 'win-hours' : page.marathon ? 'marathon' : page.late ? `late-${page.late.kind}` : page.companions ? 'companions' : dense ? 'dense' : sparse ? 'sparse' : 'regular'} data-testid="story-frame"
          onTouchStart={(event) => {
            const touch = event.touches[0]
            touchStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
          }}
          onTouchCancel={() => { touchStart.current = null }}
          onTouchEnd={(event) => {
            const start = touchStart.current
            touchStart.current = null
            if (!start) return
            const touch = event.changedTouches[0]
            const dx = touch.clientX - start.x
            const dy = touch.clientY - start.y
            if (Math.abs(dy) > 42 && Math.abs(dy) > Math.abs(dx) * 1.3) navigate(index + (dy < 0 ? 1 : -1))
          }}
          onWheel={(event) => {
            if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
            const now = performance.now()
            if (now - wheel.current.time > 170) wheel.current = { time: now, distance: 0, consumed: false }
            const gesture = wheel.current
            gesture.time = now
            gesture.distance += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1)
            if (!gesture.consumed && Math.abs(gesture.distance) >= 40) {
              gesture.consumed = true
              navigate(index + (gesture.distance > 0 ? 1 : -1))
            }
          }}>
          <div className={`story-art${page.art ? ' story-art-champion' : ''}`}>
            <img key={page.art ?? background} src={page.art ?? background} onError={(event) => {
              if (!event.currentTarget.src.endsWith(background)) event.currentTarget.src = background
            }} alt="" />
          </div>
          <div className="story-content" key={index} aria-live="polite" aria-busy={waitingForTotals}><div className="story-content-body">
            {intro ? <StoryIntro dash={openingData.global} page={page} firstDate={globalDays[0]?.date} activeDayCount={globalDays.length} />
              : overview ? <StoryOverview page={page} />
              : page.build ? <StoryBuildPage title={page.title} page={page.build} data={dash.poster.story?.builds} locale={dash.locale} />
              : page.augmentStory ? <StoryAugmentPage page={page} details={page.augmentStory} />
              : page.mainChampion ? <StoryMainChampion page={page} details={page.mainChampion} unavailable={unavailable} />
              : page.rankedChampions ? <StoryRankedChampions page={page} kicker={page.rankedChampions.kicker} />
              : page.championRates ? <StoryChampionRates page={page} details={page.championRates} />
              : page.companions ? <StoryCompanions page={page} unavailable={unavailable} />
              : page.augmentOverview ? <StoryAugmentOverview page={page} details={page.augmentOverview} />
              : page.rhythm ? <StoryRhythm page={page} details={page.rhythm} zh={zh} />
              : page.winHours ? <StoryWinHours page={page} details={page.winHours} zh={zh} />
              : page.marathon ? <StoryMarathon page={page} details={page.marathon} />
              : page.late ? <StoryLatePage page={page.late} />
              : <PageContent page={page} unavailable={unavailable} />}
          </div></div>
          {footerText ? <footer className="story-footer">{footerText}</footer> : null}
        </div>
        <progress className="story-progress" aria-label={zh ? '阅读进度' : 'Story progress'} max={pages.length} value={index + 1} />
        <div className="story-tools">
          <button type="button" onClick={() => void save()} aria-label={t(dash.locale, 'exportPng')} title={t(dash.locale, 'exportPng')} disabled={saving || waitingForTotals}>{saving ? '…' : '↓'}</button>
          <button type="button" onClick={() => dialog.current?.close()} aria-label={t(dash.locale, 'close')}>×</button>
          <button type="button" onClick={onSettings} aria-haspopup="dialog" aria-label={t(dash.locale, 'settings')} title={t(dash.locale, 'settings')}>⚙</button>
        </div>
        <span className="story-status" role="status">{message}</span>
      </div>
    </dialog>
  )
}

async function readLegacyTotals(
  range: RangeInput, games: number, expected: Pick<KdaMetric, 'numerator' | 'deaths' | 'eligibleN'>, signal: AbortSignal
): Promise<KdaMetric['totals']> {
  let cursor: string | null = null
  let kills = 0
  let deaths = 0
  let assists = 0
  let eligible = 0
  let seen = 0
  do {
    if (signal.aborted) return null
    const result = await window.aram.matchesList({ ...range, cursor })
    if (!result.ok || result.data.total !== games || !result.data.matches.length) return null
    for (const match of result.data.matches) {
      const kda = /^(\d+)\/(\d+)\/(\d+)$/.exec(match.kdaLabel)
      if (!kda) continue
      kills += Number(kda[1])
      deaths += Number(kda[2])
      assists += Number(kda[3])
      eligible += 1
    }
    seen += result.data.matches.length
    cursor = result.data.nextCursor
  } while (cursor && seen < games)
  return !cursor && seen === games && eligible === expected.eligibleN
    && kills + assists === expected.numerator && deaths === expected.deaths ? { kills, assists } : null
}

function StoryAugmentPage({ page, details }: { page: StoryPage; details: NonNullable<StoryPage['augmentStory']> }) {
  return <div className="story-build">
    <p className="story-build-kicker">{details.kicker}</p>
    <h2>{page.title}</h2>
    <p className="story-build-hero"><strong>{page.value}</strong><span>{page.unit}</span></p>
    <div className="story-build-self story-archmage-callout">
      {details.icon ? <img src={details.icon} data-augment-rarity={details.rarity} alt="" /> : null}
      <div><strong>{details.text}</strong>{details.detail ? <p>{details.detail}</p> : null}</div>
    </div>
    <ul className="story-archmage-grid">
      {page.tiles?.map((tile) => <li key={tile.label}>
        {tile.image ? <TileImage tile={tile} /> : null}
        <span>{tile.label}</span><strong>{tile.value}</strong>
      </li>)}
    </ul>
  </div>
}

function StoryRhythm({ page, details, zh }: { page: StoryPage; details: NonNullable<StoryPage['rhythm']>; zh: boolean }) {
  const monthly = details.mode === 'month'
  const bars = page.chart?.series ?? []
  const max = Math.max(1, ...bars.map(({ value }) => value))
  const step = monthly ? Math.max(1, Math.ceil(bars.length / 12)) : 3
  return <div className="story-rhythm">
    <p className="story-rhythm-kicker">{details.kicker}</p>
    <h2>{page.title}{!monthly && details.highlight ? <> <em>{Number(details.highlight)}{zh ? ' 点' : ':00'}</em>{details.suffix}</> : null}</h2>
    {monthly && details.highlight ? <>
      <p className="story-build-hero"><strong>{page.value}</strong><span>{page.unit}</span></p>
      <p>{page.caption}</p>
    </> : null}
    {details.highlight ? <div className="story-rhythm-chart" aria-label={page.chart?.label}>
      {bars.map(({ label, value }, i) => <div className="story-rhythm-column" key={label}
        data-peak={label === details.highlight} role="img" aria-label={`${label}: ${value}`}>
        <span className="story-rhythm-bar" style={{ height: `${value / max * 100}%` }}>
          {monthly && label === details.highlight ? <b>{page.value} {page.unit}</b> : null}
        </span>
        {i % step === 0 ? <small>{monthly ? label.slice(2).replace(/-0?/, '.') : i}</small> : null}
      </div>)}
    </div> : null}
    {!monthly && page.caption ? <p>{page.caption}</p> : null}
    {details.note ? <p className="story-rhythm-note">{details.note}</p> : null}
  </div>
}

function StoryWinHours({ page, details, zh }: { page: StoryPage; details: NonNullable<StoryPage['winHours']>; zh: boolean }) {
  const footer = details.footer
  const highlight = details.highlight
  return <div className="story-winhours">
    <p className="story-winhours-kicker">{details.kicker}</p>
    <h2>{highlight && page.title.startsWith(highlight)
      ? <><em>{highlight}</em>{page.title.slice(highlight.length)}</> : page.title}</h2>
    <div className="story-winhours-chart">
      {details.rows.map((row) => <div className="story-winhours-row" key={row.name}>
        <span className="story-winhours-name">{row.name}</span>
        <span className="story-winhours-track" role="img" aria-label={`${row.name} ${row.rateLabel}, ${row.gamesLabel}`}>
          {row.width > 0 ? <span style={{ width: `${row.width}%` }} /> : null}
        </span>
        <strong className="story-winhours-rate">{row.rateLabel}</strong>
        <span className="story-winhours-range">{row.range}</span>
        <span className="story-winhours-games">{row.gamesLabel}</span>
      </div>)}
    </div>
    {footer ? <p className="story-winhours-foot">{winHoursFooter(footer, zh)}</p> : null}
  </div>
}

function winHoursFooter(footer: NonNullable<NonNullable<StoryPage['winHours']>['footer']>, zh: boolean) {
  switch (footer.kind) {
    case 'pair':
      return zh
        ? <><b>{footer.best}</b>胜率最高 ({footer.bestRate})，<b>{footer.worst}</b>胜率最低 ({footer.worstRate})</>
        : <><b>{footer.best}</b> has the highest win rate ({footer.bestRate}), and <b>{footer.worst}</b> the lowest ({footer.worstRate}).</>
    case 'only':
      return zh
        ? <><b>{footer.name}</b>胜率最高 ({footer.rate})</>
        : <><b>{footer.name}</b> has the highest win rate ({footer.rate}).</>
    case 'flat':
      return zh
        ? <>打过的这几天，胜率都是 {footer.rate}</>
        : <>Win rate was {footer.rate} on every weekday you played.</>
    default: {
      const exhaustive: never = footer
      return exhaustive
    }
  }
}

function StoryMarathon({ page, details }: { page: StoryPage; details: NonNullable<StoryPage['marathon']> }) {
  return <div className="story-marathon">
    <p className="story-marathon-kicker">{details.kicker}</p>
    <p className="story-marathon-date">{details.date}</p>
    <h2>{page.title}</h2>
    <p className="story-marathon-hero"><strong>{details.games}</strong><span>{details.unit}</span></p>
    {details.caption.length ? <p className="story-marathon-caption">{details.caption.map((part, index) => part.accent
      ? <em key={index}>{part.text}</em>
      : <span key={index}>{part.text}</span>)}</p> : null}
    <div className="story-marathon-cards">
      {details.cards.map((card) => <article key={card.label}>
        <span>{card.label}</span>
        <p><strong>{card.value}</strong><small>{card.unit}</small></p>
      </article>)}
    </div>
  </div>
}

function StoryAugmentOverview({ page, details }: { page: StoryPage; details: NonNullable<StoryPage['augmentOverview']> }) {
  return <div className="story-augment-overview">
    <p className="story-augment-kicker">{details.kicker}</p>
    <h2>{page.title} <em>{page.value}</em> {details.titleSuffix}</h2>
    <p>{page.caption}</p>
    {page.tiles?.length ? <ul className="story-augment-cards">
      {page.tiles.map((tile, index) => <li key={index}>
        <span className="story-augment-icon">{tile.image ? <TileImage tile={tile} /> : null}</span>
        <strong>{tile.label}</strong>
        <small>{tile.value}<br />{tile.detail}</small>
      </li>)}
    </ul> : null}
    {details.frequency ? <p className="story-augment-frequency"><em>{details.leader}</em>{' '}{details.frequency}</p> : null}
  </div>
}

function StoryCompanions({ page, unavailable }: { page: StoryPage; unavailable: string }) {
  return <div className="story-companions">
    <h2>{page.title}</h2>
    {page.value ? <p className="story-build-hero"><strong>{page.value}</strong><span>{page.unit}</span></p> : null}
    {page.companions?.length ? <ul className="story-companion-list">
      {page.companions.map((row, index) => <li key={index}>
        <div className="story-companion-identity">
          <span>{row.image ? <TileImage tile={{ image: row.image, label: row.name }} /> : null}</span>
          <strong>{row.name}</strong>
        </div>
        <dl>{row.stats.map((stat) => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>
      </li>)}
    </ul> : <p>{unavailable}</p>}
  </div>
}

function StoryChampionRates({ page, details }: { page: StoryPage; details: NonNullable<StoryPage['championRates']> }) {
  return <div className="story-champion-rates" data-low={details.low}>
    <p className="story-rate-kicker">{details.kicker}</p>
    <h2>{page.title}</h2>
    {page.tiles?.length ? <ul className="story-rate-cards">
      {page.tiles.map((tile, index) => <li key={index}>
        <span className="story-rate-art">{tile.image ? <TileImage tile={tile} /> : null}</span>
        <strong>{tile.label}</strong><b>{tile.value}</b><small>{tile.detail}</small>
      </li>)}
    </ul> : null}
    {details.note ? <p className="story-rate-note">{details.leader ? <em>{details.leader}</em> : null}{' '}{details.note}</p> : null}
  </div>
}

function StoryRankedChampions({ page, kicker }: { page: StoryPage; kicker: string }) {
  return <div className="story-ranked">
    <p className="story-ranked-kicker">{kicker}</p>
    <h2>{page.title}</h2>
    <ol className="story-ranked-list">
      {page.tiles?.map((tile, index) => <li key={index}>
        <span className="story-ranked-art">{tile.image ? <TileImage tile={tile} /> : null}</span>
        <b className="story-ranked-number">{index + 1}</b>
        <span className="story-ranked-info"><strong>{tile.label}</strong><small>{tile.detail}</small></span>
      </li>)}
    </ol>
  </div>
}

function StoryMainChampion({ page, details, unavailable }: { page: StoryPage; details: NonNullable<StoryPage['mainChampion']>; unavailable: string }) {
  return <div className="story-main">
    <p className="story-main-kicker">{details.kicker}</p>
    <h2>{page.title}</h2>
    {details.title ? <p className="story-main-title">{details.title}</p> : null}
    <dl className="story-main-stats">
      {page.tiles?.map((tile) => <div key={tile.label}>
        <dt>{tile.label || tile.unit}</dt><dd><strong>{tile.value}</strong>{tile.unit && tile.value !== '—' ? <span>{tile.unit}</span> : null}</dd>
      </div>)}
    </dl>
    {details.caption ? <p className="story-main-caption">{details.caption}</p> : null}
    <p>{details.loadoutLabel}</p>
    {details.augments.length ? <ul className="story-main-augments">
      {details.augments.map((tile, index) => <li key={index}>
        {tile.image ? <TileImage tile={tile} /> : null}
        <span><strong>{tile.label}</strong><small>{tile.value}</small></span>
      </li>)}
    </ul> : <p className="story-caption">{unavailable}</p>}
  </div>
}

function StoryOverview({ page }: { page: StoryPage }) {
  return (
    <>
      <p className="story-overview-count">{page.caption}</p>
      <h2>{page.title}</h2>
      <dl className="story-overview-grid">
        {page.tiles?.map((tile) => <div key={tile.label}>
          <dt>{tile.label}</dt>
          <dd><strong>{tile.value}</strong>{tile.unit && tile.value !== '—' ? <span>{tile.unit}</span> : null}</dd>
        </div>)}
      </dl>
    </>
  )
}

function StoryIntro({ dash, page, firstDate, activeDayCount }: {
  dash: DashboardModel
  page: StoryPage
  firstDate?: string
  activeDayCount: number
}) {
  const zh = dash.locale === 'zh-CN'
  const [year, month, day] = firstDate?.split('-').map(Number) ?? []
  const date = firstDate == null ? null : zh
    ? `${year} 年 ${month} 月 ${day} 日`
    : new Intl.DateTimeFormat(dash.locale, { timeZone: 'UTC', dateStyle: 'long' }).format(new Date(firstDate))
  const highlight = zh ? '第一局' : 'first recorded'
  const [before, after] = page.title.split(highlight)
  const time = dash.metrics.playtimeSeconds
  const average = time.value != null && time.eligibleN > 0 ? Math.round(time.value / time.eligibleN) : null
  const short = time.value != null && time.value < 3600
  const total = time.value == null ? null : Math.round(time.value / (short ? 60 : 3600)).toLocaleString(dash.locale)
  const totalUnit = short ? (zh ? '分钟' : 'minutes') : (zh ? '个小时' : 'hours')
  const averageLabel = average == null ? '' : zh
    ? `${Math.floor(average / 60)} 分 ${average % 60} 秒`
    : `${Math.floor(average / 60)}m ${average % 60}s`
  const activeDays = activeDayCount.toLocaleString(dash.locale)

  return (
    <>
      <p className="story-intro-kicker">{zh ? '故事的开始' : 'The beginning'}</p>
      {date ? <p className="story-intro-date">{date}</p> : null}
      <h2>{before}<em>{highlight}</em>{after}</h2>
      {activeDayCount > 0 ? <p className="story-intro-copy">{zh
        ? <>从那以后，你在 <strong>{activeDays}</strong> 个不同的日子里打开过它，一共打了</>
        : <>Since then, you opened it on <strong>{activeDays}</strong> different days and played</>}</p> : null}
      <p className="story-number"><strong>{page.value}</strong><span>{page.unit}</span></p>
      {total != null && average != null ? <p className="story-intro-time">{zh
        ? <>{time.excludedN ? '有时长记录的对局共' : '一共'} <strong>{total}</strong> {totalUnit}，平均一局 {averageLabel}</>
        : <><strong>{total}</strong> {totalUnit} {time.excludedN ? 'recorded' : 'in total'}, averaging {averageLabel} per game</>}</p> : null}
    </>
  )
}

function PageContent({ page, unavailable }: { page: StoryPage; unavailable: string }) {
  const series = page.chart?.series ?? []
  const chartMax = Math.max(0, ...series.map((entry) => entry.value))
  const chartStep = Math.ceil(series.length / 6)
  const hasContent = (page.value && page.value !== '—') || page.tiles?.length || page.ribbon?.length || chartMax > 0
  return (
    <>
      <h2>{page.title}</h2>
      {page.value && page.value !== '—' ? <p className="story-number"><strong>{page.value}</strong>{page.unit ? <span>{page.unit}</span> : null}</p> : null}
      {page.caption ? <p className="story-caption">{page.caption}</p> : null}
      {page.tiles?.length ? <ul className={`story-tiles story-tiles-${page.layout ?? 'grid'}`}>{page.tiles.map((tile, i) => <li key={i}>
        {tile.image ? <TileImage tile={tile} /> : page.layout === 'portraits' ? <span className="story-tile-blank" aria-hidden="true">{tile.label.slice(0, 1)}</span> : null}
        <span className="story-tile-text"><span>{tile.label}</span>{tile.value ? <strong>{tile.value}</strong> : null}{tile.detail ? <small>{tile.detail}</small> : null}</span>
      </li>)}</ul> : null}
      {chartMax > 0 ? <figure className="story-chart">
        <figcaption>{page.chart?.label}</figcaption>
        <div className="story-bars">
          {series.map(({ label, value }, i) => <div className="story-bar" key={label}
            title={`${label}: ${value}`} aria-label={`${label}: ${value}`} role="img">
            <span style={{ height: `${value / chartMax * 100}%` }} />
            {i % chartStep === 0 ? <small>{label}</small> : null}
          </div>)}
        </div>
      </figure> : null}
      {page.ribbon?.length ? <ul className="story-ribbon" aria-label={page.title}>{page.ribbon.map((tile, i) =>
        <li key={i} title={tile.label}>{tile.image ? <TileImage tile={tile} named /> : <span>{tile.label}</span>}</li>
      )}</ul> : null}
      {!hasContent ? <p className="story-caption">{unavailable}</p> : null}
    </>
  )
}

function TileImage({ tile, named = false }: { tile: StoryTile; named?: boolean }) {
  return <img src={tile.image ?? undefined} data-augment-rarity={tile.rarity} alt={named ? tile.label : ''} onError={(event) => { event.currentTarget.hidden = true }} />
}

function fitStoryContent(frame: HTMLDivElement) {
  const content = frame.querySelector<HTMLElement>('.story-content')
  const body = content?.querySelector<HTMLElement>('.story-content-body')
  if (!content || !body) return
  const css = getComputedStyle(content)
  const available = content.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom)
  const scale = Math.min(1, Math.max(0, available - 1) / Math.max(1, body.offsetHeight))
  body.style.setProperty('--story-fit', String(scale))
  const footer = frame.querySelector('footer')?.offsetHeight ?? 0
  const artHeight = frame.clientHeight - footer - parseFloat(css.paddingBottom) - body.offsetHeight * scale
  frame.style.setProperty('--story-fit-art', `${Math.min(frame.clientHeight * .9, artHeight + frame.clientHeight * .095)}px`)
}

async function saveStoryPage(source: HTMLDivElement, index: number, safeTitle: string | null): Promise<void> {
  const stage = document.createElement('div')
  Object.assign(stage.style, { position: 'fixed', left: '-30000px', top: '0' })
  const frame = source.cloneNode(true) as HTMLDivElement
  const title = frame.querySelector('h2')
  if (title && safeTitle) title.textContent = safeTitle
  frame.classList.add('story-png-frame')
  frame.removeAttribute('data-testid')
  stage.append(frame)
  document.body.append(stage)
  try {
    await document.fonts.ready
    await Promise.all([...frame.querySelectorAll('img')].map(async (img) => {
      try { await img.decode() } catch { img.remove() }
    }))
    fitStoryContent(frame)
    const blob = await toBlob(frame, { width: 402, height: 874, pixelRatio: 3, skipFonts: true })
    if (!blob || blob.size < 1000) throw new Error('story-export-empty')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ARAM-Mayhem-Story-${String(index + 1).padStart(2, '0')}.png`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } finally {
    stage.remove()
  }
}
