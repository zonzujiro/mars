import { useEffectEvent, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { connectTransfer } from './infrastructure/peer'
import { Scanner } from './scanner'

export function Code({ value }: { value: string }) {
  const [image, set] = useState('')
  useEffect(() => {
    let active = true
    set('')
    QRCode.toDataURL(value, { width: 960, margin: 4, errorCorrectionLevel: value.length > 2200 ? 'L' : 'M' })
      .then((x) => {
        if (active) set(x)
      })
      .catch(() => {
        if (active) set('error')
      })
    return () => {
      active = false
    }
  }, [value])
  if (image === 'error') return <p>Не вдалося сформувати QR.</p>
  return image ? <img className="transferCode" alt="QR для передачі" src={image} /> : <p>Підготовка QR…</p>
}

type Props = {
  send?: ArrayBuffer | undefined
  offer?: string
  receive: (file: File) => void
  close: () => void
}
export function Transfer({ send, offer, receive, close }: Props) {
  const [qr, display] = useState('')
  const [scan, camera] = useState(!send && !offer)
  const [error, fail] = useState('')
  const [progress, set] = useState('')
  const deliver = useEffectEvent(receive)
  const peer = useRef<ReturnType<typeof connectTransfer>>(undefined)
  const [fatal, setFatal] = useState(false)
  useEffect(() => {
    const connection = connectTransfer({
      ...(send ? { send } : {}),
      ...(offer !== undefined ? { offer } : {}),
      receive: deliver,
      code(value) {
        display(value)
        set('')
      },
      status(state, percent) {
        switch (state) {
          case 'unsupported':
            setFatal(true)
            return fail('Цей браузер не підтримує локальну передачу.')
          case 'failed':
            setFatal(true)
            return fail(
              'Немає з’єднання. Перевірте спільну Wi-Fi мережу або точку доступу. Спробуйте ще раз.'
            )
          case 'wrongCode':
            camera(true)
            return fail('Потрібен QR з іншого телефона для цієї передачі.')
          case 'connecting':
            fail('')
            camera(false)
            display('')
            return set('З’єднання…')
          case 'sending':
            return set('Передача · ' + percent + '%')
          case 'receiving':
            return set('Отримання · ' + percent + '%')
          case 'sent':
            return set('Файл передано. Перевірте встановлення на другому телефоні.')
          case 'verifying':
            return set('Перевірка підпису…')
        }
      }
    })
    peer.current = connection
    return () => {
      connection?.stop()
      peer.current = undefined
    }
  }, [send, offer])
  function read(value: string) {
    void peer.current?.read(value)
  }
  return (
    <section className="transfer">
      <h2>{send ? 'Передати гру' : 'Отримати гру'}</h2>
      {error && <p role="alert">{error}</p>}
      {!fatal ? (
        <>
          {scan ? (
            <>
              <p>
                {send
                  ? 'Зчитайте QR-відповідь одержувача.'
                  : 'Зчитайте QR відправника. Обидва пристрої мають бути в одній мережі Wi-Fi.'}
              </p>
              <Scanner read={read} manual={false} />
            </>
          ) : progress ? (
            <p role="status">{progress}</p>
          ) : qr ? (
            <>
              <p>
                {send
                  ? 'Покажіть код одержувачу в спільній мережі Wi-Fi.'
                  : 'Покажіть цей QR відправнику. Не закривайте екран.'}
              </p>
              <Code value={qr} />
              {send && (
                <button className="import" onClick={() => camera(true)}>
                  Зчитати QR-відповідь
                </button>
              )}
            </>
          ) : (
            <p>Підготовка…</p>
          )}
        </>
      ) : null}
      <button onClick={close}>{location.protocol === 'file:' ? 'Новий сеанс' : 'До пакетів'}</button>
    </section>
  )
}
