import type { GameView } from './match-facts'
import { summarizeStoryLate, type StoryLate } from './story-late'
import { addCalendarDays } from './time'
import { ARCHMAGE_AUGMENT, JEWELED_BRACELET_ID, JEWELED_GAUNTLET_IDS, PURIST_CASTER_AUGMENT, summarizeStoryBuilds, type StoryBuilds } from './story-builds'

interface RecordCount {
  games: number
  wins: number
  losses: number
}

export interface StoryMatch {
  startUtc: number
  championId: number | null
  durationSeconds: number | null
  kills: number | null
  deaths: number | null
  assists: number | null
  damage: number | null
  items: number[]
  augments: string[]
}

export interface StoryFacts {
  first: StoryMatch | null
  mostKills: StoryMatch | null
  mostDamage: StoryMatch | null
  mostAssists: StoryMatch | null
  longest: StoryMatch | null
  firstPenta: StoryMatch | null
  days: Array<RecordCount & { date: string; seconds: number | null }>
  hours: number[]
  latestDawn?: { startUtc: number; championId: number | null; resultState: string }
  /** 清晨 5–11、午后 11–17、傍晚 17–20、晚上 20–24、深夜 0–5。 */
  dayparts: RecordCount[]
  /** Sunday = 0. */
  weekdays: RecordCount[]
  periods: RecordCount[]
  recent: Array<RecordCount & { championId: number }>
  opponents: Array<RecordCount & { championId: number }>
  teammateResults: Record<string, RecordCount>
  damageLeader: { games: number; eligible: number }
  uniquePlayers: number | null
  builds: StoryBuilds
  archmage: { picks: number; withPurist: number; byChampion: Record<string, number> }
  jeweled: { picks: number; withBracelet: number; byChampion: Record<string, number> }
  mainChampion?: { id: number; firstUtc: number; highlight: string | null; augments: Array<{ id: string; count: number }> }
  late: StoryLate
}

const emptyCount = (): RecordCount => ({ games: 0, wins: 0, losses: 0 })

function addResult(count: RecordCount, result: string): void {
  count.games += 1
  if (result === 'win') count.wins += 1
  if (result === 'loss') count.losses += 1
}

function addChampion(counts: Map<number, RecordCount>, champion: number, result: string): void {
  const count = counts.get(champion) ?? emptyCount()
  addResult(count, result)
  counts.set(champion, count)
}

type DatedGame = GameView & { startUtc: number }

function match(game: DatedGame | undefined): StoryMatch | null {
  if (!game) return null
  return {
    startUtc: game.startUtc,
    championId: game.championId,
    durationSeconds: game.durationSeconds,
    kills: game.kills,
    deaths: game.deaths,
    assists: game.assists,
    damage: game.championDamage,
    items: game.itemIds,
    augments: game.augmentIds
  }
}

function best(games: DatedGame[], field: 'kills' | 'assists' | 'championDamage' | 'durationSeconds'): StoryMatch | null {
  let leader: DatedGame | undefined
  for (const game of games) {
    const value = game[field]
    if (value != null && (leader == null || value > (leader[field] ?? -1))) leader = game
  }
  return match(leader)
}

function mainChampion(games: DatedGame[]): StoryFacts['mainChampion'] {
  const byChampion = new Map<number, { games: DatedGame[]; wins: number }>()
  for (const game of games) {
    if (game.championId == null) continue
    const row = byChampion.get(game.championId) ?? { games: [], wins: 0 }
    row.games.push(game)
    if (game.resultState === 'win') row.wins += 1
    byChampion.set(game.championId, row)
  }
  const favorite = [...byChampion].sort(([a, left], [b, right]) =>
    right.games.length - left.games.length || right.wins - left.wins || a - b)[0]
  if (!favorite) return undefined
  const [id, row] = favorite
  const augments = new Map<string, number>()
  let maxTakedowns = -1
  let highlight: string | null = null
  for (const game of row.games) {
    for (const augment of new Set(game.augmentIds)) augments.set(augment, (augments.get(augment) ?? 0) + 1)
    if (game.kills != null && game.deaths != null && game.assists != null && game.kills + game.assists > maxTakedowns) {
      maxTakedowns = game.kills + game.assists
      highlight = `${game.kills}/${game.deaths}/${game.assists}`
    }
  }
  return { id, firstUtc: row.games[0].startUtc, highlight, augments: [...augments]
    .map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)).slice(0, 4) }
}

export function longestActiveStreak(dates: string[]): number {
  const unique = [...new Set(dates)].sort()
  let best = 0
  let run = 0
  let previous = ''
  for (const date of unique) {
    run = previous && addCalendarDays(previous, 1) === date ? run + 1 : 1
    previous = date
    if (run > best) best = run
  }
  return best
}

export function buildStoryFacts(games: GameView[], timeZone: string): StoryFacts {
  const ordered = games.filter((game): game is DatedGame => game.startUtc != null).sort((a, b) => a.startUtc - b.startUtc)
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  })
  const dated = ordered.map((game) => {
    const parts = Object.fromEntries(formatter.formatToParts(game.startUtc).map(({ type, value }) => [type, value]))
    return { game, date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour), minute: Number(parts.minute) }
  })
  const lastDate = dated.at(-1)?.date
  const recentStart = lastDate ? addCalendarDays(lastDate, -89) : ''
  const recent = new Map<number, RecordCount>()
  const opponents = new Map<number, RecordCount>()
  const days = new Map<string, StoryFacts['days'][number]>()
  const periods = Array.from({ length: 5 }, emptyCount)
  const dayparts = Array.from({ length: 5 }, emptyCount)
  const weekdays = Array.from({ length: 7 }, emptyCount)
  const hours = Array<number>(24).fill(0)
  let latestDawn: StoryFacts['latestDawn']
  let dawnMinute = -1
  const damageLeader = { games: 0, eligible: 0 }
  const players = new Set<string>()
  const teammateResults = new Map<string, RecordCount>()
  const archmage: StoryFacts['archmage'] = { picks: 0, withPurist: 0, byChampion: {} }
  const jeweled: StoryFacts['jeweled'] = { picks: 0, withBracelet: 0, byChampion: {} }
  for (const { game, date, hour, minute } of dated) {
    const clockMinute = hour * 60 + minute
    if (hour < 6 && clockMinute >= dawnMinute) {
      dawnMinute = clockMinute
      latestDawn = { startUtc: game.startUtc, championId: game.championId, resultState: game.resultState }
    }
    if (JEWELED_GAUNTLET_IDS.some((id) => game.augmentIds.includes(id))) {
      jeweled.picks += 1
      if (game.augmentIds.includes(JEWELED_BRACELET_ID)) {
        jeweled.withBracelet += 1
        if (game.championId != null) jeweled.byChampion[game.championId] = (jeweled.byChampion[game.championId] ?? 0) + 1
      }
    }
    if (game.augmentIds.includes(String(ARCHMAGE_AUGMENT))) {
      archmage.picks += 1
      if (game.augmentIds.includes(String(PURIST_CASTER_AUGMENT))) archmage.withPurist += 1
      if (game.championId != null) archmage.byChampion[game.championId] = (archmage.byChampion[game.championId] ?? 0) + 1
    }
    hours[hour] += 1
    const period = hour < 6 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : hour < 22 ? 3 : 4
    addResult(periods[period], game.resultState)
    const daypart = hour < 5 ? 4 : hour < 11 ? 0 : hour < 17 ? 1 : hour < 20 ? 2 : 3
    addResult(dayparts[daypart], game.resultState)
    const [year, month, dayOfMonth] = date.split('-').map(Number)
    addResult(weekdays[new Date(Date.UTC(year, month - 1, dayOfMonth)).getUTCDay()], game.resultState)
    const day = days.get(date) ?? { date, ...emptyCount(), seconds: null }
    addResult(day, game.resultState)
    if (game.durationSeconds != null) day.seconds = (day.seconds ?? 0) + game.durationSeconds
    days.set(date, day)
    if (date >= recentStart && game.championId != null) addChampion(recent, game.championId, game.resultState)
    if (game.rivals.length === 5) {
      for (const champion of new Set(game.rivals)) addChampion(opponents, champion, game.resultState)
    }
    if (game.lobbyDamageMax != null && game.championDamage != null) {
      damageLeader.eligible += 1
      if (game.championDamage >= game.lobbyDamageMax) damageLeader.games += 1
    }
    for (const key of game.otherPlayerKeys) players.add(key)
    for (const key of new Set(game.allies.map((ally) => ally.playerKey))) {
      const count = teammateResults.get(key) ?? emptyCount()
      addResult(count, game.resultState)
      teammateResults.set(key, count)
    }
  }
  const championRows = (counts: Map<number, RecordCount>) =>
    [...counts].map(([championId, count]) => ({ championId, ...count })).sort((a, b) => b.games - a.games || a.championId - b.championId)
  return {
    first: match(ordered[0]),
    mostKills: best(ordered, 'kills'),
    mostDamage: best(ordered, 'championDamage'),
    mostAssists: best(ordered, 'assists'),
    longest: best(ordered, 'durationSeconds'),
    firstPenta: match(ordered.find((game) => (game.pentaKills ?? 0) > 0)),
    days: [...days.values()],
    hours,
    latestDawn,
    dayparts,
    weekdays,
    periods,
    recent: championRows(recent),
    opponents: championRows(opponents).filter((row) => row.wins + row.losses >= 5)
      .sort((a, b) => a.wins / (a.wins + a.losses) - b.wins / (b.wins + b.losses)).slice(0, 3),
    teammateResults: Object.fromEntries([...teammateResults].filter(([, count]) => count.games >= 5)),
    damageLeader,
    uniquePlayers: players.size || null,
    builds: summarizeStoryBuilds(games),
    archmage,
    jeweled,
    mainChampion: mainChampion(ordered),
    late: summarizeStoryLate(ordered)
  }
}
