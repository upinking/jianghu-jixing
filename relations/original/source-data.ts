// The static data snapshot is loaded in index.html before this bundle.
export type BookId = string;

export interface Character {
  id: string;
  name: string;
  books: BookId[];
  importance: "protagonist" | "major" | "secondary";
}

export interface Relation {
  source: string;
  target: string;
  type: string;
  label: string;
}

type Style = { label: string; color: string; dash?: string };
type Data = {
  books: { id: BookId; title: string }[];
  relationStyles: Record<string, Style>;
};

const data = (window as Window & { JianghuRelations: Data }).JianghuRelations;
export const BOOKS = data.books;
export const RELATION_STYLES = data.relationStyles;
