import { useState } from 'react'
import { catalog } from '../domain/trade'
import type { FieldState, Update } from '../domain/field'
import type { Operation } from '../domain/operations'

export type Product = { name: string; amount: number }
export type Cart = (Product & { count: number })[]
export function Shop({
  shop,
  state,
  update,
  send,
  cart,
  setCart
}: {
  cart: Cart
  setCart: React.Dispatch<React.SetStateAction<Cart>>
  shop: string
  state: FieldState
  update: Update
  send: (op: Operation) => void
}) {
  const [name, rename] = useState('')
  const [price, setPrice] = useState('')
  const [editing, edit] = useState<number>()
  const goods = state.priceLists[shop] ?? catalog(shop)
  const amount = Number(price)
  const valid = /^\d+$/.test(price) && amount > 0 && Number.isSafeInteger(amount)
  const total = cart.reduce((sum, p) => sum + p.amount * p.count, 0)
  function add(product: Product) {
    setCart((rows) => {
      const same = rows.find((p) => p.name === product.name && p.amount === product.amount)
      return same
        ? rows.map((p) => (p === same ? { ...p, count: p.count + 1 } : p))
        : [...rows, { ...product, count: 1 }]
    })
  }
  function save(rows: Product[]) {
    update(
      (d) => {
        if (d.trader && !d.dead) d.priceLists = { ...d.priceLists, [shop]: rows }
      },
      () => {
        setCart([])
        edit(undefined)
        rename('')
        setPrice('')
      }
    )
  }
  const till = state.till.day === new Date().toDateString() ? state.till : { count: 0, total: 0 }
  return (
    <>
      <p>
        За сьогодні · {till.count} оплат · {till.total} ₴
      </p>
      <h2>Товари · {shop}</h2>
      {cart.length > 0 && (
        <>
          <h2>Чек · {total} ₴</h2>
          {cart.map((g, i) => (
            <p key={i}>
              {g.name} × {g.count} · {g.amount * g.count} ₴
            </p>
          ))}
          <button
            disabled={!Number.isSafeInteger(total)}
            onClick={() =>
              send({
                kind: 'BILL',
                shop,
                amount: total,
                item: cart
                  .map((g) => g.name + ' × ' + g.count)
                  .join(', ')
                  .slice(0, 80)
              })
            }
          >
            Виставити рахунок · {total} ₴
          </button>
          <button onClick={() => setCart([])}>Очистити чек</button>
        </>
      )}
      {goods.map((g, i) => (
        <button key={i} onClick={() => add(g)}>
          {g.name} · {g.amount} ₴
        </button>
      ))}
      <details>
        <summary>Послуга й ціни</summary>
        <label>
          Назва
          <input maxLength={40} value={name} onChange={(e) => rename(e.target.value)} />
        </label>
        <label>
          Ціна, ₴<input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <button disabled={!valid} onClick={() => add({ name: name.trim() || 'Послуга', amount })}>
          Додати до чека
        </button>
        <button
          disabled={!name.trim() || !valid}
          onClick={() => {
            const next = [...goods]
            next[editing ?? next.length] = { name: name.trim(), amount }
            save(next)
          }}
        >
          {editing === undefined ? 'Додати до прайсу' : 'Зберегти ціну'}
        </button>
        {goods.map((g, i) => (
          <div key={i}>
            <button
              onClick={() => {
                edit(i)
                rename(g.name)
                setPrice(String(g.amount))
              }}
            >
              Змінити · {g.name}
            </button>
            <button onClick={() => save(goods.filter((_, j) => i !== j))}>Видалити · {g.name}</button>
          </div>
        ))}
        <button onClick={() => save(catalog(shop))}>Відновити ціни · {shop}</button>
      </details>
    </>
  )
}
