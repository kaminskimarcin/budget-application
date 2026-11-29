import { Component } from 'react';
import ErrorView from './ErrorView';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Nieobsłużony błąd widoku', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <ErrorView
        error={{ status: -1, message: 'Wystąpił nieoczekiwany błąd aplikacji.' }}
        onRetry={() => window.location.reload()}
        retryLabel="Odśwież stronę"
      />
    );
  }
}

export default ErrorBoundary;
