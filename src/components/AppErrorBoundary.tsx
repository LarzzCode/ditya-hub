import React from 'react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Root recovery boundary preventing blank screens on unexpected runtime errors
 * across both the private Ditya Hub dashboard and the public /jadwal-wh portal.
 */
export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Terjadi kesalahan antarmuka tak terduga.',
    };
  }

  componentDidCatch(): void {
    // Error details are captured in state for user-friendly recovery UI.
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          style={{
            minBlockSize: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
          }}
        >
          <section
            role="alert"
            style={{
              maxInlineSize: '420px',
              inlineSize: '100%',
              padding: '1.4rem',
              borderRadius: '24px',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-control)',
              boxShadow: '0 18px 36px rgba(4, 8, 22, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            <h1 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Tampilan Perlu Dimuat Ulang
            </h1>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {this.state.errorMessage || 'Halaman mengalami kendala sementara.'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', paddingTop: '0.25rem' }}>
              <button
                type="button"
                className="dh-btn dh-btn-primary"
                onClick={() => window.location.reload()}
              >
                Muat Ulang Halaman
              </button>
              <a
                href="/"
                className="dh-btn"
                style={{ textDecoration: 'none' }}
              >
                Ke Beranda
              </a>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
