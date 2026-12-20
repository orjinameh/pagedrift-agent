// lib/fuzzer/oracle.test.ts
// Vitest tests for oracle compare() using hand-made arrays

import { describe, it, expect } from 'vitest';
import { compare } from './oracle';

describe('oracle compare', () => {
  it('returns exactMatch for a perfect list', () => {
    const result = compare(['a', 'b', 'c'], ['a', 'b', 'c']);
    expect(result).toEqual({
      unique: 3,
      duplicates: 0,
      skipped: 0,
      dupIds: [],
      skippedIds: [],
      exactMatch: true,
    });
  });

  it('detects one duplicate', () => {
    const result = compare(['a', 'b', 'c'], ['a', 'b', 'b', 'c']);
    expect(result).toEqual({
      unique: 3,
      duplicates: 1,
      skipped: 0,
      dupIds: ['b'],
      skippedIds: [],
      exactMatch: false,
    });
  });

  it('detects one skipped id', () => {
    const result = compare(['a', 'b', 'c'], ['a', 'c']);
    expect(result).toEqual({
      unique: 2,
      duplicates: 0,
      skipped: 1,
      dupIds: [],
      skippedIds: ['b'],
      exactMatch: false,
    });
  });

  it('detects a duplicate and a skipped id together', () => {
    const result = compare(['a', 'b', 'c'], ['a', 'a', 'c']);
    expect(result).toEqual({
      unique: 2,
      duplicates: 1,
      skipped: 1,
      dupIds: ['a'],
      skippedIds: ['b'],
      exactMatch: false,
    });
  });

  it('marks exactMatch false when a returned id is not in the truth set', () => {
    const result = compare(['a', 'b', 'c'], ['a', 'b', 'c', 'x']);
    expect(result).toEqual({
      unique: 3,
      duplicates: 0,
      skipped: 0,
      dupIds: [],
      skippedIds: [],
      exactMatch: false,
    });
  });
});
