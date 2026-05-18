import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from '../components/ErrorBoundary';

function Broken(): React.ReactElement {
  throw new Error('render crash');
}

describe('ErrorBoundary', () => {
  it('תופסת render error ומציגה fallback במקום white screen', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByText('אירעה שגיאה בלתי צפויה')).toBeInTheDocument();
    expect(screen.getByText('render crash')).toBeInTheDocument();
    spy.mockRestore();
  });

  it('מציגה ילדים רגילים ללא שגיאה', () => {
    render(
      <ErrorBoundary>
        <span>תוכן תקין</span>
      </ErrorBoundary>,
    );
    expect(screen.getByText('תוכן תקין')).toBeInTheDocument();
    expect(screen.queryByText('אירעה שגיאה')).not.toBeInTheDocument();
  });
});
