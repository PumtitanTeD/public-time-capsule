import { BrowserRouter } from 'react-router-dom'
import { AppProviders } from './app/AppProviders'
import { AppGate } from './app/SiteLayout'
import { AppRoutes } from './app/router'
import { ErrorBoundary } from './app/ErrorBoundary'

export default function App() {
  return (
    <ErrorBoundary>
      <AppProviders>
        <BrowserRouter>
          <AppGate>
            <AppRoutes />
          </AppGate>
        </BrowserRouter>
      </AppProviders>
    </ErrorBoundary>
  )
}
