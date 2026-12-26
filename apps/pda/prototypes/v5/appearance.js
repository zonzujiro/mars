// Only the last four require matching faction membership. Never apply a saved
// faction skin to a later character who no longer belongs to that faction.
const themes = [
  ['classic', 'Класика'],
  ['pine', 'Сосновий ліс', 'free.jpg', '#74b793', '205%', '1% 1%'],
  ['pripyat', 'Прип’ять', 'ghost.jpg', '#92bdd2', '204%', '1% 1%'],
  ['duga', 'Дуга', 'chronicle-4.jpeg', '#87d6f1'],
  ['artifact', 'Артефакт', 'chronicle-12.jpeg', '#7df4c5'],
  ['depot', 'АТП', 'chronicle-16.jpeg', '#efac68'],
  ['free', 'Вільні', 'chronicle-21.jpeg', '#d8b995'],
  ['ghost', 'Привиди', 'ghost.jpg', '#d2cbc2', '205%', '1% 99%', true],
  ['chem', 'Х.І.М.І.К.', 'chem.jpg', '#87ccef', '205%', '1% 1%', true],
  ['duty', 'Долг', 'bandit.jpg', '#ee978e', '205%', '1% 1%', true],
  ['will', 'Воля', 'free.jpg', '#b6d083', '205%', '1% 99%', true]
]
export const validAppearance = (v) =>
  typeof v?.simple === 'boolean' && themes.some(([key]) => key === v.theme)
export const choices = (team) => themes.filter(([key, , , , , , restricted]) => !restricted || team === key)
export const activeTheme = (team, theme) => choices(team).find(([key]) => key === theme) || themes[0]
