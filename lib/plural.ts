/** "1 cycle", "2 cycles", "1 levy", "3 levies". */
export function plural(count: number, one: string, many?: string): string {
  return `${count} ${count === 1 ? one : (many ?? `${one}s`)}`;
}
