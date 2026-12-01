// Operações de lista por id, sem alterar a lista original

export function upsertById<T extends { readonly id: string }>(list: readonly T[], item: T): T[] {
  return list.some((current) => current.id === item.id)
    ? list.map((current) => (current.id === item.id ? item : current))
    : [...list, item];
}

export function removeById<T extends { readonly id: string }>(list: readonly T[], id: string): T[] {
  return list.filter((current) => current.id !== id);
}
