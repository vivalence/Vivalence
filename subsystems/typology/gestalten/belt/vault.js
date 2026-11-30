import * as nanostores from "nanostores";

export function atom(storage, key, initial) {
  const text = storage.getItem(key);
  const $atom = nanostores.atom(text === null ? initial : JSON.parse(text));
  $atom.listen((value) => storage.setItem(key, JSON.stringify(value)));
  return $atom;
}

export function session(key, initial) {
  return atom(sessionStorage, key, initial);
}

export function local(key, initial) {
  return atom(localStorage, key, initial);
}
