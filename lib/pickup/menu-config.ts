// Which Square items can be ordered for pickup. Prices, options and "sold out" come from Square,
// so change those in Square. Change this file to add or remove an item.

type ItemRule = {
  id: string
  name: string
  about?: string
  // What the customer is choosing between when there is more than one version.
  versionLabel?: string
  // Offer only these versions, with the name to show.
  only?: Record<string, string>
  // Offer every version except these.
  skip?: string[]
}

export const PICKUP_SECTIONS: { name: string; items: ItemRule[] }[] = [
  {
    name: 'Coffee',
    items: [
      { id: '2GL4ZBRTFXJSUYE6EKDDXENW', name: 'Spanish latte' },
      {
        id: 'W3RRDWSXW6MS4EZS6ZLZX5MK',
        name: 'Latte',
        versionLabel: 'Flavour',
        // Autumn drinks: pumpkin spice, caramel apple.
        skip: ['43OIHSME6J5D7MN45XM2YD3G', 'AO7W7YSLNKNQE2VLVOPKLY5P'],
      },
      { id: '4W23Q2MJTDXGDRBTI4A545EY', name: 'Cappuccino' },
      { id: 'E3XTQ4DTKUQKHWUBNO5HZXQ5', name: 'Flat white' },
      { id: 'IRT7YOJDOLCGR7O72ZD43H6T', name: 'Cortado' },
      { id: 'WWEVWM6PDN6UXGZ7MRQEWUL2', name: 'Canadiano' },
      { id: '2RN5T6QAQMZ42I2KWPQPWVFJ', name: 'Espresso' },
      { id: '65V7QXNO5EDKWUETH7IHV5QA', name: 'Mocha', versionLabel: 'Chocolate' },
      {
        id: 'AI2MSWTNQLYIDJ3CR7OKPCDF',
        name: 'Turkish coffee',
        about: 'To-go cup',
        only: { CROHJX32QBPUZZHVBZPAG4UW: '' },
      },
      {
        id: 'NYS62STHQKXYW3N42MR2H4GK',
        name: 'Arabic coffee',
        about: 'To-go cup',
        only: { OSMH75QPU77TKYSNNG3KQT4H: '' },
      },
    ],
  },
  {
    name: 'Matcha and refreshers',
    items: [
      {
        id: 'W2ITWCEONECAHUSXZZ62VVFV',
        name: 'Matcha',
        versionLabel: 'Flavour',
        skip: ['COL6P7BCPOINGOWI47R6NY7W'],
      },
      { id: 'FHBB2WETAXREM5GZMQ4HCEF7', name: 'Refresher' },
    ],
  },
  {
    name: 'Tea and warm drinks',
    items: [
      { id: 'DRJZUJLTIJHZ24VLQEJR65DR', name: 'Tea' },
      { id: 'NWUA7S65CCME532SZYWA5CTN', name: 'Hot chocolate', versionLabel: 'Flavour' },
      { id: 'XLXJNFBBHB3TISBSC4OFTL6S', name: 'Sahlab', versionLabel: 'Flavour' },
    ],
  },
  {
    name: 'Manakeesh, sandwiches and salads',
    items: [
      { id: '24AXOWPPYUGG7A5W5SEXTJLZ', name: 'Manakeesh' },
      {
        id: 'IGVKX4ZZPEWEMQOPI7DXC52V',
        name: 'Gaza sandwich',
        about: 'Spicy olive labneh, halal chicken deli, lettuce and tomato on zaatar focaccia',
      },
      {
        id: 'FEQDTQ6UOAULBM2SOH2C7FJH',
        name: 'Yaffa sandwich',
        about: 'Pickled lemon mint labneh, halal turkey deli, lettuce and tomato on zaatar focaccia',
      },
      { id: 'RNCE3JX5WPUZSVA7ZGBUT463', name: 'Halloumi zaatar sandwich' },
      { id: 'KBE6QD7UVSHZ6YB474SYL4SE', name: 'Egg croissant' },
      { id: 'Y2AXOCFKCJ2IQB4M6X6PR7YF', name: 'Salad', versionLabel: 'Kind' },
    ],
  },
  {
    // Only what the café always has. Other pastries and cake flavours rotate.
    name: 'Pastries and cakes',
    items: [
      { id: '7GZOSETSUOTIEHRKAXL5C4HC', name: 'Croissant', versionLabel: 'Kind' },
      { id: 'RU2KTCAIJ4TNECF22FTNP7Y5', name: 'Cookie', versionLabel: 'Kind' },
      {
        id: 'KSPZPZL7CZA5SMRO472JZ6BB',
        name: 'Pomegranate milk cake',
        only: { '4EIBUTYRYEPTANKF4DJ3VV2Q': '' },
      },
      {
        id: 'DVMBXCPK74HVPDYHLTJE5JFW',
        name: 'Biscoff cheesecake',
        about: 'One slice',
        only: { AZ6B5SA7WSB6DKFWVI4ODQRS: '' },
      },
    ],
  },
]

export const VERSION_NAMES: Record<string, string> = {
  'No Flavor': 'Plain',
  arabi: 'Arabi',
  sage: 'Sage',
  'Dubai Choc': 'Dubai chocolate',
  'Sugar Free': 'Sugar-free',
}

// How to ask about each Square option list. Lists that aren't here are not offered.
type ChoiceRule = {
  label: string
  // Pick as many as you like. Otherwise pick one.
  many?: boolean
  // Shown for "none of these". Without it, the customer must pick.
  none?: string
  // Start with the first option chosen.
  startWithFirst?: boolean
  only?: string[]
  names?: Record<string, string>
}

export const CHOICE_RULES: Record<string, ChoiceRule> = {
  RXNHYH3BG3FAQQMEKZZBS7NE: { label: 'Kind of tea', names: { Beduin: 'Bedouin' } },
  KVYM3HYDB6ZSMDI3JVL2V4EM: { label: 'Flavour' },
  '4OVXKOEPSMRAEN2GE7BYRDOB': {
    label: 'Made with',
    names: { Redbull: 'Red Bull', 'Espresso/Tonic Water': 'Espresso and tonic water' },
  },
  EWFWY74YXLKNWXPBKUDPRDVK: { label: 'Kind' },
  '2S4253RQPJB5HYTF4RBIQZSA': { label: 'Add', many: true },
  TYBD66XDZJBDXSIEQCYTNK3J: { label: 'Size', startWithFirst: true },
  BO4INDTS44SB6V5NCDDYSKEU: {
    label: 'Size',
    startWithFirst: true,
    // Pots stay at the café.
    only: ['MXXXW3S4EH6HLJXFGBOD3REH', '4QPXEHDBQIRCIE37G73VPA2I'],
  },
  UZ556XDJSBIDUMIMFKCD3NZP: { label: 'Sweetness', names: { 'Non Sweet': 'Not sweet' } },
  '5WINDEDU6CAWBOHNYBAOB22D': { label: 'Flavour', none: 'No flavour' },
  VKVQRCXXRA2UXARNFMOBOACV: { label: 'Cream or milk', none: 'Black' },
  '5QKFYPPP324YIHPC5GM5VE6P': { label: 'Different milk', none: 'No change' },
  B3F6LA5KRHP4UJZM6ILUFLNP: { label: 'Topping', many: true },
}
