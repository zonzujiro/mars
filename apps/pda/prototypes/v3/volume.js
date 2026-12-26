// Synthetic content only. No saved player data or new discoverable evidence.
const playground =
  document.documentElement.hasAttribute('data-playground') || location.search === '?playground'
const volumeDemo =
  playground || document.documentElement.hasAttribute('data-volume') || location.search === '?volume'
const extraOrders = [
  [
    'Відновлення аварійного радіозв’язку на північній ділянці',
    'Ворон',
    750,
    3,
    ['Антена', 49, 31],
    'Перевірити резервне живлення передавача',
    'Передати контрольний сигнал'
  ],
  ['Резервний маршрут', 'Сокіл', 450, 2, ['Стежка', 15, 49], 'Оглянути стежку', 'Позначити обхід'],
  ['Польовий архів', 'Торговець', 600, 0, ['Архів', 85, 52], 'Перевірити опис', 'Здати звіт'],
  ['Запас фільтрів', 'Ворон', 350, 1, ['Склад', 53, 70], 'Забрати фільтри', 'Передати запас'],
  ['Вечірній ефір', 'Сокіл', 500, 3, ['Ефір', 54, 12], 'Записати сигнал', 'Звірити частоту'],
  ['Переправа', 'Ворон', 250, 2, ['Брід', 26, 89], 'Оглянути берег', 'Перевірити переправу']
]
const questArt = (i) => (i < 2 ? i + 1 : extraOrders[i - 2][3])
function volumeSample() {
  const run = sample()
  for (const [title, owner, reward, , , ...steps] of extraOrders)
    quests.push([title, owner, reward, ...steps])
  run.progress = [1, 0, 0, 1, -1, -1, 2, 2]
  run.time = 3600
  run.notes = Array.from(
    { length: 12 },
    (_, i) =>
      'Запис ' +
      (12 - i) +
      ' · ' +
      (i === 1 ? 'А'.repeat(160) : 'Перевірити спорядження перед виходом на маршрут.')
  )
  run.ledger = Array.from({ length: 16 }, (_, i) => ({
    time: clock(3500 - i * 180),
    title: i % 2 ? 'Переказ Ворону' : 'Від Ворона',
    money: i % 2 ? -100 : 100,
    cash: 0,
    balance: run.money - (i % 2) * 100,
    pocket: run.cash
  }))
  run.log = run.ledger.flatMap((t) => [
    [t.time, t.title],
    [t.time, 'Перевірка зв’язку · тестовий сигнал']
  ])
  return run
}
