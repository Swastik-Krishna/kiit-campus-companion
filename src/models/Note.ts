export type NoteDraft = {
  title: string;
  subject: string;
  content: string;
};

export type Note = NoteDraft & {
  id: string;
  createdAt: string;
};
