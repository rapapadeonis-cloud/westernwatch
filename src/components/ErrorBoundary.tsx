import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center text-[#141413]">
          <h1 className="font-display text-4xl font-normal">
            Что-то пошло не так
          </h1>
          <p className="mt-3 max-w-md text-[14px] leading-relaxed text-[#6b6b68]">
            Произошла ошибка при загрузке интерфейса или данных. Обновите
            страницу, чтобы продолжить работу.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-[44px] bg-[#141413] px-6 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[#2b2b29]"
          >
            Обновить страницу
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
