import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Logo } from './Logo';

interface Props {
  children: ReactNode;
  portal?: boolean;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[rence] page error:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const { portal } = this.props;
    return (
      <div className={`flex min-h-screen items-center justify-center px-4 ${portal ? 'bg-mist' : 'bg-navy'}`}>
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-float">
          <div className="mb-5 flex justify-center">
            <Logo size={48} wordmark={false} />
          </div>
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger/10 text-danger">
            <AlertTriangle className="h-7 w-7" />
          </span>
          <h1 className="text-xl font-bold text-ink">Something went wrong on this page</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Your data is safe. The page hit an unexpected problem while rendering. Reload to continue, or go back to the start.
          </p>
          {import.meta.env.DEV && (
            <pre className="mt-4 max-h-32 overflow-auto rounded-lg bg-mist p-3 text-left text-[11px] text-ink-muted">
              {this.state.error.message}
            </pre>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-navy px-5 text-sm font-semibold text-white hover:bg-navy-accent"
            >
              <RotateCcw className="h-4 w-4" /> Reload page
            </button>
            <a
              href={portal ? '/portal' : '/'}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-ink ring-1 ring-line hover:bg-mist"
            >
              <Home className="h-4 w-4" /> Go to {portal ? 'dashboard' : 'home'}
            </a>
          </div>
        </div>
      </div>
    );
  }
}
