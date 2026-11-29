// @vitest-environment jsdom
import './renderer-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { SessionMeta } from '@shared/protocol';
import { GroupItem } from '@/components/thread/Items';
import { setApp, updateSession, useApp } from '@/store/app';
import { applyPiEvent, emptySession } from '@/store/transcript';
import type { SessionView } from '@/store/types';

const meta = { id: 'tool-group', cwd: '/project', title: 'Test', kind: 'code' } as SessionMeta;

function addRead(session: SessionView, n: number) {
  const tool = { toolCallId: `read-${n}`, toolName: 'read' };
  applyPiEvent(session, { type: 'tool_execution_start', ...tool, args: { path: `file-${n}.txt` } }, 'normal');
  applyPiEvent(session, { type: 'tool_execution_end', ...tool, result: { content: [] } }, 'normal');
}

function renderGroup(count: number) {
  const session = emptySession(meta);
  for (let n = 1; n <= count; n++) addRead(session, n);
  setApp((state) => {
    state.sessions[meta.id] = session;
  });
  function Group() {
    const group = useApp((state) => state.sessions[meta.id]?.items.find((item) => item.kind === 'group'));
    return group ? <GroupItem sid={meta.id} item={group} view="normal" /> : null;
  }
  render(<Group />);
  const summary = screen.getByTitle(`Read ${count} files`);
  fireEvent.click(summary);
  return summary;
}

const rowNames = (scope: Pick<typeof screen, 'getAllByTitle'> = screen) =>
  scope.getAllByTitle(/^Read file-/).map((row) => row.title);
const reads = (start: number, end: number) =>
  Array.from({ length: end - start + 1 }, (_, i) => `Read file-${start + i}.txt`);

afterEach(() => {
  setApp((state) => void delete state.sessions[meta.id]);
});

it('shows all tools without an overlay control when the group has exactly ten rows', () => {
  renderGroup(10);
  expect(rowNames()).toEqual(reads(1, 10));
  expect(screen.queryByRole('button', { name: /Show more/ })).toBeNull();
});

it('previews the latest ten tools and reveals the older rows in order from the overlay control', () => {
  const summary = renderGroup(13);
  const more = screen.getByRole('button', { name: 'Show more (3)' });
  const list = document.getElementById(more.getAttribute('aria-controls')!)!;
  expect(rowNames(within(list))).toEqual(reads(4, 13));
  expect(list.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(more.getAttribute('aria-expanded')).toBe('false');

  fireEvent.click(more);
  const less = screen.getByRole('button', { name: 'Show less' });
  expect(less).toBe(more);
  expect(less.getAttribute('aria-expanded')).toBe('true');
  expect(rowNames(within(list))).toEqual(reads(1, 13));

  fireEvent.click(less);
  expect(rowNames()).toEqual(reads(4, 13));
  fireEvent.click(more);
  fireEvent.click(summary);
  fireEvent.click(summary);
  expect(screen.getByRole('button', { name: 'Show more (3)' })).toBeTruthy();
  expect(rowNames()).toEqual(reads(4, 13));
});

it('keeps the preview on the latest ten rows as new tools arrive', () => {
  renderGroup(10);
  act(() => updateSession(meta.id, (session) => addRead(session, 11)));
  expect(rowNames()).toEqual(reads(2, 11));
  expect(screen.getByRole('button', { name: 'Show more (1)' })).toBeTruthy();
});
