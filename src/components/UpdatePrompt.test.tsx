import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import UpdatePrompt from './UpdatePrompt';

const MESSAGE = 'Nouvelle version disponible';
const reload = vi.fn();

class Worker extends EventTarget { postMessage = vi.fn(); }
class Registration extends EventTarget {
  waiting: Worker | null = null;
  installing: Worker | null = null;
  update = vi.fn(async () => {});
}
class Container extends EventTarget {
  controller: Worker | null = null;
  registration = new Registration();
  ready = Promise.resolve(this.registration);
  getRegistration = async () => this.registration;
}

let container: Container;
let hidden = false;

const open = async (page?: React.ReactNode) => {
  const view = render(<><UpdatePrompt />{page}</>);
  await act(async () => { await container.ready; });
  return view;
};
const releaseNewVersion = () => act(async () => {
  const { registration } = container;
  const worker = new Worker();
  registration.installing = worker;
  registration.dispatchEvent(new Event('updatefound'));
  registration.installing = null;
  registration.waiting = worker;
  worker.dispatchEvent(new Event('statechange'));
});
const takeControl = () => act(async () => {
  container.controller = container.registration.waiting ?? new Worker();
  container.dispatchEvent(new Event('controllerchange'));
});
const sendToBackground = () => act(async () => {
  hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
});

beforeEach(() => {
  container = new Container();
  hidden = false;
  reload.mockClear();
  vi.stubGlobal('location', { reload });
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container });
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'serviceWorker');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('first visit', () => {
  it('neither reloads nor announces an update', async () => {
    await open();
    await releaseNewVersion();
    await takeControl();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.queryByText(MESSAGE)).toBeNull();
  });
});

describe('new version', () => {
  beforeEach(() => { container.controller = new Worker(); });

  it('waits for the user, then reloads once it has taken over', async () => {
    await open();
    await releaseNewVersion();
    expect(screen.getByText(MESSAGE)).toBeInTheDocument();
    expect(container.registration.waiting!.postMessage).not.toHaveBeenCalled();

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Mettre à jour' })); });
    expect(container.registration.waiting!.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    expect(reload).not.toHaveBeenCalled();
    await takeControl();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('is announced when it was already waiting', async () => {
    container.registration.waiting = new Worker();
    await open();
    expect(screen.getByText(MESSAGE)).toBeInTheDocument();
  });

  it('is announced, not forced, when another tab installed it', async () => {
    await open();
    await takeControl();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText(MESSAGE)).toBeInTheDocument();
  });

  it('installs itself when the app goes to the background', async () => {
    await open();
    await releaseNewVersion();
    await sendToBackground();
    expect(container.registration.waiting!.postMessage).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a form', <form key="f" />],
    ['a dialog', <div key="d" role="dialog" />],
  ])('does not install itself while %s is open', async (_name, page) => {
    await open(page);
    await releaseNewVersion();
    await sendToBackground();
    expect(container.registration.waiting!.postMessage).not.toHaveBeenCalled();
  });
});
