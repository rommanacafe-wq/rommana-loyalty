import { CHOICE_RULES, PICKUP_SECTIONS, VERSION_NAMES } from '@/lib/pickup/menu-config'
import { SQUARE_LOCATION, square, type Money } from '@/lib/pickup/square'

export type MenuOption = { id: string; name: string; price: number; soldOut: boolean }

export type MenuChoice = {
  id: string
  label: string
  many: boolean
  none?: string
  startWithFirst: boolean
  options: MenuOption[]
}

export type MenuItem = {
  id: string
  name: string
  about?: string
  versionLabel: string
  versions: MenuOption[]
  choices: MenuChoice[]
}

export type MenuSection = { name: string; items: MenuItem[] }

export type CartLine = {
  itemId: string
  versionId: string
  optionIds: string[]
  quantity: number
}

type LocationOverride = { location_id: string; price_money?: Money; sold_out?: boolean }

type CatalogObject = {
  type: string
  id: string
  is_deleted?: boolean
  present_at_all_locations?: boolean
  present_at_location_ids?: string[]
  absent_at_location_ids?: string[]
  item_data?: {
    is_archived?: boolean
    variations?: CatalogObject[]
    modifier_list_info?: { modifier_list_id: string; enabled?: boolean }[]
  }
  item_variation_data?: {
    name?: string
    price_money?: Money
    location_overrides?: LocationOverride[]
  }
  modifier_list_data?: { modifiers?: CatalogObject[] }
  modifier_data?: { name: string; price_money?: Money; location_overrides?: LocationOverride[] }
}

function soldHere(object: CatalogObject) {
  if (object.is_deleted) return false
  return object.present_at_all_locations
    ? !object.absent_at_location_ids?.includes(SQUARE_LOCATION)
    : !!object.present_at_location_ids?.includes(SQUARE_LOCATION)
}

const hereOverride = (overrides?: LocationOverride[]) =>
  overrides?.find((override) => override.location_id === SQUARE_LOCATION)

export async function loadMenu(): Promise<MenuSection[]> {
  const { objects = [], related_objects = [] } = await square<{
    objects?: CatalogObject[]
    related_objects?: CatalogObject[]
  }>(
    'POST',
    '/catalog/batch-retrieve',
    {
      object_ids: PICKUP_SECTIONS.flatMap((section) => section.items.map((item) => item.id)),
      include_related_objects: true,
    },
    60
  )

  const items = new Map(objects.map((object) => [object.id, object]))
  const lists = new Map(
    related_objects.filter((o) => o.type === 'MODIFIER_LIST').map((object) => [object.id, object])
  )

  function choicesFor(item: CatalogObject): MenuChoice[] {
    const listIds = (item.item_data?.modifier_list_info ?? [])
      .filter((info) => info.enabled !== false)
      .map((info) => info.modifier_list_id)

    // Asked in the order they are written in CHOICE_RULES.
    return Object.entries(CHOICE_RULES)
      .filter(([id]) => listIds.includes(id) && lists.has(id))
      .map(([id, rule]) => ({
        id,
        label: rule.label,
        many: !!rule.many,
        none: rule.none,
        startWithFirst: !!rule.startWithFirst,
        options: (lists.get(id)!.modifier_list_data?.modifiers ?? [])
          .filter((option) => soldHere(option) && (!rule.only || rule.only.includes(option.id)))
          .map((option) => {
            const data = option.modifier_data!
            const here = hereOverride(data.location_overrides)
            return {
              id: option.id,
              name: rule.names?.[data.name] ?? data.name,
              price: (here?.price_money ?? data.price_money)?.amount ?? 0,
              soldOut: !!here?.sold_out,
            }
          }),
      }))
      .filter((choice) => choice.options.length > 0)
  }

  return PICKUP_SECTIONS.map((section) => ({
    name: section.name,
    items: section.items.flatMap((rule): MenuItem[] => {
      const item = items.get(rule.id)
      if (!item || !soldHere(item) || item.item_data?.is_archived) return []

      const versions = (item.item_data?.variations ?? []).flatMap((version): MenuOption[] => {
        if (!soldHere(version) || rule.skip?.includes(version.id)) return []
        if (rule.only && !(version.id in rule.only)) return []

        const data = version.item_variation_data!
        const here = hereOverride(data.location_overrides)
        const price = (here?.price_money ?? data.price_money)?.amount
        // No price means staff type one in at the register.
        if (!price) return []

        const name = rule.only?.[version.id] ?? data.name ?? ''
        return [{ id: version.id, name: VERSION_NAMES[name] ?? name, price, soldOut: !!here?.sold_out }]
      })
      if (!versions.length) return []

      return [
        {
          id: rule.id,
          name: rule.name,
          about: rule.about,
          versionLabel: rule.versionLabel ?? 'Kind',
          versions,
          choices: choicesFor(item),
        },
      ]
    }),
  })).filter((section) => section.items.length > 0)
}

// The options a customer picked, in menu order. Returns a message if something is wrong.
export function describeLine(menu: MenuSection[], line: CartLine) {
  const item = menu.flatMap((section) => section.items).find((entry) => entry.id === line.itemId)
  const version = item?.versions.find((entry) => entry.id === line.versionId)
  if (!item || !version) return { error: 'Something in your order is no longer on the menu.' }
  if (version.soldOut) return { error: `${item.name} is sold out.` }

  const picked: MenuOption[] = []
  for (const choice of item.choices) {
    const options = choice.options.filter((option) => line.optionIds.includes(option.id))
    if (!choice.many && options.length > 1) {
      return { error: `Pick one ${choice.label.toLowerCase()} for ${item.name}.` }
    }
    if (!choice.many && !choice.none && options.length === 0) {
      return { error: `Pick a ${choice.label.toLowerCase()} for ${item.name}.` }
    }
    const gone = options.find((option) => option.soldOut)
    if (gone) return { error: `${gone.name} is sold out.` }
    picked.push(...options)
  }
  if (picked.length !== line.optionIds.length) {
    return { error: `An option for ${item.name} is no longer available.` }
  }

  const versionName = item.versions.length > 1 ? version.name : ''
  return {
    name: item.name,
    details: [versionName, ...picked.map((option) => option.name)].filter(Boolean).join(', '),
    unitPrice: version.price + picked.reduce((sum, option) => sum + option.price, 0),
  }
}
