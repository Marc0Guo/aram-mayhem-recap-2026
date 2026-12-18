import { RETIRED_MAYHEM_ROTATION, retiredMayhemAugment } from './retired-mayhem-augments'
import { classifyHeldItem } from './item-classes'
import type { GameView } from './match-facts'
import { PLAYSTYLES, playstyleOf, type PlaystyleId } from './playstyles'

export interface StorySpotlight {
  startUtc: number
  championId: number | null
  kills: number | null
  deaths: number | null
  assists: number | null
  damage: number | null
  damageTaken: number | null
  heal: number | null
  resultState: string
  items: number[]
  augments: string[]
}

export interface ItemTally {
  id: number
  games: number
  wins: number
  losses: number
}

export interface StoryLate {
  championCount: number
  topShare: number | null
  onceIds: number[]
  onceCount: number
  styles: Array<{ id: PlaystyleId; games: number; wins: number; losses: number; champions: number[] }>
  finishedKinds: number
  favoriteItem: ItemTally | null
  finishedItems: ItemTally[]
  boots: ItemTally[]
  mostKills: StorySpotlight | null
  penta: number
  quadra: number
  firstPenta: { startUtc: number; championId: number | null } | null
  pentaChampions: number[]
  damageLead: { games: number; wins: number; losses: number; eligible: number }
  overall: { wins: number; losses: number }
  longest: (StorySpotlight & { durationSeconds: number }) | null
  shortestSeconds: number | null
  averageSeconds: number | null
  patches: Array<{ patch: string; averageSeconds: number; games: number }>
  mostDamage: StorySpotlight | null
  mostTaken: StorySpotlight | null
  mostHeal: StorySpotlight | null
  mostAssists: StorySpotlight | null
  retiredKinds: number
  retiredRotation?: typeof RETIRED_MAYHEM_ROTATION
  retiredPicks: number
  retired: Array<{ id: string; count: number; lastUtc: number }>
}


function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

function spotlight(game: GameView & { startUtc: number }): StorySpotlight {
  return {
    startUtc: game.startUtc,
    championId: game.championId,
    kills: game.kills,
    deaths: game.deaths,
    assists: game.assists,
    damage: game.championDamage,
    damageTaken: game.damageTaken,
    heal: finite(game.extraStats?.totalHeal),
    resultState: game.resultState,
    items: [...new Set(game.itemIds)].slice(0, 7),
    augments: [...new Set(game.augmentIds)].slice(0, 6)
  }
}

function prefer(current: number, best: number, gameUtc: number, bestUtc: number): boolean {
  return current > best || (current === best && gameUtc < bestUtc)
}

export function readGamePatch(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null
  const version = (raw as { gameVersion?: unknown }).gameVersion
  if (typeof version !== 'string') return null
  const [major, minor] = version.split('.')
  if (!/^\d+$/.test(major ?? '') || !/^\d+$/.test(minor ?? '')) return null
  return `${major}.${minor}`
}

export function summarizeStoryLate(games: GameView[]): StoryLate {
  const dated = games.filter((game): game is GameView & { startUtc: number } => game.startUtc != null)
  const byChampion = new Map<number, { games: number; wins: number; losses: number }>()
  const styles = new Map<PlaystyleId, { games: number; wins: number; losses: number; champions: Map<number, number> }>()
  for (const style of PLAYSTYLES) styles.set(style.id, { games: 0, wins: 0, losses: 0, champions: new Map() })
  const items = new Map<number, ItemTally>()
  const retired = new Map<string, { count: number; lastUtc: number }>()
  let penta = 0
  let quadra = 0
  let firstPenta: StoryLate['firstPenta'] = null
  const pentaByChampion = new Map<number, number>()
  const damageLead = { games: 0, wins: 0, losses: 0, eligible: 0 }
  const overall = { wins: 0, losses: 0 }
  let mostKills: (GameView & { startUtc: number }) | null = null
  let mostKillsValue = -1
  let mostDamage: (GameView & { startUtc: number }) | null = null
  let mostDamageValue = -1
  let mostTaken: (GameView & { startUtc: number }) | null = null
  let mostTakenValue = -1
  let mostHeal: (GameView & { startUtc: number }) | null = null
  let mostHealValue = -1
  let mostAssists: (GameView & { startUtc: number }) | null = null
  let mostAssistsValue = -1
  let longest: (GameView & { startUtc: number }) | null = null
  let longestSeconds = -1
  let shortestSeconds: number | null = null
  let durationSum = 0
  let durationGames = 0
  const patches = new Map<string, { seconds: number; games: number }>()

  for (const game of dated) {
    if (game.resultState === 'win') overall.wins += 1
    if (game.resultState === 'loss') overall.losses += 1
    if (game.championId != null) {
      const row = byChampion.get(game.championId) ?? { games: 0, wins: 0, losses: 0 }
      row.games += 1
      if (game.resultState === 'win') row.wins += 1
      if (game.resultState === 'loss') row.losses += 1
      byChampion.set(game.championId, row)
      const style = styles.get(playstyleOf(game.championId))
      if (style) {
        style.games += 1
        if (game.resultState === 'win') style.wins += 1
        if (game.resultState === 'loss') style.losses += 1
        style.champions.set(game.championId, (style.champions.get(game.championId) ?? 0) + 1)
      }
    }
    for (const id of new Set(game.itemIds)) {
      const kind = classifyHeldItem(id)
      if (kind !== 'finished' && kind !== 'boot') continue
      const tally = items.get(id) ?? { id, games: 0, wins: 0, losses: 0 }
      tally.games += 1
      if (game.resultState === 'win') tally.wins += 1
      if (game.resultState === 'loss') tally.losses += 1
      items.set(id, tally)
    }
    const retiredIds = new Set(game.augmentIds.map(retiredMayhemAugment))
    for (const id of retiredIds) {
      if (id == null) continue
      const row = retired.get(id) ?? { count: 0, lastUtc: game.startUtc }
      row.count += 1
      if (game.startUtc > row.lastUtc) row.lastUtc = game.startUtc
      retired.set(id, row)
    }
    if (game.pentaKills != null) penta += game.pentaKills
    if (game.quadraKills != null) quadra += game.quadraKills
    if ((game.pentaKills ?? 0) > 0 && (firstPenta == null || game.startUtc < firstPenta.startUtc)) {
      firstPenta = { startUtc: game.startUtc, championId: game.championId }
    }
    if ((game.pentaKills ?? 0) > 0 && game.championId != null) {
      pentaByChampion.set(game.championId, (pentaByChampion.get(game.championId) ?? 0) + (game.pentaKills ?? 0))
    }
    if (game.lobbyDamageMax != null && game.championDamage != null) {
      damageLead.eligible += 1
      if (game.championDamage >= game.lobbyDamageMax) {
        damageLead.games += 1
        if (game.resultState === 'win') damageLead.wins += 1
        if (game.resultState === 'loss') damageLead.losses += 1
      }
    }
    if (game.kills != null && prefer(game.kills, mostKillsValue, game.startUtc, mostKills?.startUtc ?? Number.POSITIVE_INFINITY)) {
      mostKills = game
      mostKillsValue = game.kills
    }
    if (game.championDamage != null && prefer(game.championDamage, mostDamageValue, game.startUtc, mostDamage?.startUtc ?? Number.POSITIVE_INFINITY)) {
      mostDamage = game
      mostDamageValue = game.championDamage
    }
    if (game.damageTaken != null && prefer(game.damageTaken, mostTakenValue, game.startUtc, mostTaken?.startUtc ?? Number.POSITIVE_INFINITY)) {
      mostTaken = game
      mostTakenValue = game.damageTaken
    }
    const heal = finite(game.extraStats?.totalHeal)
    if (heal != null && prefer(heal, mostHealValue, game.startUtc, mostHeal?.startUtc ?? Number.POSITIVE_INFINITY)) {
      mostHeal = game
      mostHealValue = heal
    }
    if (game.assists != null && prefer(game.assists, mostAssistsValue, game.startUtc, mostAssists?.startUtc ?? Number.POSITIVE_INFINITY)) {
      mostAssists = game
      mostAssistsValue = game.assists
    }
    const timed = game.resultState !== 'remake' && game.durationSeconds != null && game.durationSeconds > 0
    if (timed && game.durationSeconds != null) {
      durationSum += game.durationSeconds
      durationGames += 1
      if (shortestSeconds == null || game.durationSeconds < shortestSeconds) shortestSeconds = game.durationSeconds
      if (game.durationSeconds > longestSeconds) {
        longest = game
        longestSeconds = game.durationSeconds
      }
      if (game.patch) {
        const row = patches.get(game.patch) ?? { seconds: 0, games: 0 }
        row.seconds += game.durationSeconds
        row.games += 1
        patches.set(game.patch, row)
      }
    }
  }

  const championRows = [...byChampion.entries()].sort((a, b) => b[1].games - a[1].games || a[0] - b[0])
  const totalGames = championRows.reduce((sum, [, row]) => sum + row.games, 0)
  const topGames = championRows.slice(0, 10).reduce((sum, [, row]) => sum + row.games, 0)
  const once = championRows.filter(([, row]) => row.games === 1).map(([id]) => id)
  const finished = [...items.values()].filter((row) => classifyHeldItem(row.id) === 'finished')
    .sort((a, b) => b.games - a.games || a.id - b.id)
  const boots = [...items.values()].filter((row) => classifyHeldItem(row.id) === 'boot')
    .sort((a, b) => b.games - a.games || a.id - b.id)
  const retiredRows = [...retired.entries()].map(([id, row]) => ({ id, ...row }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
  const recentPatches = [...patches.entries()]
    .sort((a, b) => comparePatch(b[0], a[0]))
    .slice(0, 3)
    .reverse()
    .map(([patch, row]) => ({ patch, averageSeconds: row.seconds / row.games, games: row.games }))

  return {
    championCount: championRows.length,
    topShare: totalGames > 0 ? topGames / totalGames : null,
    onceIds: once.slice(0, 10),
    onceCount: once.length,
    styles: [...styles.entries()]
      .map(([id, row]) => ({
        id,
        games: row.games,
        wins: row.wins,
        losses: row.losses,
        champions: [...row.champions.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3).map(([id]) => id)
      }))
      .filter((row) => row.games > 0)
      .sort((a, b) => b.games - a.games || a.id.localeCompare(b.id)),
    finishedKinds: finished.length,
    favoriteItem: finished[0] ?? null,
    finishedItems: finished.slice(0, 6),
    boots: boots.slice(0, 3),
    mostKills: mostKills ? spotlight(mostKills) : null,
    penta,
    quadra,
    firstPenta,
    pentaChampions: [...pentaByChampion.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 10).map(([id]) => id),
    damageLead,
    overall,
    longest: longest?.durationSeconds != null ? { ...spotlight(longest), durationSeconds: longest.durationSeconds } : null,
    shortestSeconds,
    averageSeconds: durationGames > 0 ? durationSum / durationGames : null,
    patches: recentPatches,
    mostDamage: mostDamage ? spotlight(mostDamage) : null,
    mostTaken: mostTaken ? spotlight(mostTaken) : null,
    mostHeal: mostHeal ? spotlight(mostHeal) : null,
    mostAssists: mostAssists ? spotlight(mostAssists) : null,
    retiredKinds: retiredRows.length,
    retiredRotation: RETIRED_MAYHEM_ROTATION,
    retiredPicks: retiredRows.reduce((sum, row) => sum + row.count, 0),
    retired: retiredRows.slice(0, 6)
  }
}

function comparePatch(a: string, b: string): number {
  const [aMajor, aMinor] = a.split('.').map(Number)
  const [bMajor, bMinor] = b.split('.').map(Number)
  return aMajor - bMajor || aMinor - bMinor
}
