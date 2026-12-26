import { asyncAction } from './asyncAction'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Signer } from '../../../packages/game-domain/operations'
import {
  checkOrganizer,
  organizerSlot,
  protectOrganizer,
  unlockOrganizer
} from '../infrastructure/organizerKey'

type Props = {
  event: string
  authority: string
  signer?: Signer | undefined
  change: (pair?: Signer) => void
}

export function OrganizerAccess({ event, authority, signer, change }: Props) {
  const slot = organizerSlot(event, authority)
  const [saved, remember] = useState(() => {
    try {
      return !!localStorage.getItem(slot)
    } catch {
      return false
    }
  })
  const [busy, wait] = useState(false)
  const [message, tell] = useState('')
  const [visible, show] = useState(false)
  const [password, set] = useState('')
  const [repeat, confirm] = useState('')
  const generation = useRef(0)
  useLayoutEffect(
    () => () => {
      generation.current++
    },
    [slot, signer]
  )

  function reset() {
    set('')
    confirm('')
    show(false)
  }
  async function access(file?: File) {
    const id = ++generation.current
    tell('')
    wait(true)
    try {
      if (signer) {
        if (password !== repeat) return tell('Паролі не збігаються')
        const record = await protectOrganizer(event, signer, password)
        if (generation.current !== id) return
        localStorage.setItem(slot, record)
        remember(true)
        tell('Вхід за паролем налаштовано на цьому КПК')
      } else {
        const pair = file
          ? await checkOrganizer(event, authority, JSON.parse(await file.text()))
          : await unlockOrganizer(event, authority, localStorage.getItem(slot) ?? '', password)
        if (generation.current !== id) return
        change(pair)
      }
      reset()
    } catch {
      if (generation.current === id)
        tell(
          file
            ? 'Неправильний ключ'
            : signer
              ? 'Не вдалося зберегти ключ'
              : 'Перевірте пароль або відкрийте файл ключа'
        )
    } finally {
      if (generation.current === id) wait(false)
    }
  }

  if (!authority) return <p>Для цієї гри не налаштовано ключ майстра.</p>
  const entry = accessFields({ signer, visible, password, busy, set, repeat, confirm, show, access })
  return (
    <>
      {!signer ? (
        <>
          {saved && entry}
          <label>
            Особистий ключ організатора
            <input
              type="file"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void access(file)
              }}
            />
          </label>
          {!saved && <small>Відкрийте ключ гри, щоб налаштувати вхід за паролем.</small>}
        </>
      ) : (
        <>
          <details
            onToggle={(e) => {
              if (!e.currentTarget.open) reset()
            }}
          >
            <summary>{saved ? 'Змінити пароль майстра' : 'Налаштувати вхід за паролем'}</summary>
            <small>
              Лише для особистого КПК. Зашифрований ключ залишиться на пристрої після виходу. Оберіть довгий
              унікальний пароль та збережіть оригінал файла.
            </small>
            {entry}
          </details>
          {saved && (
            <button
              disabled={busy}
              onClick={() => {
                reset()
                tell('')
                change()
              }}
            >
              Вийти з режиму майстра
            </button>
          )}
          <button
            disabled={busy}
            onClick={() => {
              try {
                if (saved) localStorage.removeItem(slot)
                remember(false)
                reset()
                tell('')
                change()
              } catch {
                tell('Не вдалося видалити збережений ключ')
              }
            }}
          >
            Вийти й видалити ключ
          </button>
        </>
      )}
      {busy && <p role="status">Перевіряємо ключ…</p>}
      {message && <p role="alert">{message}</p>}
    </>
  )
}

function accessFields({
  signer,
  visible,
  password,
  busy,
  set,
  repeat,
  confirm,
  show,
  access
}: {
  signer: Signer | undefined
  visible: boolean
  password: string
  busy: boolean
  set: React.Dispatch<React.SetStateAction<string>>
  repeat: string
  confirm: React.Dispatch<React.SetStateAction<string>>
  show: React.Dispatch<React.SetStateAction<boolean>>
  access: (file?: File) => Promise<void>
}) {
  return (
    <>
      <label>
        {signer ? 'Новий пароль майстра' : 'Пароль майстра'}
        <input
          type={visible ? 'text' : 'password'}
          autoComplete="off"
          value={password}
          disabled={busy}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {signer && (
        <label>
          Повторіть пароль
          <input
            type={visible ? 'text' : 'password'}
            autoComplete="off"
            value={repeat}
            disabled={busy}
            onChange={(e) => confirm(e.target.value)}
          />
        </label>
      )}
      <button aria-pressed={visible} onClick={() => show(!visible)}>
        {visible ? 'Приховати пароль' : 'Показати пароль'}
      </button>
      <button disabled={busy || !password || (!!signer && !repeat)} onClick={asyncAction(() => access())}>
        {signer ? 'Зберегти зашифрований ключ' : 'Увійти за паролем'}
      </button>
    </>
  )
}
