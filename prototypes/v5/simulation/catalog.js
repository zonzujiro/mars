import { immutable } from '../session.js'
export const type = {
  hp: 'Персонаж',
  cash: 'Гаманець',
  doc: 'Знахідка',
  scan: 'Сканування',
  team: 'Фракція',
  award: 'Досягнення',
  goal: 'Завдання',
  kit: 'Спорядження'
}
export const signs = {
  hp: 'heart',
  cash: 'trade',
  doc: 3,
  scan: 2,
  team: 'base',
  award: 'suit',
  goal: 'quest',
  kit: 'pack'
}
export const docs = {
  POST: ['Журнал чергового', 'Останній сеанс обірвався о 04:10. Копію сховано за дверима лабораторії.', 10],
  LAB: ['Протокол № 17', 'Зразок передано на базу. Керівник чекає на протокол для звірки.', 12],
  CAMP: ['Знімок табору', 'На звороті олівцем написано «Побачимось біля Маяка».', 21]
}
export const prices = { MED: 150, RAD: 100, SUIT: 450, SECRET: 150, OTHER: 100 }
export const goods = {
  MED: 'Аптечка',
  RAD: 'Антирад',
  SUIT: 'Комбінезон',
  SECRET: 'Торгова таємниця',
  OTHER: 'Товар або послуга'
}
export const clueStep = { SHIFT: 0, FREQ: 0, KEY: 1, DESK: 2 }
Object.assign(docs, {
  SHIFT: ['Записка змінника', 'Черговий переніс рацію з вежі до кімнати біля входу.'],
  FREQ: ['Позначка на батареї', 'На корпусі видряпано «04:10». Поряд із рацією шукайте журнал зміни.'],
  KEY: ['Бірка від ключа', 'На бірці написано «Архів». На звороті — «Шафа біля вікна».'],
  DESK: ['Наказ по штабу', 'Керівник чекає біля входу до штабу. До звіту потрібен протокол № 17.']
})
export const widgets = {
  master: 'Майстер гри',
  leader: 'Керування фракцією',
  trade: 'Торгівля',
  gear: 'Спорядження',
  dose: 'Дозиметр',
  profile: 'Профіль',
  goal: 'Завдання фракції',
  money: 'Гаманець',
  map: 'Мапа',
  award: 'Досягнення',
  docs: 'Журнал',
  time: 'Хронологія'
}
export const scenarios = { find: 'Знахідка', trade: 'Торгівля', join: 'Вступ до фракції', zone: 'Радіація' }
export const widgetDefaults = ['goal', 'money', 'docs']
export const points = [
  ['Адмінка', 16, 24, 1],
  ['Цитадель', 74, 19, 1],
  ['Околиці', 17, 78, 1],
  ['Маяк', 79, 81, 1],
  ['Міст', 69, 33, 4],
  ['Торговець', 68, 64, 3],
  ['Бункер', 49, 46, 2],
  ['Антена', 43, 31, 4],
  ['Стежка', 14, 49, 4],
  ['Схованка', 31, 60, 4]
]
export const layers = ['Усі', 'Бази', 'Укриття', 'Торгівля', 'Орієнтири']
export const examples = [
  'MED',
  'RAD',
  'POST',
  'LAB',
  'CAMP',
  'HQ',
  'SALE',
  'SHARE',
  'JOIN',
  ...Object.keys(clueStep)
]
export const exampleName = (k) =>
  docs[k]?.[0] ||
  goods[k] ||
  { HQ: 'Звіт у штабі', SALE: 'Рахунок Лиса', SHARE: 'Копія журналу', JOIN: 'Вступ · Привид' }[k]
export const reticle = '<div class="aim" aria-hidden="true"><i></i><i></i><i></i><i></i><em></em></div>'

immutable({
  type,
  signs,
  docs,
  prices,
  goods,
  clueStep,
  widgets,
  scenarios,
  widgetDefaults,
  points,
  layers,
  examples
})
