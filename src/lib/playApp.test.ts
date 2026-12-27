import { beforeEach, describe, expect, it } from 'vitest';
import { isPlayApp, rememberPlayApp } from './playApp';

const openAt = (path: string) => { window.history.replaceState(null, '', path); rememberPlayApp(); };
beforeEach(() => sessionStorage.clear());

describe('isPlayApp', () => {
  it('is false on the site', () => {
    openAt('/');
    expect(isPlayApp()).toBe(false);
  });

  it('stays true once the app has moved to another page, and after a reload', () => {
    openAt('/login?app=play#access_token=x');
    openAt('/dashboard');
    expect(isPlayApp()).toBe(true);
  });
});
