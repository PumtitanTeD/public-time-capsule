/**
 * Static, dependency-free night sky. Stars are CSS radial-gradient dots (no
 * external images, no runtime fetches) and two nebula washes sit behind them.
 */
export function CosmicBackdrop() {
  return (
    <div className="cosmic-backdrop" aria-hidden="true">
      <div className="cosmic-backdrop__nebula cosmic-backdrop__nebula--one" />
      <div className="cosmic-backdrop__nebula cosmic-backdrop__nebula--two" />
      <div className="cosmic-backdrop__stars" />
      <div className="cosmic-backdrop__grain" />
    </div>
  )
}
