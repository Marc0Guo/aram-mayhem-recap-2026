import { useState } from 'react'
import type { StoryLate, StorySpotlight } from '@shared/story-late'
import { PLAYSTYLES } from '@shared/playstyles'
import type { StoryPage } from './story-pages'

export interface LateIcon {
  image: string | null
  label: string
  rarity?: string
}

export type LatePage =
  | { kind: 'pool'; kicker: string; title: string; count: string; unit: string; caption: Array<{ text: string; accent?: boolean }>; icons: LateIcon[] }
  | { kind: 'styles'; kicker: string; lead: string; styleName: string; rows: Array<{ name: string; detail: string; rate: string; hot: boolean; width: number; icons: LateIcon[] }> }
  | { kind: 'gear'; kicker: string; lead: string; itemName: string; caption: string; items: Array<{ icon: LateIcon; meta: string }>; bootLabel: string; boots: Array<{ icon: LateIcon; meta: string }> }
  | { kind: 'kills'; kicker: string; when: string; title: string; count: string; unit: string; caption: string; augmentsLabel: string; augments: LateIcon[]; itemsLabel: string; items: LateIcon[] }
  | { kind: 'multikill'; kicker: string; title: string; penta: string; pentaUnit: string; quadra: string; quadraUnit: string; first: string; icons: LateIcon[] }
  | { kind: 'carry'; kicker: string; title: string; count: string; unit: string; caption: Array<{ text: string; accent?: boolean }>; rows: Array<{ label: string; rate: string; width: number }> }
  | { kind: 'longest'; kicker: string; minutes: string; minuteUnit: string; seconds: string; secondUnit: string; when: string; taken: string; augmentsLabel: string; augments: LateIcon[]; itemsLabel: string; items: LateIcon[]; cards: Array<{ label: string; value: string }>; patches: Array<{ text: string; accent?: boolean }> }
  | { kind: 'records'; kicker: string; title: string; rows: Array<{ label: string; value: string; detail: string; champion: LateIcon; loadout: LateIcon[] }> }
  | { kind: 'retired'; kicker: string; title: string; count: string; suffix: string; caption: string; cards: Array<{ icon: LateIcon; meta: string }> }

interface LateContext {
  locale: string
  timeZone: string
  zh: boolean
  l: (zh: string, en: string) => string
  n: (value?: number | null) => string
  champion: (id?: number | null) => string
  portrait: (id?: number | null) => string | null
  splash: (id?: number | null) => string | null
  item: (id: number) => { label: string; image: string | null }
  augment: (id: string) => LateIcon
  totalGames: number
  late: StoryLate
  art: (index: number) => string | null
}

export function buildLateStoryPages(ctx: LateContext): StoryPage[] {
  const { late, l, n, zh, locale, timeZone } = ctx
  const pages: StoryPage[] = []
  const face = (id?: number | null): LateIcon => ({ image: ctx.portrait(id), label: ctx.champion(id) })
  const rate = (wins: number, losses: number) => {
    const decided = wins + losses
    if (!decided) return '—'
    return `${(wins / decided * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`
  }
  const dated = (utc: number, withYear: boolean) => {
    const parts = new Intl.DateTimeFormat(zh ? 'zh-CN' : locale, {
      timeZone, year: 'numeric', month: zh ? 'numeric' : 'short', day: 'numeric'
    }).formatToParts(new Date(utc))
    const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
    if (!zh) return withYear
      ? new Intl.DateTimeFormat(locale, { timeZone, year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(utc))
      : new Intl.DateTimeFormat(locale, { timeZone, month: 'short', day: 'numeric' }).format(new Date(utc))
    return withYear ? `${pick('year')} 年 ${pick('month')} 月 ${pick('day')} 日` : `${pick('month')} 月 ${pick('day')} 日`
  }
  const clock = (seconds: number) => {
    const rounded = Math.round(seconds)
    return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`
  }
  const zhDuration = (seconds: number) => {
    const rounded = Math.round(seconds)
    return `${Math.floor(rounded / 60)}分${rounded % 60}秒`
  }
  const enDuration = (seconds: number) => {
    const rounded = Math.round(seconds)
    return `${Math.floor(rounded / 60)}m ${rounded % 60}s`
  }
  const durationText = (seconds: number) => zh ? zhDuration(seconds) : enDuration(seconds)
  const resultText = (state: string) => state === 'win' ? l('赢了', 'won') : state === 'loss' ? l('输了', 'lost') : ''
  const loadout = (row: StorySpotlight) => ({
    augments: row.augments.map(ctx.augment),
    items: row.items.filter((id) => ctx.item(id).label).map((id) => ({ image: ctx.item(id).image, label: ctx.item(id).label }))
  })

  if (late.championCount > 0) {
    const shown = Math.min(10, late.championCount)
    const caption: Array<{ text: string; accent?: boolean }> = [
      { text: l(`最常用的 ${shown} 个只占 `, `Your ${shown} most played account for `) },
      { text: late.topShare == null ? '—' : `${(late.topShare * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`, accent: true }
    ]
    if (late.onceCount > 0) caption.push({ text: l(`；有 ${n(late.onceCount)} 个只用过一次，其中一些：`, `. ${n(late.onceCount)} were played once, including:`) })
    pages.push({
      title: l('你一共用过', 'You played'), tone: 'rose', art: ctx.art(2),
      late: { kind: 'pool', kicker: l('英雄池', 'Champion pool'), title: l('你一共用过', 'You played'), count: n(late.championCount), unit: l('个英雄', 'champions'), caption, icons: late.onceIds.map(face) }
    })
  }

  if (late.styles.length) {
    const maxGames = Math.max(...late.styles.map((row) => row.games))
    const lead = late.styles[0]
    const styleName = (id: string) => PLAYSTYLES.find((style) => style.id === id)
    pages.push({
      title: l('你最常玩的是', 'You play most as'), tone: 'ice', art: ctx.splash(lead.champions[0]) ?? ctx.art(1),
      late: {
        kind: 'styles', kicker: l('玩法', 'Playstyle'), lead: l('你最常玩的是', 'You play most as '),
        styleName: zh ? styleName(lead.id)?.zh ?? lead.id : styleName(lead.id)?.en ?? lead.id,
        rows: late.styles.map((row) => {
          const label = styleName(row.id)
          const decided = row.wins + row.losses
          const ratio = decided ? row.wins / decided : 0
          return {
            name: zh ? label?.zh ?? row.id : label?.en ?? row.id,
            detail: l(`${n(row.games)} 局 · 胜率 `, `${n(row.games)} games · `),
            rate: rate(row.wins, row.losses),
            hot: ratio >= 0.58,
            width: maxGames > 0 ? row.games / maxGames * 100 : 0,
            icons: row.champions.map(face)
          }
        })
      }
    })
  }

  if (late.favoriteItem) {
    const favorite = ctx.item(late.favoriteItem.id)
    const card = (row: StoryLate['finishedItems'][number]) => ({
      icon: { image: ctx.item(row.id).image, label: ctx.item(row.id).label },
      meta: l(`${n(row.games)} 局 · 胜率 ${rate(row.wins, row.losses)}`, `${n(row.games)} games · ${rate(row.wins, row.losses)}`)
    })
    pages.push({
      title: l('你最爱出的是', 'Your favorite item is'), tone: 'jade', art: ctx.art(3),
      late: {
        kind: 'gear', kicker: l('装备', 'Items'), lead: l('你最爱出的是', 'Your favorite item is '), itemName: favorite.label,
        caption: l(`一共出过 ${n(late.finishedKinds)} 种成装，${favorite.label}出现在 ${n(late.favoriteItem.games)} 局里`,
          `${n(late.finishedKinds)} finished items. ${favorite.label} showed up in ${n(late.favoriteItem.games)} games.`),
        items: late.finishedItems.map(card),
        bootLabel: l('鞋子最常穿：', 'Boots you wore most:'),
        boots: late.boots.map(card)
      }
    })
  }

  if (late.mostKills?.kills != null) {
    const row = late.mostKills
    const bits = loadout(row)
    const kda = row.kills != null && row.deaths != null && row.assists != null ? `${n(row.kills)}/${n(row.deaths)}/${n(row.assists)}` : ''
    const outcome = resultText(row.resultState)
    const caption = [
      kda,
      row.damage != null ? l(`打出 ${n(row.damage)} 伤害`, `${n(row.damage)} damage`) : '',
      outcome
    ].filter(Boolean).join(zh ? '，' : ', ')
    pages.push({
      title: l('一局拿下了', 'In one game you took'), tone: 'ember', art: ctx.splash(row.championId) ?? ctx.art(4),
      late: {
        kind: 'kills', kicker: l('个人纪录', 'Personal record'),
        when: l(`${dated(row.startUtc, true)}，你用${ctx.champion(row.championId)}`, `${dated(row.startUtc, true)}, on ${ctx.champion(row.championId)}`),
        title: l('一局拿下了', 'In one game you took'), count: n(row.kills), unit: l('杀', 'kills'), caption,
        augmentsLabel: l('海克斯', 'Augments'), augments: bits.augments, itemsLabel: l('出装', 'Build'), items: bits.items
      }
    })
  }

  if (late.penta > 0 || late.quadra > 0) {
    const first = late.firstPenta
    pages.push({
      title: l('你拿到过', 'You landed'), tone: 'rose', art: ctx.splash(first?.championId) ?? ctx.art(5),
      late: {
        kind: 'multikill', kicker: l('高光', 'Highlights'), title: l('你拿到过', 'You landed'),
        penta: n(late.penta), pentaUnit: l('次五杀', 'pentakills'),
        quadra: n(late.quadra), quadraUnit: l('次四杀', 'quadrakills'),
        first: first ? l(`第一次五杀：${dated(first.startUtc, true)}，${ctx.champion(first.championId)}`,
          `First pentakill: ${dated(first.startUtc, true)}, ${ctx.champion(first.championId)}`) : '',
        icons: late.pentaChampions.map(face)
      }
    })
  }

  if (late.damageLead.eligible > 0 && ctx.totalGames > 0) {
    const leadRate = late.damageLead.wins + late.damageLead.losses > 0 ? late.damageLead.wins / (late.damageLead.wins + late.damageLead.losses) : null
    const usualRate = late.overall.wins + late.overall.losses > 0 ? late.overall.wins / (late.overall.wins + late.overall.losses) : null
    const maxRate = Math.max(leadRate ?? 0, usualRate ?? 0)
    const width = (value: number | null) => maxRate > 0 && value != null ? value / maxRate * 100 : 0
    const leadText = leadRate == null ? '—' : `${(leadRate * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`
    pages.push({
      title: l('伤害全场第一的对局', 'Games you led in damage'), tone: 'rose', art: ctx.art(6),
      late: {
        kind: 'carry', kicker: l('扛起整局', 'Carrying the lobby'), title: l('伤害全场第一的对局', 'Games you led in damage'),
        count: n(late.damageLead.games), unit: l('局', 'games'),
        caption: [
          { text: l(`占你全部对局的 ${(late.damageLead.games / ctx.totalGames * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%，这些局胜率高达 `,
            `${(late.damageLead.games / ctx.totalGames * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}% of your games, and those games were won `) },
          { text: leadText, accent: true }
        ],
        rows: [
          { label: l('伤害第一时', 'When you led'), rate: leadText, width: width(leadRate) },
          { label: l('平时', 'Overall'), rate: usualRate == null ? '—' : `${(usualRate * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`, width: width(usualRate) }
        ]
      }
    })
  }

  if (late.longest) {
    const row = late.longest
    const bits = loadout(row)
    const rounded = Math.round(row.durationSeconds)
    const kda = row.kills != null && row.deaths != null && row.assists != null ? `${n(row.kills)}/${n(row.deaths)}/${n(row.assists)}` : ''
    const outcome = row.resultState === 'loss'
      ? l('，最后还是输了', ', and you lost')
      : row.resultState === 'win' ? l('，赢了', ', and you won') : ''
    const when = l(
      `${dated(row.startUtc, true)}，${ctx.champion(row.championId)}${kda ? ` ${kda}` : ''}${outcome}`,
      `${dated(row.startUtc, true)}, ${ctx.champion(row.championId)}${kda ? ` ${kda}` : ''}${outcome}`
    )
    const patches = late.patches.flatMap((patch, index) => {
      const piece = l(`${patch.patch} 版本 `, `${patch.patch} `)
      const time = clock(patch.averageSeconds)
      const tail = l(`（${n(patch.games)} 局）`, `(${n(patch.games)})`)
      return [
        ...(index ? [{ text: l('，', ', ') }] : []),
        { text: piece },
        { text: time, accent: true },
        { text: tail }
      ]
    })
    pages.push({
      title: l('最长的一局', 'Your longest game'), tone: 'ice', art: ctx.splash(row.championId) ?? ctx.art(7),
      late: {
        kind: 'longest', kicker: l('最长的一局', 'Longest game'),
        minutes: n(Math.floor(rounded / 60)), minuteUnit: l('分', 'm'),
        seconds: String(rounded % 60).padStart(2, '0'), secondUnit: l('秒', 's'),
        when,
        taken: row.damageTaken != null ? l(`这局你承受了 ${n(row.damageTaken)} 伤害`, `You took ${n(row.damageTaken)} damage`) : '',
        augmentsLabel: l('海克斯', 'Augments'), augments: bits.augments, itemsLabel: l('出装', 'Build'), items: bits.items,
        cards: [
          ...(late.shortestSeconds != null ? [{ label: l('最短的一局', 'Shortest game'), value: durationText(late.shortestSeconds) }] : []),
          ...(late.averageSeconds != null ? [{ label: l('平均一局', 'Average game'), value: durationText(late.averageSeconds) }] : [])
        ],
        patches: patches.length ? [{ text: l('最近三个版本平均一局：', 'Average game on the last three patches: ') }, ...patches] : []
      }
    })
  }

  const records = [
    late.mostDamage ? { label: l('最高伤害', 'Most damage'), value: late.mostDamage.damage, row: late.mostDamage } : null,
    late.mostTaken ? { label: l('最多承伤', 'Most damage taken'), value: late.mostTaken.damageTaken, row: late.mostTaken } : null,
    late.mostHeal?.heal != null ? { label: l('最多治疗', 'Most healing'), value: late.mostHeal.heal, row: late.mostHeal } : null,
    late.mostAssists?.assists != null ? { label: l('最多助攻', 'Most assists'), value: late.mostAssists.assists, row: late.mostAssists } : null
  ].flatMap((entry) => entry?.value != null ? [entry] : [])
  if (records.length) {
    pages.push({
      title: l('这些单局数字，你还记得吗', 'Do you remember these games?'), tone: 'violet', art: ctx.splash(records[0]?.row.championId) ?? ctx.art(8),
      late: {
        kind: 'records', kicker: l('更多纪录', 'More records'), title: l('这些单局数字，你还记得吗', 'Do you remember these games?'),
        rows: records.map((entry) => {
          const bits = loadout(entry.row)
          return {
            label: entry.label, value: n(entry.value),
            detail: `${ctx.champion(entry.row.championId)} · ${dated(entry.row.startUtc, false)}`,
            champion: face(entry.row.championId),
            loadout: [...bits.augments, ...bits.items].slice(0, 8)
          }
        })
      }
    })
  }

  if (late.retiredRotation === '26.21' && late.retired.length) {
    pages.push({
      title: l('已经成为历史', 'Already history'), tone: 'rose', art: ctx.art(0),
      late: {
        kind: 'retired', kicker: l('回不去的海克斯', 'Augments you can\'t go back to'),
        title: l('有', ''), count: n(late.retiredKinds), suffix: l('种海克斯，已经成为历史', 'augments are already history'),
        caption: l(`你一共拿过它们 ${n(late.retiredPicks)} 次。最常拿的：`, `You picked them ${n(late.retiredPicks)} times. The ones you took most:`),
        cards: late.retired.map((row) => ({
          icon: ctx.augment(row.id),
          meta: l(`${n(row.count)} 次 · 最后一次 ${dated(row.lastUtc, false)}`, `${n(row.count)} picks · last ${dated(row.lastUtc, false)}`)
        }))
      }
    })
  }

  return pages
}

export function StoryLatePage({ page }: { page: LatePage }) {
  switch (page.kind) {
    case 'pool':
      return <div className="late-page late-pool">
        <p className="late-kicker">{page.kicker}</p>
        <h2>{page.title}</h2>
        <p className="late-hero"><strong>{page.count}</strong><span>{page.unit}</span></p>
        <p className="late-caption">{page.caption.map((part, index) => part.accent ? <em key={index}>{part.text}</em> : <span key={index}>{part.text}</span>)}</p>
        {page.icons.length ? <ul className="late-faces">{page.icons.map((icon, index) => <li key={index}><Face icon={icon} /></li>)}</ul> : null}
      </div>
    case 'styles':
      return <div className="late-page late-styles">
        <p className="late-kicker">{page.kicker}</p>
        <h2>{page.lead}<em>{page.styleName}</em></h2>
        <div className="late-style-list">
          {page.rows.map((row) => <section key={row.name}>
            <header><strong>{row.name}</strong><span>{row.detail}<b data-hot={row.hot}>{row.rate}</b></span></header>
            <i><s style={{ width: `${row.width}%` }} /></i>
            <div>{row.icons.map((icon, index) => <Face key={index} icon={icon} />)}</div>
          </section>)}
        </div>
      </div>
    case 'gear':
      return <div className="late-page late-gear">
        <p className="late-kicker">{page.kicker}</p>
        <h2>{page.lead}<em>{page.itemName}</em></h2>
        <p className="late-caption">{page.caption}</p>
        <ul className="late-cards">{page.items.map((card, index) => <Card key={index} card={card} />)}</ul>
        {page.boots.length ? <>
          <p className="late-subhead">{page.bootLabel}</p>
          <ul className="late-cards late-boots">{page.boots.map((card, index) => <Card key={index} card={card} />)}</ul>
        </> : null}
      </div>
    case 'kills':
      return <div className="late-page late-kills">
        <p className="late-kicker">{page.kicker}</p>
        <p className="late-when">{page.when}</p>
        <h2>{page.title}</h2>
        <p className="late-hero"><strong>{page.count}</strong><span>{page.unit}</span></p>
        <p className="late-caption">{page.caption}</p>
        <Loadout label={page.augmentsLabel} icons={page.augments} named />
        <Loadout label={page.itemsLabel} icons={page.items} />
      </div>
    case 'multikill':
      return <div className="late-page late-multi">
        <p className="late-kicker">{page.kicker}</p>
        <h2>{page.title}</h2>
        <div className="late-multi-cards">
          <article><strong>{page.penta}</strong><span>{page.pentaUnit}</span></article>
          <article><strong>{page.quadra}</strong><span>{page.quadraUnit}</span></article>
        </div>
        {page.first ? <p className="late-caption">{page.first}</p> : null}
        {page.icons.length ? <ul className="late-faces late-faces-row">{page.icons.map((icon, index) => <li key={index}><Face icon={icon} /></li>)}</ul> : null}
      </div>
    case 'carry':
      return <div className="late-page late-carry">
        <p className="late-kicker">{page.kicker}</p>
        <h2>{page.title}</h2>
        <p className="late-hero"><strong>{page.count}</strong><span>{page.unit}</span></p>
        <p className="late-caption">{page.caption.map((part, index) => part.accent ? <em key={index}>{part.text}</em> : <span key={index}>{part.text}</span>)}</p>
        <div className="late-compare">
          {page.rows.map((row) => <div key={row.label}>
            <span>{row.label}</span>
            <i><s style={{ width: `${row.width}%` }} /></i>
            <b>{row.rate}</b>
          </div>)}
        </div>
      </div>
    case 'longest':
      return <div className="late-page late-long">
        <p className="late-kicker">{page.kicker}</p>
        <p className="late-clock"><strong>{page.minutes}</strong><span>{page.minuteUnit}</span><strong>{page.seconds}</strong><span>{page.secondUnit}</span></p>
        <p className="late-caption">{page.when}</p>
        {page.taken ? <p className="late-caption">{page.taken}</p> : null}
        <Loadout label={page.augmentsLabel} icons={page.augments} named />
        <Loadout label={page.itemsLabel} icons={page.items} />
        {page.cards.length ? <div className="late-mini-cards">{page.cards.map((card) => <article key={card.label}><span>{card.label}</span><strong>{card.value}</strong></article>)}</div> : null}
        {page.patches.length ? <p className="late-patches">{page.patches.map((part, index) => part.accent ? <em key={index}>{part.text}</em> : <span key={index}>{part.text}</span>)}</p> : null}
      </div>
    case 'records':
      return <div className="late-page late-records">
        <p className="late-kicker">{page.kicker}</p>
        <h2>{page.title}</h2>
        <div className="late-record-list">
          {page.rows.map((row) => <article key={row.label}>
            <Face icon={row.champion} />
            <div>
              <span>{row.label}</span>
              <strong>{row.value}</strong>
              <small>{row.detail}</small>
              <div className="late-mini-loadout">{row.loadout.map((icon, index) => <Face key={index} icon={icon} />)}</div>
            </div>
          </article>)}
        </div>
      </div>
    case 'retired':
      return <div className="late-page late-retired">
        <p className="late-kicker">{page.kicker}</p>
        <h2>{page.title ? `${page.title} ` : ''}<em>{page.count}</em> {page.suffix}</h2>
        <p className="late-caption">{page.caption}</p>
        <ul className="late-cards">{page.cards.map((card, index) => <Card key={index} card={card} />)}</ul>
      </div>
    default: {
      const exhaustive: never = page
      return exhaustive
    }
  }
}

function Card({ card }: { card: { icon: LateIcon; meta: string } }) {
  return <li><Face icon={card.icon} /><strong>{card.icon.label}</strong><small>{card.meta}</small></li>
}

function Face({ icon }: { icon: LateIcon }) {
  const [failed, setFailed] = useState(false)
  if (!icon.image || failed) return <span className="late-fallback" aria-hidden="true">{icon.label.slice(0, 1)}</span>
  return <img src={icon.image} alt={icon.label} data-augment-rarity={icon.rarity} onError={() => setFailed(true)} />
}

function Loadout({ label, icons, named = false }: { label: string; icons: LateIcon[]; named?: boolean }) {
  if (!icons.length) return null
  return <div className={`late-loadout${named ? ' late-loadout-named' : ''}`}>
    <span>{label}</span>
    <ul>{icons.map((icon, index) => <li key={index}><Face icon={icon} />{named ? <small>{icon.label}</small> : null}</li>)}</ul>
  </div>
}
