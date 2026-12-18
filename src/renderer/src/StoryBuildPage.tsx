import type { CSSProperties } from 'react'
import type { StoryBuilds } from '@shared/story-builds'
import type { Locale } from '@shared/types'
import type { StoryPage } from './story-pages'
import trundlePillar from './assets/spells/TrundleCircle.png'

type BuildPage = NonNullable<StoryPage['build']>
type Sides = StoryBuilds[keyof StoryBuilds]
type Counts = Sides['ally']

const known = (row: Counts) => row.ap + row.nonAp
const share = (part: number, total: number) => total > 0 ? Math.round(part * 100 / total) : null

function Portrait({ src, name, percent }: { src: string | null; name: string; percent: number | null }) {
  return <span className="story-build-portrait" style={{ '--ap-share': `${percent ?? 0}%` } as CSSProperties} aria-hidden="true">
    {src ? <img src={src} alt="" /> : <span>{name.slice(0, 1)}</span>}
  </span>
}

export function StoryBuildPage({ title, page, data, locale }: {
  title: string
  page: BuildPage
  data?: StoryBuilds
  locale: Locale
}) {
  const zh = locale === 'zh-CN'
  const l = (cn: string, en: string) => zh ? cn : en
  const names = { ashe: l('寒冰', 'Ashe'), shaco: l('小丑', 'Shaco'), trundle: l('巨魔', 'Trundle') }
  const name = names[page.focus]
  const rows = data?.[page.focus]
  const trundle = page.focus === 'trundle'
  const n = (value: number) => value.toLocaleString(locale)
  const split = (sides: Sides, key: keyof Counts) => l(
    `队友 ${n(sides.ally[key])} · 对面 ${n(sides.enemy[key])}`,
    `Allies ${n(sides.ally[key])} · Enemies ${n(sides.enemy[key])}`
  )
  const sum = (sides: Sides, key: keyof Counts) => sides.ally[key] + sides.enemy[key]
  const total = rows ? known(rows.ally) + known(rows.enemy) : 0
  const ap = rows ? sum(rows, 'ap') : 0
  const percent = share(ap, total)
  const lostTerrain = rows ? sum(rows, 'unknownTerrainAp') : 0
  const missingItems = rows && data ? sum(rows, 'unknown') + (trundle ? 0 : sum(data.shaco, 'unknown')) : 0
  const self = rows?.self
  const asheWithArchmage = self?.archmageAp
  const unknownArchmage = self?.unknownArchmageAp ?? 0
  const terrainBreakdown = [
    { key: 'directAp', label: l('硬出 AP', 'AP without Terrain’d') },
    { key: 'terrainAp', label: l('地形专家 AP', 'Terrain’d AP') },
    { key: 'terrainNonAp', label: l('地形专家没出 AP', 'Terrain’d without AP') }
  ] as const

  return <div className="story-build">
    <p className="story-build-kicker">{l('海斗特产', 'MAYHEM SPECIALTIES')}</p>
    <h2>{title}</h2>
    <p className="story-build-hero"><strong>{rows && (total > 0 || missingItems === 0) ? n(ap) : '—'}</strong><span>{l(`个 AP ${name}`, `AP ${name} appearances`)}</span></p>
    {rows && data ? <>
      <div className="story-build-self">
        <div className="story-build-badge"><strong>{n(rows.self.ap)}</strong><span>{l('把', 'games')}</span></div>
        <div>
          <strong>{rows.self.unknown > 0 && rows.self.ap === 0
            ? l(`你的 AP ${name}记录`, `Your AP ${name} record`)
            : rows.self.ap > 0
              ? l(`你玩过 ${n(rows.self.ap)} 把 AP ${name}`, `You played AP ${name} ${n(rows.self.ap)} times`)
              : l(`你没有玩过一次 AP ${name}！`, `You never played AP ${name}!`)}</strong>
          <p>{rows.self.ap > 0
            ? trundle
              ? l(`其中 ${n(rows.self.terrainAp)} 把带了地形专家，赢了 ${n(rows.self.apWins)} 把`,
                `${n(rows.self.terrainAp)} with Terrain’d · ${n(rows.self.apWins)} wins`)
              : asheWithArchmage == null || unknownArchmage === rows.self.ap
                ? l('大法师记录暂不可用', 'Archmage records unavailable')
                : l(`其中 ${n(asheWithArchmage)} 把有大法师${unknownArchmage ? ` · ${n(unknownArchmage)} 把强化缺失` : ''}`,
                  `${n(asheWithArchmage)} with Archmage${unknownArchmage ? ` · ${n(unknownArchmage)} augment records missing` : ''}`)
            : l(`你玩了 ${n(known(rows.self) + rows.self.unknown)} 把${name}${rows.self.nonAp > 0 && rows.self.unknown === 0 ? '，都是 AD' : ''}`,
              `${n(known(rows.self) + rows.self.unknown)} ${name} games played`)
          }{rows.self.unknown ? l(` · ${n(rows.self.unknown)} 把装备缺失`, ` · ${n(rows.self.unknown)} inventories missing`) : null}</p>
        </div>
      </div>
      {trundle ? <>
        <div className="story-build-trundle">
          <Portrait src={page.portraits.trundle} name={name} percent={percent} />
          <span>{zh ? <>见过的 <b>{n(total)}</b> 个巨魔里，AP 占 <b>{percent == null ? '—' : `${percent}%`}</b></>
            : <><b>{n(total)}</b> Trundles seen · <b>{percent == null ? '—' : `${percent}%`}</b> AP</>}</span>
        </div>
        <div className="story-build-bar" aria-hidden="true">
          {terrainBreakdown.map(({ key }) => <span key={key} style={{ width: total ? `${sum(rows, key) * 100 / total}%` : '0%' }} />)}
        </div>
        <div className="story-build-cards story-build-cards-three">
          {terrainBreakdown.map(({ key, label }) => <div key={key}>
            <p className="story-build-variant">{key !== 'directAp' ? <img src={trundlePillar} alt="" /> : null}{label}</p>
            <div className="story-build-card-number"><strong>{n(sum(rows, key))}</strong><span>{l('个', '')}</span></div>
            <p className="story-build-split">{split(rows, key)}</p>
          </div>)}
        </div>
      </> : <div className="story-build-cards">
        {(['ashe', 'shaco'] as const).map((key) => {
          const sides = data[key]
          const percent = share(sum(sides, 'ap'), known(sides.ally) + known(sides.enemy))
          return <div key={key}>
            <div className="story-build-card-heading">
              <Portrait src={page.portraits[key]} name={names[key]} percent={percent} />
              <div><strong>{names[key]}</strong><p>{l('AP 占 ', 'AP ')}<b>{percent == null ? '—' : `${percent}%`}</b></p></div>
            </div>
            <div className="story-build-card-number"><strong>{n(sum(sides, 'ap'))}</strong><span>{l(key === 'ashe' ? '个 AP' : '局 AP', ' AP')}</span></div>
            <p className="story-build-split">{split(sides, 'ap')}</p>
            <div className="story-build-other"><strong>AD {n(sum(sides, 'nonAp'))} {l(key === 'ashe' ? '个' : '局', '')}</strong>
              <p className="story-build-split">{split(sides, 'nonAp')}</p>
            </div>
          </div>
        })}
      </div>}
      {missingItems || lostTerrain ? <p className="story-build-note">{[
        missingItems ? l(`${n(missingItems)} 次相遇缺出装记录`, `${n(missingItems)} appearances missing inventory`) : '',
        lostTerrain ? l(`${n(lostTerrain)} 个 AP 巨魔缺强化记录`, `${n(lostTerrain)} AP Trundles missing augment records`) : ''
      ].filter(Boolean).join(' · ')}</p> : null}
    </> : <p className="story-caption">{l('当前服务尚未提供出装统计，请打开新版服务查看。', 'Open the updated local service to see build history.')}</p>}
  </div>
}
