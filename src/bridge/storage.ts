const STORAGE_KEY = 'fl_save_v1';

interface NativeBridgeWindow extends Window {
  webkit?: {
    messageHandlers?: {
      flSave?: { postMessage(body: string): void };
      flLoad?: { postMessage(body: string): void };
    };
  };
  __FL_INITIAL_SAVE__?: string;
  __FL_ON_LOAD__?: (raw: string) => void;
}

/**
 * LiveContainer / iOS WKWebView 実行時は Swift 側の Documents/save.json に永続化し、
 * 通常ブラウザ実行時は localStorage にフォールバックする。
 */
export function loadRawSave(): string | null {
  const win = window as NativeBridgeWindow;
  if (typeof win.__FL_INITIAL_SAVE__ === 'string' && win.__FL_INITIAL_SAVE__.length > 0) {
    return win.__FL_INITIAL_SAVE__;
  }
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveRawSave(serialized: string): void {
  const win = window as NativeBridgeWindow;
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // localStorage 制限環境では無視しネイティブブリッジへフォールバック
  }
  try {
    win.webkit?.messageHandlers?.flSave?.postMessage(serialized);
  } catch {
    // 非ネイティブ環境
  }
}

export function clearRawSave(): void {
  const win = window as NativeBridgeWindow;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    win.webkit?.messageHandlers?.flSave?.postMessage('');
  } catch {
    // ignore
  }
}
