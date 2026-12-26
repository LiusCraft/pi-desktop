// @vitest-environment jsdom
import './renderer-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

// Keep the real CodeView. Its annotation portals can render once more while the file is being reloaded.
vi.mock('@pierre/diffs/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@pierre/diffs/react')>()),
  WorkerPoolContextProvider: ({ children }: { children: ReactNode }) => children,
}));

const { ReviewCodeView } = await import('../src/renderer/src/components/common/ReviewCodeView');

it('hides the selection annotation while the same diff reloads', async () => {
  const page = (ready: boolean) => (
    <ReviewCodeView
      sid="session"
      items={[{ id: 'file', path: 'file.ts', kind: 'diff', ready, before: null, after: ready ? 'added\n' : null }]}
    />
  );
  const view = render(page(true));
  const firstLine = () =>
    view.container.querySelector('diffs-container')?.shadowRoot?.querySelector('[data-column-number="1"]');
  await waitFor(() => expect(firstLine()).toBeTruthy());
  // Highlighting may replace the original line after the first paint.
  const line = firstLine()!;
  fireEvent.pointerDown(line, { pointerType: 'mouse' });
  fireEvent.pointerUp(line, { pointerType: 'mouse' });
  expect(await screen.findByText('Attach as context')).toBeTruthy();
  view.rerender(page(false));
  expect(screen.queryByText('Attach as context')).toBeNull();
});
