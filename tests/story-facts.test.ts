import { describe, expect, it } from 'vitest'
import { readStoredGame } from '../src/shared/match-facts'
import { buildStoryFacts, longestActiveStreak } from '../src/shared/story-facts'

function readGame(time: string, resultState: string, kills: number, complete = true) {
  return readStoredGame({
    startUtc: Date.parse(time), championId: 157, resultState, kills, deaths: 2, assists: 5,
    championDamage: 10_000, durationSeconds: 600, selfParticipantId: '1', itemIds: [3031], augmentIds: ['170'],
    raw: {
      participants: Array.from({ length: 10 }, (_, index) => ({
        participantId: index + 1,
        teamId: index < 5 ? 100 : 200,
        championId: index ? 200 + index : 157,
        stats: index === 0 ? { totalDamageDealtToChampions: 10_000, pentaKills: kills >= 5 ? 1 : 0 }
          : complete || index < 9 ? { totalDamageDealtToChampions: 9000 } : {}
      })),
      participantIdentities: [
        { participantId: 1, playerKey: 'aaaaaaaaaaaaaaaa', playerId: 'Self' },
        { participantId: 2, playerKey: 'bbbbbbbbbbbbbbbb', playerId: 'Ally' }
      ]
    }
  })
}

describe('mobile story facts', () => {
  it('buckets games by local day and keeps the loadout from the same highlight game', () => {
    const beforeMidnight = readGame('2026-02-02T07:55:00Z', 'loss', 3, false)
    const afterMidnight = readGame('2026-02-02T08:05:00Z', 'win', 5)
    const story = buildStoryFacts([afterMidnight, beforeMidnight], 'America/Los_Angeles')
    expect(story.days.map((row) => row.date)).toEqual(['2026-02-01', '2026-02-02'])
    expect(story.hours[23]).toBe(1)
    expect(story.hours[0]).toBe(1)
    expect(story.first?.startUtc).toBe(beforeMidnight.startUtc)
    expect(story.mostKills).toMatchObject({ kills: 5, items: [3031], augments: ['170'] })
    expect(story.firstPenta).toEqual(story.mostKills)
    expect(story.damageLeader).toEqual({ eligible: 1, games: 1 })
    expect(story.uniquePlayers).toBe(1)
    expect(story.opponents).toEqual([])
    expect(story.teammateResults).toEqual({})
  })

  it('requires five known results for opponent win rates and retains unknown teammate outcomes separately', () => {
    const outcomes = ['win', 'loss', 'loss', 'loss', 'win', 'remake']
    const games = outcomes.map((outcome, index) => readGame(`2026-02-0${index + 2}T08:05:00Z`, outcome, 1))
    const story = buildStoryFacts(games, 'UTC')
    expect(story.opponents).toHaveLength(3)
    expect(story.opponents[0]).toMatchObject({ games: 6, wins: 2, losses: 3 })
    expect(story.teammateResults['bbbbbbbbbbbbbbbb']).toEqual({ games: 6, wins: 2, losses: 3 })
    expect(buildStoryFacts(games.slice(0, 4).concat(games[5]), 'UTC').opponents).toEqual([])
  })

  it('buckets win rate by recap daypart and weekday, and counts consecutive days', () => {
    const games = [
      ['2026-05-02T04:30:00Z', 'loss'],
      ['2026-05-02T05:00:00Z', 'win'],
      ['2026-05-02T10:59:00Z', 'win'],
      ['2026-05-02T11:00:00Z', 'loss'],
      ['2026-05-02T16:00:00Z', 'win'],
      ['2026-05-02T17:00:00Z', 'win'],
      ['2026-05-02T19:30:00Z', 'loss'],
      ['2026-05-02T20:00:00Z', 'win'],
      ['2026-05-04T00:00:00Z', 'win']
    ].map(([time, result]) => readGame(time, result, 1))
    const story = buildStoryFacts(games, 'UTC')
    expect(story.dayparts.map((row) => [row.games, row.wins, row.losses])).toEqual([
      [2, 2, 0],
      [2, 1, 1],
      [2, 1, 1],
      [1, 1, 0],
      [2, 1, 1]
    ])
    expect(story.weekdays[6]).toMatchObject({ games: 8, wins: 5, losses: 3 })
    expect(story.weekdays[1]).toMatchObject({ games: 1, wins: 1, losses: 0 })
    expect(longestActiveStreak(story.days.map((day) => day.date))).toBe(1)
    expect(longestActiveStreak(['2026-01-01', '2026-01-02', '2026-01-04', '2026-01-05', '2026-01-06'])).toBe(3)
    expect(longestActiveStreak([])).toBe(0)
  })
})
