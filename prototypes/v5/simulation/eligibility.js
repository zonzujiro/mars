// Form submission can change the player. Evaluate the second gate only
// after the form and sheet have been handled.
export function submissionBlock(player, a) {
  if (player.ended && !['new', 'save', 'archive', 'old', 'reset', 'restore', 'manual'].includes(a))
    return 'ended'
  if (
    !player.started &&
    ![
      'new',
      'save',
      'bonus',
      'bonusSave',
      'stats',
      'begin',
      'devices',
      'bind',
      'attach',
      'register',
      'addMember',
      'member',
      'export',
      'rules',
      'mode',
      'reset',
      'restore'
    ].includes(a)
  )
    return 'waiting'
}
export function actionBlock(player, a) {
  if (player.closed && !['export', 'resume', 'archive', 'old', 'event', 'restore', 'reset'].includes(a))
    return 'closed'
  if (
    (player.dead || player.ended) &&
    ![
      'base',
      'jump',
      'half',
      'tick',
      'fast',
      'run',
      'search',
      'safe',
      'new',
      'archive',
      'old',
      'save',
      'reset',
      'restore',
      'manual',
      'revive'
    ].includes(a)
  )
    return 'inactive'
}
