export interface Concept {
  id: string;
  title: string;
  summary: string;
  minutes: number;
}

/** MongoDB from zero: read these before the MongoDB side of the problems. */
export const concepts: Concept[] = [
  {
    id: "documents",
    title: "Tables vs documents",
    summary:
      "The same order as three SQL tables and as one MongoDB document, and the vocabulary that maps between them.",
    minutes: 6,
  },
  {
    id: "embed-or-reference",
    title: "Embed or reference?",
    summary: "The one schema decision that matters most in MongoDB. Practise it on six real cases.",
    minutes: 7,
  },
  {
    id: "sql-to-mongo",
    title: "SQL → MongoDB dictionary",
    summary: "How to read MongoDB syntax, and the MongoDB way to write every SQL clause you know.",
    minutes: 8,
  },
  {
    id: "when-to-choose",
    title: "When to choose which",
    summary: "PostgreSQL or MongoDB for a given feature, and how to argue it in an interview.",
    minutes: 5,
  },
];

export const getConcept = (id: string) => concepts.find((c) => c.id === id);
