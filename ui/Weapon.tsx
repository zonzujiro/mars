import { weapons } from '../domain/fieldState'

export function Weapon({ value = '', change }: { value?: string; change: (value: string) => void }) {
  return (
    <label>
      Зброя
      <select aria-label="Зброя" value={value} onChange={(e) => change(e.target.value)}>
        <option value="">Не вибрано</option>
        {weapons.map((w) => (
          <option key={w}>{w}</option>
        ))}
      </select>
    </label>
  )
}
