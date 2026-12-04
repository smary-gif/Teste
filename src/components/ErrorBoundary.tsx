import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado ao sincronizar os dados.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed?.error) {
          displayMsg = `${parsed.error}${parsed.path ? ` (${parsed.operationType || 'op'} · ${parsed.path})` : ''}`;
        }
      } catch {
        // plain error message
      }
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg,#f8fafc)] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[var(--line,#e2e8f0)] bg-[var(--surface,#ffffff)] p-6 shadow-lg space-y-4">
            <h2 className="text-lg font-bold text-[var(--ink,#0f172a)]">
              Ops — falha de sincronização ou permissão
            </h2>
            <p className="text-xs text-[var(--muted,#475569)] leading-relaxed break-words">
              {displayMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full rounded-xl bg-[var(--accent,#15803d)] text-white py-2.5 text-sm font-semibold hover:opacity-95"
            >
              Recarregar Central de Treinamentos
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
