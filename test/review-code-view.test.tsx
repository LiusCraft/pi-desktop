// @vitest-environment jsdom
import './renderer-dom';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { CodeViewItem } from '@pierre/diffs/react';
import { expect, it, vi } from 'vitest';

vi.mock('@pierre/diffs/react', () => ({
  WorkerPoolContextProvider: ({ children }: { children: ReactNode }) => children,
  CodeView: ({ items }: { items: CodeViewItem<unknown>[] }) => (
    <div>
      {items.map((item) => (
        <span key={item.id} data-testid={item.id}>
          {item.version}
        </span>
      ))}
    </div>
  ),
}));

const { ReviewCodeView } = await import('../src/renderer/src/components/common/ReviewCodeView');

it('requests pending diffs and skips unavailable ones while keeping empty additions and deletions', () => {
  const onNeed = vi.fn<(ids: string[]) => void>();
  const changes = (ready: boolean) => (
    <ReviewCodeView
      onNeed={onNeed}
      items={[
        { id: 'missing', kind: 'diff', path: 'missing.ts', before: null, after: null, ready },
        { id: 'added', kind: 'diff', path: 'added.ts', before: null, after: '', ready: true },
        { id: 'deleted', kind: 'diff', path: 'deleted.ts', before: '', after: null, ready: true },
        { id: 'next', kind: 'diff', path: 'next.ts', before: 'old', after: 'new', ready: true },
      ]}
    />
  );
  const view = render(changes(false));
  expect(onNeed).toHaveBeenCalledWith(['missing']);
  view.rerender(changes(true));
  expect(onNeed).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('missing')).toBeNull();
  expect(screen.getByTestId('added')).toBeTruthy();
  expect(screen.getByTestId('deleted')).toBeTruthy();
  // The skipped entry must not use up a place in the first batch.
  expect(screen.getByTestId('next')).toBeTruthy();
});

it('advances the viewer version for equal-length file edits and newly added files', () => {
  const items = (text: string) =>
    [
      { id: 'file', kind: 'file', path: 'file.ts', text },
      { id: 'added', kind: 'diff', path: 'added.ts', before: null, after: text, ready: true },
    ] as const;
  const view = render(<ReviewCodeView items={[...items('first')]} />);
  const versions = () => ['file', 'added'].map((id) => screen.getByTestId(id).textContent);
  expect(versions()).toEqual(['1', '1']);
  view.rerender(<ReviewCodeView items={[...items('later')]} />);
  expect(versions()).toEqual(['2', '2']);
  view.rerender(<ReviewCodeView items={[...items('later')]} />);
  expect(versions()).toEqual(['2', '2']);
});
