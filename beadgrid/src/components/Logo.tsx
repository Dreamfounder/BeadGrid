export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`logo${compact ? ' logo--compact' : ''}`}>
      <span className="logo__mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" role="img">
          <rect x="1" y="1" width="38" height="38" rx="11" fill="#FFF8E9" stroke="#2D2922" strokeWidth="2" />
          <circle cx="13" cy="13" r="5.6" fill="#FF6B57" />
          <circle cx="27" cy="13" r="5.6" fill="#FFC94A" />
          <circle cx="13" cy="27" r="5.6" fill="#5A9BE6" />
          <circle cx="27" cy="27" r="5.6" fill="#6FC7A0" />
          <circle cx="13" cy="13" r="1.7" fill="#FFF8E9" />
          <circle cx="27" cy="13" r="1.7" fill="#FFF8E9" />
          <circle cx="13" cy="27" r="1.7" fill="#FFF8E9" />
          <circle cx="27" cy="27" r="1.7" fill="#FFF8E9" />
        </svg>
      </span>
      <span className="logo__type">
        <strong>豆格</strong>
        {!compact && <em>BEADGRID</em>}
      </span>
    </span>
  )
}
