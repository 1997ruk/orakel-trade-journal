import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import MarketChart from './MarketChart';

let fullscreenElement: Element | null = null;
const setFullscreen = (element: Element | null) => {
  fullscreenElement = element;
  document.dispatchEvent(new Event('fullscreenchange'));
};
const page = document.documentElement;
const click = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const isExpanded = () => screen.queryByRole('button', { name: 'Quitter le plein écran' }) !== null;
const widget = () => document.querySelector('.tradingview-widget-container')!;

beforeEach(() => {
  fullscreenElement = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
  page.requestFullscreen = vi.fn(async () => setFullscreen(page));
  document.exitFullscreen = vi.fn(async () => setFullscreen(null));
});
afterEach(cleanup);

describe('full screen', () => {
  it('opens and closes without loading the chart again', async () => {
    render(<MarketChart />);
    const script = widget().querySelector('script');
    await click('Plein écran');
    expect(page.requestFullscreen).toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('hidden');
    await click('Quitter le plein écran');
    expect(document.exitFullscreen).toHaveBeenCalled();
    expect(isExpanded()).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(widget().querySelector('script')).toBe(script);
  });

  it('closes when the browser leaves full screen', async () => {
    render(<MarketChart />);
    await click('Plein écran');
    act(() => setFullscreen(null));
    expect(isExpanded()).toBe(false);
  });

  it.each([
    ['is missing', undefined],
    ['is refused', vi.fn(async () => { throw new TypeError('denied'); })],
  ])('still covers the window when the browser feature %s', async (_case, requestFullscreen) => {
    page.requestFullscreen = requestFullscreen as typeof page.requestFullscreen;
    render(<MarketChart />);
    await click('Plein écran');
    expect(isExpanded()).toBe(true);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(isExpanded()).toBe(false);
  });

  it('is left when the screen is closed', async () => {
    const { unmount } = render(<MarketChart />);
    await click('Plein écran');
    unmount();
    expect(fullscreenElement).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });
});
