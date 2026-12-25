declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
  export function expect(actual: unknown): {
    toBe(expected: unknown): void;
    toBe(expected: string): void;
    toBe(expected: number): void;
    toBe(expected: boolean): void;
    toBe(expected: null): void;
    not: {
      toBe(expected: unknown): void;
    };
  };
}
