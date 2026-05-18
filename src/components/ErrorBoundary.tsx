import React from 'react';
import { Button, Result } from 'antd';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(err: unknown): State {
    return {
      hasError: true,
      message: err instanceof Error ? err.message : 'שגיאה לא ידועה',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Result
          status="error"
          title="אירעה שגיאה בלתי צפויה"
          subTitle={this.state.message}
          extra={
            <Button onClick={() => this.setState({ hasError: false, message: '' })}>
              נסה שוב
            </Button>
          }
        />
      );
    }
    return this.props.children;
  }
}
