export const content = {
  missions: [
    ['Q1', 'Посилка', 'T2', 1500, ['Пост', 'Міст', 'Торговець']],
    ['Q2', 'Заміри', 'T2', 800, ['А', 'Б', 'В', 'Торговець']],
    ['Q3', 'Борг', 'T1', 600, ['Розписка', 'Торговець']]
  ].map(([id, title, shop, reward, steps], i) => ({
    id,
    title,
    shop,
    reward,
    steps,
    team: i + 1,
    prop: i === 1 ? 'Наукова аптечка ×1' : '',
    points: steps.map((_, n) => [30 + 10 * n, 40 + i * 10])
  })),
  entries: ['message', 'document', 'audio', 'document', 'audio', 'message'].map((type, i) => ({
    type,
    id: 'N' + i,
    title: 'Тест ' + i,
    text: 'Навчальний запис ' + i
  })),
  markers: ['Маяк', 'Бандити', 'Долг', 'Воля', 'МСОП', 'T1', 'T2', 'Укриття', 'Аномалія', 'Радіація'].map(
    (name, i) => ({
      name,
      x: 12 + (i % 5) * 18,
      y: i < 5 ? 20 : 76,
      type: i < 5 ? 'Бази' : i < 7 ? 'Торгівля' : i === 7 ? 'Укриття' : 'Загрози'
    })
  )
}
