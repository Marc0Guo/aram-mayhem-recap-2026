import itemNames from './item-names.json'
import { isFinalEquipmentItem } from './final-items'

const names = itemNames as Record<string, { zh?: string }>

/** Basic components, starters, elixirs and trinkets. Finished legendaries stay out of this set. */
const COMPONENTS = new Set([
  1001, 1004, 1006, 1011, 1018, 1026, 1027, 1028, 1029, 1031, 1033, 1036, 1037, 1038, 1042, 1043,
  1052, 1053, 1054, 1055, 1056, 1057, 1058, 1082, 1083,
  2003, 2019, 2020, 2021, 2022, 2031, 2033, 2051, 2055, 2138, 2139, 2140,
  2420, 2421, 2422, 2508, 2512, 2522, 2525, 2526,
  3024, 3035, 3044, 3051, 3057, 3066, 3067, 3070, 3076, 3077, 3082, 3086,
  3105, 3108, 3113, 3114, 3119, 3123, 3133, 3134, 3144, 3145, 3155, 3211,
  3330, 3801, 3802, 3803, 3916, 4630, 4632, 4642, 6670
])

export type HeldItemKind = 'boot' | 'component' | 'finished' | 'other'

export function classifyHeldItem(itemId: number): HeldItemKind {
  if (!isFinalEquipmentItem(itemId)) return 'other'
  if (COMPONENTS.has(itemId)) return 'component'
  const name = names[String(itemId)]?.zh ?? ''
  if (name.includes('靴') || name.includes('胫甲')) return 'boot'
  return 'finished'
}
