/** Lower case, without accents: what the saint search compares ("André" matches "andre"). */
export function searchKey(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}
