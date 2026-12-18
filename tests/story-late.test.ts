import { describe, expect, it } from 'vitest'
import championNames from '../src/shared/champion-names.json'
import { classifyHeldItem } from '../src/shared/item-classes'
import { readStoredGame } from '../src/shared/match-facts'
import { PLAYSTYLE_BY_CHAMPION, playstyleOf } from '../src/shared/playstyles'
import { summarizeStoryLate } from '../src/shared/story-late'

describe('late story pages', () => {
  it('assigns every named champion to one playstyle', () => {
    const ids = Object.keys(championNames).map(Number)
    const missing = ids.filter((id) => !PLAYSTYLE_BY_CHAMPION.has(id))
    const duplicateCount = ids.length - PLAYSTYLE_BY_CHAMPION.size
    expect(missing).toEqual([])
    expect(duplicateCount).toBe(0)
    expect(playstyleOf(157)).toBe('skirmish')
    expect(playstyleOf(22)).toBe('marksman')
    expect(playstyleOf(16)).toBe('enchanter')
  })

  it('separates boots, components and finished items', () => {
    expect(classifyHeldItem(6333)).toBe('finished')
    expect(classifyHeldItem(3008)).toBe('boot')
    expect(classifyHeldItem(1001)).toBe('component')
    expect(classifyHeldItem(1037)).toBe('component')
    expect(classifyHeldItem(2052)).toBe('other')
  })

  it('summarizes multikills, retired augments, patches and item games', () => {
    const story = summarizeStoryLate([
      readGame('2026-04-20T12:00:00Z', '16.8.1', 91, 'win', 8, 1, [6333, 3008, 1037], ['220', '1220', '999001']),
      readGame('2026-04-21T12:00:00Z', '16.9.1', 22, 'loss', 2, 0, [6333], ['67', '1346', '3262', '3263', '3264', '3265']),
      readGame('2026-10-16T12:00:00Z', '16.21.4', 24, 'loss', 1, 0, [3089], ['1220'])
    ])
    expect(story.penta).toBe(1)
    expect(story.quadra).toBe(3)
    expect(story.firstPenta).toMatchObject({ championId: 91 })
    expect(story.retired).toEqual([
      { id: '1220', count: 2, lastUtc: Date.parse('2026-10-16T12:00:00Z') }
    ])
    expect(story.finishedItems.map((row) => row.id)).toEqual([6333, 3089])
    expect(story.finishedItems[0]).toMatchObject({ games: 2, wins: 1, losses: 1 })
    expect(story.boots[0]).toMatchObject({ id: 3008, games: 1 })
    expect(story.finishedKinds).toBe(2)
    expect(story.patches.map((row) => row.patch)).toEqual(['16.8', '16.9', '16.21'])
    expect(story.styles.find((row) => row.id === 'skirmish')?.champions).toEqual([24, 91])
    expect(story.mostKills?.kills).toBe(8)
    expect(story.longest?.durationSeconds).toBe(1900)
  })
})

function readGame(time: string, version: string, championId: number, resultState: string, kills: number, penta: number, itemIds: number[], augmentIds: string[]) {
  return readStoredGame({
    startUtc: Date.parse(time),
    championId,
    resultState,
    kills,
    deaths: 2,
    assists: 4,
    championDamage: 12000,
    durationSeconds: kills > 5 ? 900 : 1900,
    selfParticipantId: '1',
    itemIds,
    augmentIds,
    raw: {
      gameVersion: version,
      participants: Array.from({ length: 10 }, (_, index) => ({
        participantId: index + 1,
        teamId: index < 5 ? 100 : 200,
        championId: index === 0 ? championId : 200 + index,
        spell1Id: 4,
        stats: {
          kills, deaths: 2, assists: 4,
          totalDamageDealtToChampions: index === 0 ? 12000 : 1000,
          totalDamageTaken: 8000,
          totalHeal: 1500,
          pentaKills: index === 0 ? penta : 0,
          quadraKills: index === 0 ? 1 : 0
        }
      })),
      participantIdentities: [{ participantId: 1, playerKey: 'aaaaaaaaaaaaaaaa', playerId: 'Self' }]
    }
  })
}
