import { useState } from 'react'
import { teams, type Profile } from '../domain/field'

const portraits = ['free', 'ghost', 'chemist', 'bandit']
export const portrait = (p: Profile) =>
  p.photo || '/field/' + (portraits.includes(p.avatar) ? p.avatar : 'free') + '-1.webp'
const specialties = [
  'Новачок',
  'Досвідчений сталкер',
  'Майстер',
  'Одинак',
  'Дослідник',
  'Торгаш',
  'Шукач артефактів',
  'Шукач пригод',
  'Доблісний воїн',
  'Корупціонер',
  'Штурмовик',
  'Снайпер',
  'Медик',
  'Провідник',
  'Барига'
]
import { Weapon } from './Weapon'
export function PlayerForm({
  call,
  bio,
  profile,
  editing,
  save
}: {
  call: string
  bio: string
  profile?: Profile
  editing: boolean
  save: (call: string, bio: string, team: number, p: Profile) => void
}) {
  const [p, set] = useState<Profile>(
    profile ?? { avatar: 'free', photo: '', spec: '', origin: '', names: [] }
  )
  const [error, warn] = useState('')
  const [loading, busy] = useState(false)
  async function photo(file: File) {
    busy(true)
    try {
      const image = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 200
      const edge = Math.min(image.width, image.height)
      canvas
        .getContext('2d')!
        .drawImage(image, (image.width - edge) / 2, (image.height - edge) / 2, edge, edge, 0, 0, 200, 200)
      image.close()
      set({ ...p, photo: canvas.toDataURL('image/jpeg', 0.8) })
      warn('')
    } catch {
      warn('Не вдалося прочитати фото.')
    } finally {
      busy(false)
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const name = String(data.get('name')).trim().replace(/[|.]/g, '').trim()
        if (name.length < 2 || name.length > 20) return warn('Вкажіть позивний від 2 до 20 символів.')
        save(name, String(data.get('bio')).trim(), Number(data.get('team')), {
          ...p,
          spec: String(data.get('spec')),
          origin: String(data.get('origin') ?? p.origin).trim(),
          names: call && name !== call ? [...p.names, call].slice(-5) : p.names
        })
      }}
    >
      <div className="portraits">
        {portraits.map((avatar, i) => (
          <button
            key={avatar}
            type="button"
            aria-label={'Аватар ' + (i + 1)}
            aria-pressed={!p.photo && avatar === p.avatar}
            onClick={() => set({ ...p, avatar, photo: '' })}
          >
            <img src={portrait({ ...p, avatar, photo: '' })} alt="" />
          </button>
        ))}
      </div>
      {editing && (
        <>
          <label>
            Своє фото
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void photo(file)
              }}
            />
          </label>
          {p.photo && (
            <button type="button" onClick={() => set({ ...p, photo: '' })}>
              <img width="44" src={p.photo} alt="" />
              Прибрати фото
            </button>
          )}
        </>
      )}
      <label>
        Позивний
        <input
          name="name"
          onInput={() => warn('')}
          defaultValue={call.slice(0, 20)}
          maxLength={20}
          required
        />
      </label>
      {!editing && (
        <label>
          Фракція
          <select name="team" defaultValue="3">
            {[3, 1, 2, 4, 5, 6, 7].map((i) => (
              <option key={i} value={i}>
                {teams[i]}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Спеціалізація
        <select name="spec" defaultValue={p.spec}>
          <option value="">Не вибрано</option>
          {specialties.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {editing && <Weapon value={p.weapon} change={(weapon) => set({ ...p, weapon })} />}
      {editing && (
        <label>
          Звідки прийшли
          <input name="origin" defaultValue={p.origin} maxLength={40} />
        </label>
      )}
      <label>
        Легенда
        <textarea name="bio" defaultValue={bio} maxLength={Math.max(300, bio.length)} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={loading}>
        {editing ? 'Зберегти' : 'Увійти в Зону'}
      </button>
    </form>
  )
}
