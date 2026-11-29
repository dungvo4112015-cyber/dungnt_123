import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen bg-[#082436] text-[#faf3e3] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border-2 border-[#d8b366]/70 bg-[#0b283c] p-7 text-center shadow-2xl">
            <h1 className="font-display text-2xl font-bold text-[#f8d77f] mb-2">
              Hành trình tạm gián đoạn
            </h1>
            <p className="text-sm text-[#c7dde8] mb-5 leading-relaxed">
              Ứng dụng gặp sự cố kết nối hoặc dữ liệu. Hãy tải lại trang để tiếp tục nhảy đảo.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-6 py-2.5 rounded-lg bg-[#d85734] hover:bg-[#e56440] text-[#fff9ed] font-bold text-sm cursor-pointer"
            >
              Tải lại trò chơi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
