import { describe, expect, it } from 'vitest'
import { readStoredGame } from '../src/shared/match-facts'
import { ARCHMAGE_AUGMENT, classifyStoryBuild, jeweledGrid, summarizeStoryBuilds, TERRAIN_AUGMENT } from '../src/shared/story-builds'
import { buildStoryFacts } from '../src/shared/story-facts'

describe('story AP builds', () => {
  it('counts the jeweled pair per game and fills the grid with distinct champions', () => {
    const game = (championId: number, augmentIds: string[]) => readStoredGame({
      startUtc: 1, championId, resultState: 'win', kills: 0, deaths: 0, assists: 0,
      championDamage: 0, durationSeconds: 600, selfParticipantId: null, raw: null, augmentIds
    })
    const { jeweled } = buildStoryFacts([
      game(895, ['48', '1048', '3123']), game(236, ['1048']), game(59, ['3123'])
    ], 'UTC')
    expect(jeweled).toEqual({ picks: 2, withBracelet: 1, byChampion: { 895: 1 } })
    expect(jeweledGrid(jeweled.byChampion).map(([id]) => id)).toEqual([895, 236, 119, 42, 41, 166, 104, 51, 81])
  })

  it('uses the champion-specific rules and keeps incomplete inventories unknown', () => {
    for (const id of [224005, 226696, 223118, 222503]) expect(classifyStoryBuild('ashe', [id])).toBe(true)
    for (const id of [224005, 222503, 226653]) expect(classifyStoryBuild('trundle', [id])).toBe(true)
    expect(classifyStoryBuild('ashe', [226653])).toBe(false)
    expect(classifyStoryBuild('trundle', [223118])).toBe(false)
    expect(classifyStoryBuild('shaco', [223089])).toBe(true)
    expect(classifyStoryBuild('shaco', [226696])).toBe(false)
    expect(classifyStoryBuild('shaco', [226696, null])).toBeNull()
  })

  it('counts Archmage only in the player’s own AP Ashe games', () => {
    const makeGame = (itemId: number, augmentId?: number) => readStoredGame({
      startUtc: 1, championId: 22, resultState: 'win', kills: 0, deaths: 0, assists: 0,
      championDamage: 0, durationSeconds: 600, selfParticipantId: '1',
      raw: { participants: [{
        participantId: 1, teamId: 100, championId: 22,
        stats: {
          ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`item${i}`, i === 0 ? itemId : 0])),
          ...(augmentId == null ? {} : { playerAugment3: augmentId })
        }
      }] }
    })
    const builds = summarizeStoryBuilds([
      makeGame(226696, ARCHMAGE_AUGMENT),
      makeGame(3031, ARCHMAGE_AUGMENT),
      makeGame(224005)
    ])
    expect(builds.ashe.self).toMatchObject({ ap: 2, nonAp: 1, archmageAp: 1, unknownArchmageAp: 1 })
  })

  it('keeps self separate from encounters and detects Terrain’d in the stored slots', () => {
    function stats(item: number, augment?: number) {
      return Object.fromEntries([
        ...Array.from({ length: 7 }, (_, i) => [`item${i}`, i === 0 ? item : 0]),
        ...Array.from({ length: augment == null ? 0 : 6 }, (_, i) => [`playerAugment${i + 1}`, i === 2 ? augment : 0])
      ])
    }
    const game = readStoredGame({
      startUtc: 1, championId: 48, resultState: 'win', kills: 0, deaths: 0, assists: 0,
      championDamage: 0, durationSeconds: 600, selfParticipantId: '1',
      raw: { participants: [
        { participantId: 1, teamId: 100, championId: 48, stats: stats(226653, TERRAIN_AUGMENT) },
        { participantId: 2, teamId: 100, championId: 22, stats: stats(226696, 0) },
        { participantId: 3, teamId: 200, championId: 48, stats: stats(222503) },
        { participantId: 4, teamId: 200, championId: 35, stats: {} },
        { participantId: 5, teamId: 200, championId: 48, stats: stats(3031, TERRAIN_AUGMENT) }
      ] }
    })
    const builds = summarizeStoryBuilds([game])
    expect(builds.trundle.self).toMatchObject({ ap: 1, terrainAp: 1, apWins: 1 })
    expect(builds.trundle.enemy).toMatchObject({ ap: 1, directAp: 0, unknownTerrainAp: 1, terrainNonAp: 1 })
    expect(builds.ashe.ally.ap).toBe(1)
    expect(builds.shaco.enemy).toMatchObject({ unknown: 1, nonAp: 0 })
  })
})
