import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/** Top-level safety net: a broken page should never leave a blank screen. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Local prototype: no remote logging by design.
    console.error('[PublicTimeCapsule] render error', error, info.componentStack)
  }

  private reset = () => {
    this.setState({ error: null })
  }

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="error-boundary">
        <div className="panel panel--pad">
          <h1>หน้านี้สะดุดกลางทาง</h1>
          <p className="muted">
            เกิดข้อผิดพลาดขณะวาดหน้านี้ ข้อมูลในเครื่องยังอยู่ครบ — ลองโหลดหน้าใหม่หรือกลับหน้าแรก
          </p>
          <pre className="error-boundary__detail">{error.message}</pre>
          <div className="row gap-3 wrap" style={{ marginTop: '1.2rem' }}>
            <button type="button" className="btn btn--soft btn--md" onClick={this.reset}>
              ลองวาดใหม่
            </button>
            <button
              type="button"
              className="btn btn--outline btn--md"
              onClick={() => {
                window.location.href = '/'
              }}
            >
              กลับหน้าแรก
            </button>
          </div>
        </div>
      </div>
    )
  }
}
