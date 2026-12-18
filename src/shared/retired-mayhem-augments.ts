// ARAM: Mayhem 4.0's thirteen full-pool removals:
// https://www.leagueoflegends.com/en-gb/news/game-updates/league-of-legends-patch-26-21-notes/
export const RETIRED_MAYHEM_ROTATION = '26.21'
const removed = new Set(['2128', '2024', '1356', '2063', '2031', '2006', '1220', '2042', '2095', '2082', '2046', '1345', '2118'])

export function retiredMayhemAugment(id: string): string | null {
  const canonical = id === '220' ? '1220' : id
  return removed.has(canonical) ? canonical : null
}
