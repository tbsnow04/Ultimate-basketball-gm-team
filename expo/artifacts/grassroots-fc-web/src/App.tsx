import { type ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Maximize2, Minimize2 } from 'lucide-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();
const gamePath = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}game/`;

function Home() {
  const shellRef = useRef<HTMLElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isDelayed, setIsDelayed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(() => {
    if (!isLoading) return;
    const timeout = window.setTimeout(() => setIsDelayed(true), 18000);
    return () => window.clearTimeout(timeout);
  }, [isLoading, reloadKey]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (shellRef.current?.requestFullscreen) {
        await shellRef.current.requestFullscreen();
      }
    } catch {
      // Fullscreen is optional; the embedded game remains usable without it.
    }
  };

  const retryLoad = () => {
    setIsLoading(true);
    setIsDelayed(false);
    setLoadFailed(false);
    setReloadKey((current) => current + 1);
  };

  const showLoadIssue = isDelayed || loadFailed;

  return (
    <main className="host-shell" ref={shellRef} data-testid="host-game-shell">
      <header className="host-bar">
        <div className="host-brand" data-testid="text-grassroots-brand">
          <span className="host-mark" aria-hidden="true" />
          <span className="host-wordmark">
            <span className="host-name">Grassroots FC</span>
            <span className="host-edition">Web edition</span>
          </span>
        </div>
        <div className="host-status" data-testid="status-local-career">
          <span className="host-status-dot" aria-hidden="true" />
          Local career · on this device
        </div>
        <div className="host-actions">
          <button
            className="host-action"
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            data-testid="button-fullscreen"
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span className="host-fullscreen-label">
              {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            </span>
          </button>
        </div>
      </header>
      <section className="host-game" aria-label="Grassroots FC game">
        <iframe
          key={reloadKey}
          className="host-frame"
          src={gamePath}
          title="Grassroots FC football management game"
          allow="fullscreen"
          onLoad={() => {
            setIsLoading(false);
            setIsDelayed(false);
            setLoadFailed(false);
          }}
          onError={() => {
            setIsLoading(false);
            setLoadFailed(true);
          }}
          data-testid="iframe-grassroots-game"
        />
        {(isLoading || showLoadIssue) && (
          <div className="host-loading" role="status" aria-live="polite">
            <div className="host-loading-card">
              <div className="host-loading-mark" aria-hidden="true" />
              <p className="host-loading-title">
                {showLoadIssue ? 'The touchline is taking a while' : 'Opening the club'}
              </p>
              <p className="host-loading-copy">
                {showLoadIssue
                  ? 'The game has not responded yet. Your local career remains untouched.'
                  : 'Preparing your local career…'}
              </p>
              {showLoadIssue && (
                <>
                  <p className="host-loading-error">
                    Check that the web game export is available, then try again.
                  </p>
                  <button
                    className="host-retry"
                    type="button"
                    onClick={retryLoad}
                    data-testid="button-retry-game"
                  >
                    Try loading again
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
