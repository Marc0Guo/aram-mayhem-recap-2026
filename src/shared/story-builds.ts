import apItemIds from './ap-item-ids.json'

export const BUILD_CHAMPIONS = { ashe: 22, shaco: 35, trundle: 48 } as const
export const TERRAIN_AUGMENT = 2129
export const ARCHMAGE_AUGMENT = 2087
export const PURIST_CASTER_AUGMENT = 2018
export const ARCHMAGE_CHAMPIONS = [30, 22, 17, 41, 81, 119, 222, 16, 57] as const
export const JEWELED_GAUNTLET_IDS = ['48', '1048'] as const
export const JEWELED_BRACELET_ID = '3123'
export const JEWELED_CHAMPIONS = [
  [236, '卢锡安'], [119, '德莱文'], [42, '飞机'], [895, '尼菈'], [104, '男枪'],
  [166, '阿克尚'], [51, '女警'], [81, 'EZ'], [56, '梦魇'], [91, '男刀'],
  [59, '皇子'], [254, '蔚'], [222, '金克斯'], [41, '船长'], [202, '烬'],
  [950, '纳亚菲利'], [141, '凯隐'], [238, '劫'], [18, '小炮'], [777, '永恩'],
  [92, '锐雯'], [904, '亚恒'], [157, '亚索'], [246, '奇亚娜'], [235, '赛娜'], [14, '赛恩']
] as const
const JEWELED_FALLBACK = [236, 119, 42, 41, 166, 104, 51, 81, 59]

export function jeweledGrid(byChampion: Record<string, number>) {
  const ranked = JEWELED_CHAMPIONS.filter(([id]) => (byChampion[id] ?? 0) > 0)
    .sort(([a], [b]) => byChampion[b] - byChampion[a])
  const fillers = JEWELED_FALLBACK.flatMap((id) => {
    const champion = JEWELED_CHAMPIONS.find(([championId]) => championId === id)
    return champion && !ranked.includes(champion) ? [champion] : []
  })
  return [...ranked, ...fillers].slice(0, 9)
}

type BuildChampion = keyof typeof BUILD_CHAMPIONS
type Side = 'self' | 'ally' | 'enemy'

const MANDATE = [4005, 224005, 324005]
const TORCH = [2503, 222503]
const AP_ITEMS: Record<BuildChampion, Set<number>> = {
  ashe: new Set([...MANDATE, ...TORCH, 6696, 226696, 3118, 223118]),
  // Base ability power from Riot Data Dragon item metadata for 16.21.1 and 16.24.1.
  shaco: new Set(apItemIds),
  trundle: new Set([...MANDATE, ...TORCH, 6653, 226653, 773151])
}

const CHAMPIONS = new Map<number, BuildChampion>(
  (Object.keys(BUILD_CHAMPIONS) as BuildChampion[]).map((name) => [BUILD_CHAMPIONS[name], name])
)

export function storyBuildChampion(id: number | null): BuildChampion | undefined {
  return id == null ? undefined : CHAMPIONS.get(id)
}

export interface StoryBuildAppearance {
  champion: BuildChampion
  side: Side
  ap: boolean | null
  terrain: boolean | null
  archmage: boolean | null
}

export function classifyStoryBuild(champion: BuildChampion, items: Array<number | null>): boolean | null {
  if (items.some((item) => item != null && AP_ITEMS[champion].has(item))) return true
  return items.some((item) => item == null || item < 0) ? null : false
}

interface BuildCounts {
  ap: number
  nonAp: number
  unknown: number
  terrainAp: number
  directAp: number
  terrainNonAp: number
  unknownTerrainAp: number
  apWins: number
  archmageAp: number
  unknownArchmageAp: number
}

export type StoryBuilds = Record<BuildChampion, Record<Side, BuildCounts>>

const counts = (): BuildCounts => ({
  ap: 0, nonAp: 0, unknown: 0, terrainAp: 0, directAp: 0, terrainNonAp: 0, unknownTerrainAp: 0, apWins: 0,
  archmageAp: 0, unknownArchmageAp: 0
})

const sides = () => ({ self: counts(), ally: counts(), enemy: counts() })

export function summarizeStoryBuilds(games: Array<{ builds: StoryBuildAppearance[]; resultState: string }>): StoryBuilds {
  const result: StoryBuilds = { ashe: sides(), shaco: sides(), trundle: sides() }
  for (const game of games) {
    for (const build of game.builds) {
      const row = result[build.champion][build.side]
      if (build.ap == null) {
        row.unknown += 1
        continue
      }
      if (!build.ap) {
        row.nonAp += 1
        if (build.terrain) row.terrainNonAp += 1
        continue
      }
      row.ap += 1
      if (build.side === 'self' && game.resultState === 'win') row.apWins += 1
      if (build.champion === 'ashe' && build.side === 'self') {
        if (build.archmage) row.archmageAp += 1
        if (build.archmage == null) row.unknownArchmageAp += 1
      }
      if (build.champion !== 'trundle') continue
      if (build.terrain == null) row.unknownTerrainAp += 1
      else if (build.terrain) row.terrainAp += 1
      else row.directAp += 1
    }
  }
  return result
}
