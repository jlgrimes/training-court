export type ChoicePickerProps = {
  label: string;
  options: { value: string; label: string }[];
  value: string | null;
  onChange: (value: string | null) => void;
  /** Shown when nothing is picked; also the "clear" choice. */
  placeholder: string;
};
