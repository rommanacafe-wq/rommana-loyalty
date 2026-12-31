'use client'

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { CartLine, MenuItem, MenuOption } from '@/lib/pickup/menu'
import { dollars } from '@/lib/pickup/rules'

function Option({
  option,
  price,
  type,
  group,
  checked,
  onChange,
}: {
  option: Pick<MenuOption, 'name' | 'soldOut'>
  price?: string
  type: 'radio' | 'checkbox'
  group: string
  checked: boolean
  onChange: () => void
}) {
  return (
    <label
      className={`flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 ${
        checked ? 'border-[#620b0b] bg-[#620b0b]/5' : 'border-[#620b0b]/15'
      } ${option.soldOut ? 'opacity-50' : 'cursor-pointer'}`}
    >
      <input
        type={type}
        name={group}
        checked={checked}
        disabled={option.soldOut}
        onChange={onChange}
        className="h-4 w-4 accent-[#620b0b]"
      />
      <span className="flex-1">{option.name}</span>
      <span className="text-sm text-[#4d3f38]">{option.soldOut ? 'Sold out' : price}</span>
    </label>
  )
}

export function ItemPicker({
  item,
  onAdd,
  onClose,
}: {
  item: MenuItem
  onAdd: (line: CartLine) => void
  onClose: () => void
}) {
  const available = item.versions.filter((version) => !version.soldOut)
  const [versionId, setVersionId] = useState(available.length === 1 ? available[0].id : '')
  const [optionIds, setOptionIds] = useState(() =>
    item.choices.flatMap((choice) => {
      const first = choice.options.find((option) => !option.soldOut)
      return choice.startWithFirst && first ? [first.id] : []
    })
  )
  const [quantity, setQuantity] = useState(1)

  const version = item.versions.find((entry) => entry.id === versionId)
  const missing = !version
    ? item.versionLabel
    : item.choices.find(
        (choice) =>
          !choice.many &&
          !choice.none &&
          !choice.options.some((option) => optionIds.includes(option.id))
      )?.label

  const unitPrice =
    (version ?? available[0]).price +
    item.choices
      .flatMap((choice) => choice.options)
      .filter((option) => optionIds.includes(option.id))
      .reduce((sum, option) => sum + option.price, 0)

  const samePrice = new Set(item.versions.map((entry) => entry.price)).size === 1

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[88dvh] flex-col gap-0 p-0 text-[#2f241f] sm:max-w-md">
        <DialogHeader className="border-b border-[#620b0b]/10 px-5 py-4 text-left">
          <DialogTitle className="font-serif text-2xl">{item.name}</DialogTitle>
          <DialogDescription className={item.about ? 'text-[#4d3f38]' : 'sr-only'}>
            {item.about ?? 'Choose your options'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {item.versions.length > 1 && (
            <fieldset>
              <legend className="mb-2 font-medium">{item.versionLabel}</legend>
              <div className="space-y-2">
                {item.versions.map((entry) => (
                  <Option
                    key={entry.id}
                    option={entry}
                    price={samePrice ? undefined : dollars(entry.price)}
                    type="radio"
                    group="version"
                    checked={entry.id === versionId}
                    onChange={() => setVersionId(entry.id)}
                  />
                ))}
              </div>
            </fieldset>
          )}

          {item.choices.map((choice) => {
            const ids = choice.options.map((option) => option.id)
            const nonePicked = !ids.some((id) => optionIds.includes(id))
            const pickOne = (id?: string) =>
              setOptionIds((all) => [...all.filter((entry) => !ids.includes(entry)), ...(id ? [id] : [])])

            return (
              <fieldset key={choice.id}>
                <legend className="mb-2 font-medium">
                  {choice.label}
                  {choice.many && <span className="font-normal text-[#4d3f38]"> (optional)</span>}
                </legend>
                <div className="space-y-2">
                  {choice.none && (
                    <Option
                      option={{ name: choice.none, soldOut: false }}
                      type="radio"
                      group={choice.id}
                      checked={nonePicked}
                      onChange={() => pickOne()}
                    />
                  )}
                  {choice.options.map((option) => (
                    <Option
                      key={option.id}
                      option={option}
                      price={option.price ? `+${dollars(option.price)}` : undefined}
                      type={choice.many ? 'checkbox' : 'radio'}
                      group={choice.id}
                      checked={optionIds.includes(option.id)}
                      onChange={() =>
                        choice.many
                          ? setOptionIds((all) =>
                              all.includes(option.id)
                                ? all.filter((entry) => entry !== option.id)
                                : [...all, option.id]
                            )
                          : pickOne(option.id)
                      }
                    />
                  ))}
                </div>
              </fieldset>
            )
          })}
        </div>

        <div className="flex items-center gap-3 border-t border-[#620b0b]/10 px-5 py-4">
          <div className="flex items-center">
            <button
              type="button"
              aria-label="Fewer"
              disabled={quantity === 1}
              onClick={() => setQuantity(quantity - 1)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#620b0b]/20 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-9 text-center font-medium" aria-live="polite">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="More"
              disabled={quantity === 10}
              onClick={() => setQuantity(quantity + 1)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#620b0b]/20 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={!!missing}
            onClick={() => onAdd({ itemId: item.id, versionId, optionIds, quantity })}
            className="min-h-12 flex-1 rounded-2xl bg-[#620b0b] px-4 font-medium text-white disabled:bg-[#620b0b]/50"
          >
            {missing ? `Choose: ${missing.toLowerCase()}` : `Add, ${dollars(unitPrice * quantity)}`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
