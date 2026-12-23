import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import NumberInput from './NumberInput';

let current: number;
const Field = ({ initial = 0 }) => {
  const [value, setValue] = useState(initial);
  current = value;
  return <><NumberInput value={value} onValueChange={setValue} /><button onClick={() => setValue(42)}>set</button></>;
};
const input = () => screen.getByRole('spinbutton') as HTMLInputElement;
const type = (value: string) => fireEvent.change(input(), { target: { value } });

afterEach(cleanup);

describe('NumberInput', () => {
  it('starts empty at zero, so that nothing has to be erased', () => {
    render(<Field />);
    expect(input().value).toBe('');
  });

  it.each([['1.0850', 1.085], ['0.50', 0.5], ['-1.5', -1.5], ['', 0]])('keeps "%s" as typed', (text, value) => {
    render(<Field initial={7} />);
    type(text);
    expect(input().value).toBe(text);
    expect(current).toBe(value);
  });

  it('shows a value set from elsewhere', () => {
    render(<Field />);
    type('5');
    fireEvent.click(screen.getByRole('button'));
    expect(input().value).toBe('42');
  });
});
