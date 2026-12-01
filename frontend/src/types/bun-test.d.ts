declare module 'bun:test' {
  export function describe(name: string, fn: () => void): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
  export function test(name: string, fn: () => void | Promise<void>): void;
  export function beforeEach(fn: () => void | Promise<void>): void;
  export function afterEach(fn: () => void | Promise<void>): void;
  export function beforeAll(fn: () => void | Promise<void>): void;
  export function afterAll(fn: () => void | Promise<void>): void;

  export interface Matchers<T> {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toBeUndefined(): void;
    toBeDefined(): void;
    toBeTruthy(): void;
    toBeFalsy(): void;
    toBeLessThan(expected: number): void;
    toBeLessThanOrEqual(expected: number): void;
    toBeGreaterThan(expected: number): void;
    toBeGreaterThanOrEqual(expected: number): void;
    toContain(expected: unknown): void;
    toHaveBeenCalled(): void;
    toHaveBeenCalledTimes(expected: number): void;
    toHaveBeenCalledWith(...args: unknown[]): void;
    not: Matchers<T>;
  }

  export function expect<T>(actual: T): Matchers<T>;

  export interface MockFn<TArgs extends unknown[] = unknown[], TResult = unknown> {
    (...args: TArgs): TResult;
    mock: {
      calls: TArgs[];
    };
    mockClear(): void;
    mockReset(): void;
    mockImplementation(fn: (...args: TArgs) => TResult): MockFn<TArgs, TResult>;
    mockResolvedValue(value: Awaited<TResult>): MockFn<TArgs, TResult>;
    mockReturnValue(value: TResult): MockFn<TArgs, TResult>;
  }

  export const mock: {
    <TArgs extends unknown[] = unknown[], TResult = unknown>(
      fn?: (...args: TArgs) => TResult
    ): MockFn<TArgs, TResult>;
    module(
      specifier: string,
      factory: () => Record<string, unknown>
    ): void;
  };
}
