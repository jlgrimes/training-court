export type DateFieldProps = {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  /** Earliest selectable day (used for "to" dates). */
  minimum?: Date;
};

export function formatDay(d: Date) {
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
