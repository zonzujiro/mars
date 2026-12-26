import { b, esc, title } from './controls.js'

import { choices, activeTheme } from '../appearance.js'

// CSS custom properties resolve relative URLs against the bundled stylesheet.
const photo = (file) => 'url("' + new URL(file, document.baseURI).href + '")'
function paint([key, , file, tint, size = 'cover', pos = 'center']) {
  return key === 'classic'
    ? ''
    : '--scene-photo:' +
        photo(file) +
        ';--scene-tint:' +
        tint +
        ';--scene-size:' +
        size +
        ';--scene-pos:' +
        pos
}
export function applyAppearance(phone, { p, appearance }) {
  phone.classList.toggle('plainDisplay', appearance.simple)
  const [key, , file, tint, size = 'cover', pos = 'center'] = activeTheme(p.team, appearance.theme)
  if (phone.dataset.theme === key) return
  phone.dataset.theme = key
  phone.style.setProperty('--scene-photo', file ? photo(file) : '')
  phone.style.setProperty('--scene-tint', tint || '')
  phone.style.setProperty('--scene-size', size)
  phone.style.setProperty('--scene-pos', pos)
}
export function appearanceSettings({ p, appearance, fullscreen }) {
  const [, name] = activeTheme(p.team, appearance.theme)
  return (
    b('appearance', 'Оформлення<span>' + name + ' ›</span>', 'row appearanceChoice') +
    '<button class="row skinSwitch" data-do="simpleDisplay" aria-pressed="' +
    appearance.simple +
    '">Простий вигляд<span aria-hidden="true"></span></button>' +
    (fullscreen === undefined
      ? ''
      : '<button class="row skinSwitch" data-do="fullscreen" aria-pressed="' +
        fullscreen +
        '">На весь екран<span aria-hidden="true"></span></button>')
  )
}
export function themeSheet({ p, appearance }) {
  const [selected] = activeTheme(p.team, appearance.theme)
  return (
    title('Оформлення') +
    '<p>Тема змінює лише вигляд КПК на цьому пристрої.' +
    (appearance.simple ? ' Щоб бачити фото, вимкніть простий вигляд.' : '') +
    '</p><div class="themeChoices">' +
    choices(p.team)
      .map((theme) => {
        const [key, name] = theme
        return (
          '<button data-do="theme:' +
          key +
          '" aria-pressed="' +
          (key === selected) +
          '" style="' +
          esc(paint(theme)) +
          '"><i aria-hidden="true"></i>' +
          name +
          '</button>'
        )
      })
      .join('') +
    '</div>'
  )
}
