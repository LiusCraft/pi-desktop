// @vitest-environment jsdom
import { invoke } from './renderer-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { WorkProject } from '../src/shared/protocol';

const { ProjectsPage } = await import('../src/renderer/src/projects/ProjectsPage');
const { TooltipProvider } = await import('../src/renderer/src/components/ui/tooltip');
const { setApp } = await import('../src/renderer/src/store/app');

it('keeps the archive read-only and saves only the edited memory while host notes refresh', async () => {
  const project: WorkProject = {
    path: '/reports',
    name: 'Reports',
    addedAt: 0,
    memory: 'Old shared note',
    chatMemory: 'Prefer tables',
  };
  setApp((state) => {
    state.workFolders = [project];
    state.openProject = project.path;
  });
  render(<ProjectsPage />, { wrapper: TooltipProvider });
  expect((screen.getByLabelText('Archived memory') as HTMLTextAreaElement).readOnly).toBe(true);
  fireEvent.change(screen.getByRole('textbox', { name: 'Chat memory' }), { target: { value: 'Prefer bullet points' } });

  const refreshed = { ...project, codeMemory: 'Prefer early returns' };
  act(() => setApp((state) => void (state.workFolders = [refreshed])));
  const codeTab = screen.getByRole('tab', { name: 'Code memory' });
  fireEvent.mouseDown(codeTab, { button: 0, ctrlKey: false });
  expect((screen.getByRole('textbox', { name: 'Code memory' }) as HTMLTextAreaElement).value).toBe(
    'Prefer early returns',
  );

  invoke.mockResolvedValue([{ ...refreshed, chatMemory: 'Prefer bullet points' }]);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(invoke).toHaveBeenCalledExactlyOnceWith('work:update', project.path, { chatMemory: 'Prefer bullet points' });
  await waitFor(() => expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true));
  expect(screen.queryByRole('button', { name: 'Discard changes' })).toBeNull();
});
