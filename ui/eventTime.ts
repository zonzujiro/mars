export function eventTime(seconds: number) {
  return [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
export const timedLine = (line: string) => line.replace(/^(\d+) с · /, (_, n) => eventTime(Number(n)) + ' · ')
