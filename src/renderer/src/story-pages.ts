import type { IconCatalog } from '@shared/bridge'
import type { DashboardModel } from '@shared/types'
import { longestActiveStreak } from '@shared/story-facts'
import { buildLateStoryPages, type LatePage } from './late-story'
import { friendName } from '@shared/privacy'
import { ARCHMAGE_CHAMPIONS, BUILD_CHAMPIONS, JEWELED_GAUNTLET_IDS, PURIST_CASTER_AUGMENT, jeweledGrid } from '@shared/story-builds'
import championNames from '@shared/champion-names.json'
import itemNames from '@shared/item-names.json'
import augmentCatalog from '@shared/augment-catalog.json'
import challengeCatalog from '@shared/challenge-catalog.json'

const bundledAugments = import.meta.glob<string>('./assets/augments/*.png', { eager: true, query: '?url', import: 'default' })
const challengeIcons = import.meta.glob<string>('./assets/challenges/*.png', { eager: true, query: '?url', import: 'default' })

export interface StoryTile {
  label: string
  value?: string
  unit?: string
  detail?: string
  image?: string | null
  rarity?: string
}

export interface StoryPage {
  title: string
  art?: string | null
  tone: 'ice' | 'violet' | 'jade' | 'ember' | 'rose'
  value?: string
  unit?: string
  caption?: string
  tiles?: StoryTile[]
  layout?: 'grid' | 'list' | 'portraits'
  chart?: { label: string; series: Array<{ label: string; value: number }> }
  ribbon?: StoryTile[]
  build?: { focus: 'ashe' | 'trundle'; portraits: Record<'ashe' | 'shaco' | 'trundle', string | null> }
  augmentStory?: { kicker: string; icon: string | null; rarity?: string; text: string; detail?: string }
  mainChampion?: { kicker: string; title?: string; caption?: string; loadoutLabel: string; augments: StoryTile[] }
  rankedChampions?: { kicker: string }
  championRates?: { kicker: string; low: boolean; leader?: string; note?: string }
  companions?: Array<{ name: string; image?: string | null; stats: StoryTile[] }>
  augmentOverview?: { kicker: string; titleSuffix: string; leader?: string; frequency?: string }
  rhythm?: { kicker: string; mode: 'month' | 'hour'; highlight?: string; suffix?: string; note?: string }
  winHours?: {
    kicker: string
    highlight?: string
    rows: Array<{ name: string; range: string; rateLabel: string; width: number; gamesLabel: string }>
    footer?:
      | { kind: 'pair'; best: string; bestRate: string; worst: string; worstRate: string }
      | { kind: 'only'; name: string; rate: string }
      | { kind: 'flat'; rate: string }
  }
  marathon?: {
    kicker: string
    date: string
    games: string
    unit: string
    caption: Array<{ text: string; accent?: boolean }>
    cards: Array<{ label: string; value: string; unit: string }>
  }
  late?: LatePage
}

export function storyAsset(url?: string | null): string | null {
  return url && /^(?:\/assets\/|wrapped-asset:\/\/local\/)[A-Za-z0-9%._/-]+$/.test(url) ? url : null
}

export function buildStoryPages(
  dash: DashboardModel, opening: { global: DashboardModel; year: DashboardModel },
  icons: IconCatalog | null, alias: string, anonymous: boolean, combat: DashboardModel['metrics']['aggregateKda']['totals']
): StoryPage[] {
  const { locale, poster, champions } = dash
  const story = poster.story
  const summary = poster.summary
  const lang = locale === 'zh-CN' ? 'zh' : 'en'
  const l = (zh: string, en: string) => lang === 'zh' ? zh : en
  const unavailable = l('暂无可用记录', 'No records available')
  const n = (value?: number | null) => value == null ? '—' : value.toLocaleString(locale, { maximumFractionDigits: 1 })
  const pct = (wins: number, games: number) => games > 0 ? `${n(wins / games * 100)}%` : '—'
  const winRate = ({ wins, losses }: { wins: number; losses: number }) => pct(wins, wins + losses)
  const gameUnit = l('局', 'games')
  const gameCount = (games: number) => `${n(games)} ${gameUnit}`
  const date = (value?: number | null) => value == null ? undefined : new Intl.DateTimeFormat(locale, {
    timeZone: dash.timeZone, year: 'numeric', month: 'short', day: 'numeric'
  }).format(value)
  const champion = (id?: number | null) => id == null ? '—' : icons?.champions[id]?.name ?? (championNames as Names)[id]?.[lang] ?? `#${id}`
  const splash = (id?: number | null) => id == null ? null : storyAsset(icons?.champions[id]?.splash)
  const portrait = (id?: number | null) => id == null ? null : storyAsset(icons?.champions[id]?.portrait)
  const favorite = champions[0]
  const favoriteIcon = icons?.champions[favorite?.championId]
  const main = story?.mainChampion?.id === favorite?.championId ? story?.mainChampion : undefined
  const face = splash(favorite?.championId)
  const archmage = dash.augments.available ? story?.archmage : undefined
  const jeweled = dash.augments.available ? story?.jeweled : undefined
  const jeweledHeroes = jeweledGrid(jeweled?.byChampion ?? {})
  const shortNames = ['死歌', '寒冰', '提莫', '船长', 'EZ', '德莱文', '金克斯', '奶妈', '大树']
  const chapterArt = (i: number) => splash(champions[i]?.championId) ?? face
  const buildPage = (focus: 'ashe' | 'trundle'): StoryPage => ({
    title: l('这一年，你遇到了', 'This year, you met'),
    tone: 'violet',
    art: splash(BUILD_CHAMPIONS[focus]),
    build: {
      focus,
      portraits: {
        ashe: portrait(BUILD_CHAMPIONS.ashe),
        shaco: portrait(BUILD_CHAMPIONS.shaco),
        trundle: portrait(BUILD_CHAMPIONS.trundle)
      }
    }
  })
  const itemTile = (id: number, count?: number): StoryTile => ({
    label: (itemNames as Names)[id]?.[lang] ?? icons?.items[id]?.name ?? dash.items.rows.find((row) => row.itemId === id)?.name ?? `#${id}`,
    value: count == null ? undefined : gameCount(count),
    image: storyAsset(icons?.items[id]?.icon)
  })
  const augmentArt = (id: string): string | null => {
    const tile = icons?.augments[id]
    return (tile?.colored ? storyAsset(tile.icon) : null)
      ?? bundledAugments[`./assets/augments/${id}.png`] ?? storyAsset(tile?.icon)
  }
  const augmentTile = (id: string, count?: number): StoryTile => ({
    label: (augmentCatalog as Names)[id]?.[lang] ?? icons?.augments[id]?.name ?? dash.augments.rows.find((row) => row.augmentId === id)?.name ?? `#${id}`,
    value: count == null ? undefined : `${n(count)} ${l('次', 'picks')}`,
    rarity: rarity(id),
    image: augmentArt(id)
  })
  const augmentRows = dash.augments.rows
  const topAugment = augmentRows[0]
  const rarity = (id: string) => ({
    kSilver: 'silver', kGold: 'gold', kPrismatic: 'prismatic'
  } as Record<string, string>)[(augmentCatalog as Record<string, { rarity: string }>)[id]?.rarity] ?? icons?.augments[id]?.rarity
  const days = story?.days ?? []
  const months = new Map<string, number>()
  for (const day of days) months.set(day.date.slice(0, 7), (months.get(day.date.slice(0, 7)) ?? 0) + day.games)
  const monthSeries = [...months].map(([label, value]) => ({ label, value }))
  const peakMonth = [...monthSeries].sort((a, b) => b.value - a.value)[0]
  const peakMonthDays = days.filter((day) => day.date.startsWith(peakMonth?.label ?? '-'))
  const monthWins = peakMonthDays.reduce((sum, day) => sum + day.wins, 0)
  const monthLosses = peakMonthDays.reduce((sum, day) => sum + day.losses, 0)
  const [peakYear, peakMonthNumber] = peakMonth?.label.split('-').map(Number) ?? []
  const peakMonthName = peakMonth ? new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(peakYear, peakMonthNumber - 1, 1))) : ''
  const dailyAverage = peakMonth ? n(peakMonth.value / new Date(Date.UTC(peakYear, peakMonthNumber, 0)).getUTCDate()) : '—'
  const peakDay = [...days].sort((a, b) => b.games - a.games)[0]
  const daypartMeta = [
    { name: l('清晨', 'Dawn'), range: l('5-11点', '5–11'), headline: l('清晨的你最强', "You're strongest at dawn") },
    { name: l('午后', 'Afternoon'), range: l('11-17点', '11–17'), headline: l('午后的你最强', "You're strongest in the afternoon") },
    { name: l('傍晚', 'Dusk'), range: l('17-20点', '17–20'), headline: l('傍晚的你最强', "You're strongest at dusk") },
    { name: l('晚上', 'Night'), range: l('20-24点', '20–24'), headline: l('晚上的你最强', "You're strongest at night") },
    { name: l('深夜', 'Late night'), range: l('0-5点', '0–5'), headline: l('深夜的你最强', "You're strongest late at night") }
  ]
  const daypartRows = daypartMeta.map((meta, index) => {
    const row = story?.dayparts[index] ?? { games: 0, wins: 0, losses: 0 }
    const decided = row.wins + row.losses
    return { ...meta, index, ...row, decided, rate: decided > 0 ? row.wins / decided : null }
  })
  const strongestPart = [...daypartRows].filter((row) => row.rate != null)
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0) || b.decided - a.decided || a.index - b.index)[0]
  const maxPartRate = strongestPart?.rate ?? 0
  const weekdayNames = lang === 'zh'
    ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const weekdayRows = (story?.weekdays ?? []).map((row, index) => {
    const decided = row.wins + row.losses
    return { index, name: weekdayNames[index] ?? '', ...row, decided, rate: decided > 0 ? row.wins / decided : null }
  }).filter((row) => row.rate != null)
  const byRate = (direction: 1 | -1) => [...weekdayRows].sort((a, b) => direction * ((a.rate ?? 0) - (b.rate ?? 0)) || b.decided - a.decided)[0]
  const bestWeekday = byRate(-1)
  const worstWeekday = byRate(1)
  const weekdayRate = (row: { wins: number; losses: number }) => pct(row.wins, row.wins + row.losses)
  const flatWeekdays = weekdayRows.length > 1 && bestWeekday && worstWeekday && weekdayRate(bestWeekday) === weekdayRate(worstWeekday)
  const weekdayFooter: NonNullable<StoryPage['winHours']>['footer'] = !bestWeekday ? undefined
    : flatWeekdays ? { kind: 'flat', rate: weekdayRate(bestWeekday) }
    : worstWeekday && bestWeekday.index !== worstWeekday.index
      ? { kind: 'pair', best: bestWeekday.name, bestRate: weekdayRate(bestWeekday), worst: worstWeekday.name, worstRate: weekdayRate(worstWeekday) }
      : { kind: 'only', name: bestWeekday.name, rate: weekdayRate(bestWeekday) }
  const streak = longestActiveStreak(days.map((day) => day.date))
  const averagePerDay = days.length ? days.reduce((sum, day) => sum + day.games, 0) / days.length : 0
  let peakDate = ''
  if (peakDay) {
    const [year, month, day] = peakDay.date.split('-').map(Number)
    peakDate = lang === 'zh'
      ? `${year}年${month}月${day}日`
      : new Intl.DateTimeFormat(locale, { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(Date.UTC(year, month - 1, day)))
  }
  const marathonCaption: Array<{ text: string; accent?: boolean }> = []
  if (peakDay && peakDay.wins + peakDay.losses > 0) {
    marathonCaption.push({ text: l('那天胜率 ', 'Win rate that day was ') }, { text: pct(peakDay.wins, peakDay.wins + peakDay.losses), accent: true })
  }
  if (peakDay?.seconds) {
    const roundedHours = Math.round(peakDay.seconds / 3600)
    if (roundedHours < 1) {
      marathonCaption.push({ text: marathonCaption.length
        ? l('。这一天的对局加起来不到 1 小时', '. Those games added up to under an hour')
        : l('这一天的对局加起来不到 1 小时', 'Those games added up to under an hour') })
    } else {
      marathonCaption.push(
        { text: marathonCaption.length ? l('。这一天的对局加起来 ', '. Those games added up to ') : l('这一天的对局加起来 ', 'Those games added up to ') },
        { text: n(roundedHours), accent: true },
        { text: l(' 小时', ' hours') }
      )
    }
  }
  const hours = story?.hours.map((value, hour) => ({ label: String(hour).padStart(2, '0'), value })) ?? []
  const topHour = [...hours].sort((a, b) => b.value - a.value)[0]
  const dawn = story?.latestDawn
  const dawnCount = hours.slice(0, 6).reduce((sum, hour) => sum + hour.value, 0)
  const dawnDate = dawn ? new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: dash.timeZone }).format(dawn.startUtc) : ''
  const dawnTime = dawn ? new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: dash.timeZone }).format(dawn.startUtc) : ''
  const dawnResult = dawn?.resultState === 'win' ? l('，还赢了', ', and you won')
    : dawn?.resultState === 'loss' ? l('，这局输了', ', and you lost') : ''
  const rateCandidates = champions.filter((row) => row.wins + row.losses >= 10)
  function championRatePage(low: boolean): StoryPage {
    const order = low ? 1 : -1
    const rows = [...rateCandidates].sort((a, b) => order * (a.wins / (a.wins + a.losses) - b.wins / (b.wins + b.losses))
      || b.games - a.games || a.championId - b.championId).slice(0, 3)
    const leader = rows[0]
    const name = (id: number) => l(icons?.champions[id]?.title || champion(id), champion(id))
    return {
      title: low ? l('这几位，有点难', 'The tougher rolls') : l('拿到它们，就是稳', 'Your steadiest picks'),
      tone: low ? 'jade' : 'rose',
      art: splash(leader?.championId) ?? face,
      tiles: rows.map((row) => ({
        label: name(row.championId), value: winRate(row), detail: gameCount(row.games), image: splash(row.championId) ?? portrait(row.championId)
      })),
      championRates: {
        kicker: low ? l('胜率最低的英雄', 'Lowest champion win rates') : l('胜率最高的英雄', 'Highest champion win rates'),
        low,
        leader: leader ? name(leader.championId) : undefined,
        note: leader ? (low
          ? l(`打了 ${gameCount(leader.games)}，只赢了 ${gameCount(leader.wins)}`, `won ${n(leader.wins)} of ${gameCount(leader.games)}.`)
          : l(`打了 ${gameCount(leader.games)}，胜率 ${winRate(leader)}`, `played ${gameCount(leader.games)} with a ${winRate(leader)} win rate.`))
          : l('当前范围内没有英雄达到 10 局明确胜负。', 'No champion has 10 games with a known result in this range.')
      }
    }
  }
  const { global, year } = opening
  const first = global.poster.story?.first
  const allies = poster.playedWith
  const teammate = allies[0]
  const items = dash.items.rows
  const wins = dash.metrics.winRate.wins
  const losses = dash.metrics.winRate.losses
  const firstArt = splash(first?.championId) ?? face
  const winRateTile = { label: l('胜率', 'Win rate'), value: pct(wins, wins + losses) }
  const kdaTile = { label: 'KDA', value: dash.kdaText }
  const overviewKda = year.metrics.aggregateKda.value
  const overviewWinRate = year.metrics.winRate.value
  const damage = year.poster.summary?.totalDamage
  const compactDamage = lang === 'zh' && damage != null && damage >= 10000
  const overview: StoryTile[] = [
    { label: l('胜场', 'Wins'), value: n(year.metrics.winRate.wins), unit: l('场', '') },
    { ...winRateTile, value: overviewWinRate?.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) ?? '—', unit: '%' },
    { label: l('用过的英雄', 'Champions played'), value: n(year.champions.length), unit: l('个', '') },
    { label: l('拿过的海克斯', 'Augments picked'), value: year.augments.rows.length ? n(year.augments.rows.length) : '—', unit: l('种', '') },
    { label: l('击杀', 'Kills'), value: n(combat?.kills), unit: l('次', '') },
    { label: l('助攻', 'Assists'), value: n(combat?.assists), unit: l('次', '') },
    { label: l('场均 KDA', 'KDA'), value: overviewKda?.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? year.kdaText },
    { label: l('造成伤害', 'Damage dealt'), value: n(compactDamage ? Math.round(damage / 10000) : damage), unit: compactDamage ? '万' : '' }
  ]

  const pages: Array<StoryPage | false> = [
    { title: l('你打下了这段记录里的第一局海斗', 'You played your first recorded Mayhem game'), tone: 'ice', art: firstArt,
      value: n(global.metrics.games.value), unit: gameUnit },
    { title: l('把这些局摊开来看', 'Your run, by the numbers'), tone: 'jade', art: chapterArt(1), tiles: overview,
      caption: l(`今年的 ${n(year.metrics.games.value)} 局海斗`, `${n(year.metrics.games.value)} Mayhem games this year`) },
    (['ashe', 'shaco'] as const).some((key) => Object.values(story?.builds?.[key] ?? {}).some((row) => row.ap > 0)) && buildPage('ashe'),
    Object.values(story?.builds?.trundle ?? {}).some((row) => row.ap > 0) && buildPage('trundle'),
    !!archmage?.picks && { title: l('这一年，你拿下了', 'This year, you picked'), tone: 'violet',
      art: splash(30) ?? face, value: n(archmage?.picks), unit: l('次大法师', 'Archmage picks'),
      augmentStory: {
        kicker: l('居家办公？', 'Working from home?'),
        icon: augmentArt(String(PURIST_CASTER_AUGMENT)),
        rarity: rarity(String(PURIST_CASTER_AUGMENT)),
        text: archmage ? l(`其中 ${n(archmage.withPurist)} 把选到了纯粹主义术士`, `${n(archmage.withPurist)} of those games also had Purist - Caster`) : unavailable,
        detail: l('真的能居家了吗？', 'Can you really work from home now?')
      },
      tiles: ARCHMAGE_CHAMPIONS.map((id, index) => ({
        label: lang === 'zh' ? shortNames[index] : champion(id),
        image: portrait(id),
        value: archmage ? n(archmage.byChampion[id] ?? 0) : '—'
      })) },
    !!jeweled?.picks && { title: l('这一年，你拿下了', 'This year, you picked'), tone: 'violet',
      art: splash(jeweledHeroes[0]?.[0]) ?? face, value: n(jeweled?.picks), unit: l('次珠光护手', 'Jeweled Gauntlet picks'),
      augmentStory: {
        kicker: l('大梦一场', 'What a Dream'),
        icon: augmentArt(JEWELED_GAUNTLET_IDS[1]),
        rarity: rarity(JEWELED_GAUNTLET_IDS[1]),
        text: jeweled ? l(`其中 ${n(jeweled.withBracelet)} 把选到了珠光手镯`, `${n(jeweled.withBracelet)} of those games also had Jeweled Bracelet`) : unavailable
      },
      tiles: jeweledHeroes.map(([id, label]) => ({
        label: lang === 'zh' ? label : champion(id), image: portrait(id),
        value: jeweled ? n(jeweled.byChampion[id] ?? 0) : '—'
      })) },
    { title: l(favoriteIcon?.title || champion(favorite?.championId), champion(favorite?.championId)), tone: 'rose', art: face,
      tiles: favorite ? [
        { label: '', value: n(favorite.games), unit: gameUnit },
        { label: l('胜率', 'Win rate'), value: favorite.winRate?.toLocaleString(locale, { minimumFractionDigits: 1 }) ?? '—', unit: '%' },
        { label: 'KDA', value: favorite.kda?.toLocaleString(locale, { minimumFractionDigits: 2 }) ?? favorite.kdaText }
      ] : [],
      mainChampion: {
        kicker: l('你的本命英雄', 'Your main champion'),
        title: favoriteIcon?.title ? l(favoriteIcon.name, favoriteIcon.title) : undefined,
        caption: main ? [
          l(`${new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: dash.timeZone }).format(main.firstUtc)}第一次用它`, `First played ${date(main.firstUtc)}`),
          main.highlight ? l(`最猛的一局 ${main.highlight}`, `Most takedowns: ${main.highlight}`) : ''
        ].filter(Boolean).join(l('，', ' · ')) : undefined,
        loadoutLabel: l('用它时最常拿：', 'Most picked with this champion'),
        augments: main?.augments.map(({ id, count }) => ({ ...augmentTile(id), value: `${n(count)} ${l('次', 'picks')}` })) ?? []
      } },
    { title: l('这几个英雄陪你最久', 'The champions you kept coming back to'), tone: 'ice', art: chapterArt(2),
      rankedChampions: { kicker: l('出场最多的五位', 'Your five most played') },
      tiles: champions.slice(0, 5).map((row) => ({
        label: l(icons?.champions[row.championId]?.title || champion(row.championId), champion(row.championId)),
        detail: `${gameCount(row.games)} · ${l('胜率', 'Win rate')} ${row.winRate == null ? '—' : `${row.winRate.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`}`,
        image: splash(row.championId) ?? portrait(row.championId)
      })) },
    { title: peakMonth ? l(`${peakMonthName}，你打了`, `In ${peakMonthName}, you played`) : unavailable, tone: 'violet', art: splash(245) ?? chapterArt(7),
      value: n(peakMonth?.value), unit: gameUnit,
      caption: peakMonth ? l(`平均每天 ${dailyAverage} 局，这个月胜率 ${pct(monthWins, monthWins + monthLosses)}`,
        `${dailyAverage} games per day · ${pct(monthWins, monthWins + monthLosses)} win rate`) : undefined,
      rhythm: { kicker: l('最上头的月份', 'Your busiest month'), mode: 'month', highlight: peakMonth?.label },
      chart: { label: l('每月对局', 'Games by month'), series: monthSeries } },
    { title: topHour?.value ? l('最常在', 'You played most often at') : unavailable, tone: 'ice', art: splash(157) ?? face,
      caption: topHour?.value ? l(`凌晨 0 点到 5 点之间，你打了 ${n(dawnCount)} 局`, `You played ${n(dawnCount)} games from midnight through 5 a.m.`) : undefined,
      rhythm: {
        kicker: l('你的作息', 'Your playing hours'), mode: 'hour',
        highlight: topHour?.value ? topHour.label : undefined, suffix: l('打开游戏', ''),
        note: dawn ? l(`最晚的一次是 ${dawnDate}凌晨 ${dawnTime}，用的是${champion(dawn.championId)}${dawnResult}`,
          `Your latest early-morning start was ${dawnTime} on ${dawnDate}, playing ${champion(dawn.championId)}${dawnResult}.`) : undefined
      },
      chart: { label: l('开局时段', 'Games by start hour'), series: hours } },
    { title: strongestPart?.headline ?? unavailable, tone: 'ember', art: chapterArt(4),
      winHours: strongestPart ? {
        kicker: l('什么时候最能赢', 'When you win most'),
        highlight: lang === 'zh' ? strongestPart.name : undefined,
        rows: daypartRows.map((row) => ({
          name: row.name,
          range: row.range,
          rateLabel: row.rate == null ? '—' : pct(row.wins, row.decided),
          width: maxPartRate > 0 && row.rate != null ? row.rate / maxPartRate * 100 : 0,
          gamesLabel: lang === 'zh' ? `${n(row.games)} 局` : `${n(row.games)} ${row.games === 1 ? 'game' : 'games'}`
        })),
        footer: weekdayFooter
      } : undefined },
    { title: peakDay ? l('这一天你连打了', 'You played') : unavailable, tone: 'rose', art: chapterArt(9),
      marathon: peakDay ? {
        kicker: l('最疯狂的一天', 'The wildest day'),
        date: peakDate,
        games: n(peakDay.games),
        unit: gameUnit,
        caption: marathonCaption,
        cards: [
          { label: l('最长连续打了', 'Longest streak'), value: n(streak), unit: l('天', streak === 1 ? 'day' : 'days') },
          { label: l('打的那些天平均', 'Average on days you played'), value: averagePerDay.toLocaleString(locale, { maximumFractionDigits: 1 }), unit: l('局/天', 'games/day') }
        ]
      } : undefined },
    ...(story?.late ? buildLateStoryPages({
      locale, timeZone: dash.timeZone, zh: lang === 'zh', l, n, champion, portrait, splash,
      item: (id) => { const tile = itemTile(id); return { label: tile.label, image: tile.image ?? null } },
      augment: (id) => { const tile = augmentTile(id); return { label: tile.label, image: tile.image ?? null, rarity: tile.rarity } },
      totalGames: dash.metrics.games.value,
      late: story.late,
      art: chapterArt
    }) : []),
    { title: l('这一年你拿了', 'This year, you picked'), tone: 'ember', art: chapterArt(6),
      value: augmentRows.length ? n(augmentRows.reduce((sum, row) => sum + row.count, 0)) : '—',
      caption: augmentRows.length ? l(`一共 ${n(augmentRows.length)} 种。拿得最多的是：`, `${n(augmentRows.length)} distinct augments. Your most picked:`) : unavailable,
      augmentOverview: {
        kicker: l('海克斯', 'Augments'), titleSuffix: l('次海克斯', 'augments'),
        leader: topAugment ? augmentTile(topAugment.augmentId).label : undefined,
        frequency: topAugment ? l(
          `拿了 ${n(topAugment.count)} 次，差不多每 ${n(Math.round(dash.metrics.games.value / topAugment.count))} 局就有一次`,
          `was picked ${n(topAugment.count)} times, about once every ${n(Math.round(dash.metrics.games.value / topAugment.count))} games`
        ) : undefined
      },
      tiles: augmentRows.slice(0, 6).map((row) => ({
        ...augmentTile(row.augmentId),
        value: l(`${n(row.count)} 次 · 胜率`, `${n(row.count)} picks · Win rate`),
        detail: row.winRate == null ? '—' : `${row.winRate.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
      })) },
    championRatePage(false),
    championRatePage(true),
    { title: l('陪伴赋予游戏不同的意义', 'Good company changes the game'), tone: 'jade', art: splash(teammate?.championId) ?? face,
      value: teammate ? n(teammate.games) : undefined, unit: l('局并肩作战', 'games together'),
      companions: allies.slice(0, 5).map((row) => {
        const losses = row.losses ?? story?.teammateResults?.[row.playerKey]?.losses
        return {
          name: friendName(row.playerId, anonymous, alias),
          image: row.profileIconId == null ? null : storyAsset(icons?.profileIcons?.[row.profileIconId]),
          stats: [
            { label: l('胜场', 'Wins'), value: n(row.wins) },
            { label: l('胜率', 'Win rate'), value: losses == null ? '—' : pct(row.wins, row.wins + losses) },
            { label: l('占总对局', 'Share of all games'), value: pct(row.games, dash.metrics.games.value) }
          ]
        }
      }) },
    { title: alias || l('海克斯大乱斗', 'ARAM Mayhem'), tone: 'ice', art: face,
      value: n(dash.metrics.games.value), unit: gameUnit,
      tiles: [
        winRateTile, kdaTile, { label: l('最长连胜', 'Win streak'), value: n(summary?.winStreak) },
        { label: l('最常用英雄', 'Most played'), value: champion(favorite?.championId), image: portrait(favorite?.championId) },
        ...(items[0] ? [{ ...itemTile(items[0].itemId), value: itemTile(items[0].itemId).label, label: l('招牌装备', 'Signature item') }] : []),
        ...((dash.profile?.challenges ?? []).slice(0, 1).map((card) => ({
          label: l('当前成就', 'Current challenge'),
          value: (challengeCatalog as Names)[card.id]?.[lang] ?? card.name,
          image: challengeIcons[`./assets/challenges/${card.id}-${card.level.toLowerCase()}.png`]
        })))
      ] }
  ]
  return pages.filter((page) => page !== false)
}

type Names = Record<string, { zh: string; en: string }>
