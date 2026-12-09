const KEY = 'pw.muted';

export function loadMuted(storage = globalThis.localStorage) {
  try {
    return storage.getItem(KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(v, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, String(!!v));
  } catch {
    // 저장 불가 환경은 무시
  }
}
