import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Terjadi gangguan pada tampilan.' };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F7F9] p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E6EC] bg-white p-6 text-center">
            <h2 className="font-display text-lg font-bold text-[#162B49]">
              Ada kendala sementara
            </h2>
            <p className="mt-2 text-sm text-[#526075]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-[#162B49] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
