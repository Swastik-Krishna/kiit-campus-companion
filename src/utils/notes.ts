import type { NoteDraft } from '../models/Note';

export const noteFields = [
  { key: 'title', label: 'Title' },
  { key: 'subject', label: 'Subject' },
  { key: 'content', label: 'Content' },
] as const;

export function validateNote(draft: NoteDraft) {
  const values = {
    title: draft.title.trim(),
    subject: draft.subject.trim(),
    content: draft.content.trim(),
  };
  const errors: Partial<Record<keyof NoteDraft, string>> = {};

  for (const { key, label } of noteFields) {
    if (!values[key]) errors[key] = label + ' is required.';
  }

  return { values, errors };
}
