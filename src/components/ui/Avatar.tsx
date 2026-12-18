import { initialsOf } from '../../domain/ids'
import type { User } from '../../domain/types'
import { THEME_LABELS } from '../../domain/labels'

function hashHue(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) % 360
  return hash
}

export function Avatar({
  user,
  size = 44,
  className,
}: {
  user: Pick<User, 'displayName' | 'avatarSeed'> | null | undefined
  size?: number
  className?: string
}) {
  if (!user) {
    return (
      <span
        className={`avatar avatar--empty ${className ?? ''}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        ?
      </span>
    )
  }
  const hue = hashHue(user.avatarSeed || user.displayName)
  const style = {
    width: size,
    height: size,
    fontSize: Math.max(11, Math.round(size * 0.36)),
    backgroundImage: `linear-gradient(140deg, hsl(${hue} 72% 66%), hsl(${(hue + 60) % 360} 60% 40%) 62%, hsl(${(hue + 120) % 360} 55% 22%))`,
  }
  return (
    <span className={`avatar ${className ?? ''}`} style={style} aria-hidden="true">
      {initialsOf(user.displayName)}
    </span>
  )
}

export function CoverStrip({ user }: { user: Pick<User, 'coverTone' | 'avatarSeed'> }) {
  const tone = THEME_LABELS[user.coverTone]
  const [a, b, c] = tone.swatch
  return (
    <div
      className={`cover-strip theme-${user.coverTone}`}
      style={{ backgroundImage: `radial-gradient(120% 160% at 12% 0%, ${a}55, transparent 60%), linear-gradient(120deg, ${b}, ${c})` }}
      aria-hidden="true"
    />
  )
}
