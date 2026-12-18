export const PLAYSTYLES = [
  { id: 'skirmish', zh: '战刺', en: 'Skirmisher' },
  { id: 'burst', zh: '进场法师 / 法刺', en: 'Engage mage' },
  { id: 'artillery', zh: '丢子 / 远程法师', en: 'Artillery mage' },
  { id: 'marksman', zh: 'ADC', en: 'ADC' },
  { id: 'vanguard', zh: '坦克 / 硬辅', en: 'Tank' },
  { id: 'enchanter', zh: '软辅', en: 'Enchanter' }
] as const

export type PlaystyleId = (typeof PLAYSTYLES)[number]['id']

const MARKSMAN = [10, 22, 42, 51, 81, 96, 104, 110, 119, 133, 145, 166, 202, 203, 221, 222, 235, 236, 360, 429, 498, 523, 15, 18, 21, 29, 67, 804, 895, 901]
const ENCHANTER = [16, 37, 40, 43, 44, 117, 147, 267, 350, 427, 432, 888, 902]
const VANGUARD = [3, 12, 14, 20, 27, 31, 32, 33, 36, 53, 54, 57, 72, 75, 78, 82, 83, 89, 98, 106, 111, 113, 150, 154, 201, 223, 412, 497, 516, 526, 897]
const BURST = [1, 7, 8, 9, 28, 38, 55, 60, 79, 84, 85, 103, 105, 127, 131, 245, 517, 518, 711, 876, 893]
const ARTILLERY = [4, 13, 17, 25, 26, 30, 34, 45, 50, 61, 63, 68, 69, 74, 76, 90, 99, 101, 112, 115, 126, 134, 136, 142, 143, 161, 163, 268, 800, 910]
const SKIRMISH = [2, 5, 6, 11, 19, 23, 24, 35, 39, 41, 48, 56, 58, 59, 62, 64, 77, 80, 86, 91, 92, 102, 107, 114, 120, 121, 122, 141, 157, 164, 200, 233, 234, 238, 240, 246, 254, 266, 420, 421, 555, 777, 799, 805, 875, 887, 904, 950]

export const PLAYSTYLE_BY_CHAMPION: ReadonlyMap<number, PlaystyleId> = new Map([
  ...MARKSMAN.map((id) => [id, 'marksman'] as const),
  ...ENCHANTER.map((id) => [id, 'enchanter'] as const),
  ...VANGUARD.map((id) => [id, 'vanguard'] as const),
  ...BURST.map((id) => [id, 'burst'] as const),
  ...ARTILLERY.map((id) => [id, 'artillery'] as const),
  ...SKIRMISH.map((id) => [id, 'skirmish'] as const)
])

export function playstyleOf(championId: number): PlaystyleId {
  return PLAYSTYLE_BY_CHAMPION.get(championId) ?? 'skirmish'
}
