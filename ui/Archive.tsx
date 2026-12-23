import { useEffect, useState } from 'react'
import { archive, type Entry, type DocumentEntry } from '../packages/lifecycle'

export function Archive({ back }: { back: () => void }) {
  const [entries, set] = useState<Entry[]>()
  const [error, fail] = useState(false)
  const [item, read] = useState<DocumentEntry>()
  const [url, show] = useState('')
  useEffect(() => {
    archive()
      .then(set)
      .catch(() => fail(true))
  }, [])
  useEffect(() => {
    if (!item?.media) return
    const src = URL.createObjectURL(item.media)
    show(src)
    return () => URL.revokeObjectURL(src)
  }, [item])
  if (item)
    return (
      <div className="caseReader">
        <h1>{item.title}</h1>
        <p>{item.text}</p>
        {item.image && <img width="100%" src={item.image} alt={item.title} />}
        {item.media &&
          url &&
          (item.media.type === 'image/png' ? (
            <div className="pilotChart">
              <img src={url} alt={item.title} />
            </div>
          ) : (
            <audio controls src={url} />
          ))}
        {item.hint && <p>{item.hint}</p>}
        <button
          onClick={() => {
            show('')
            read(undefined)
          }}
        >
          Назад
        </button>
      </div>
    )
  return (
    <>
      <h1>Особистий архів</h1>
      {error ? (
        <p role="alert">Архів недоступний.</p>
      ) : !entries ? (
        <p>Завантаження…</p>
      ) : !entries.length ? (
        <p>Тут залишаться відкриті матеріали завершених ігор.</p>
      ) : (
        entries
          .slice()
          .reverse()
          .map(({ game, documents }, i) => (
            <section key={i}>
              <h2>{game}</h2>
              {documents.map((doc, j) => (
                <button className="archiveItem" key={j} onClick={() => read(doc)}>
                  {doc.title}
                </button>
              ))}
            </section>
          ))
      )}
      <button onClick={back}>Назад</button>
    </>
  )
}
