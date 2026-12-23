import { useState, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';

interface NumberInputProps extends Omit<ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> {
  value: number;
  onValueChange: (value: number) => void;
}

const toText = (value: number) => (value === 0 ? '' : String(value));

/**
 * Number field that leaves the typed text alone: turning it into a number at each key would
 * lose a minus sign or a decimal point as soon as it is typed. Empty counts as 0.
 */
const NumberInput = ({ value, onValueChange, placeholder = '0', ...props }: NumberInputProps) => {
  const [typed, setTyped] = useState({ text: toText(value), value });
  // The value was changed from outside: show it
  if (typed.value !== value) setTyped({ text: toText(value), value });

  return (
    <Input
      {...props}
      type="number"
      placeholder={placeholder}
      value={typed.text}
      onChange={e => {
        const next = { text: e.target.value, value: Number(e.target.value) || 0 };
        setTyped(next);
        onValueChange(next.value);
      }}
    />
  );
};

export default NumberInput;
