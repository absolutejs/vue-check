import { expect, test } from 'bun:test';
import { minus } from '../bench/diagnostics';

test('comparison preserves repeated diagnostics and their order', () => {
	expect(minus(['a', 'a', 'b', 'a'], ['a', 'b', 'b'])).toEqual(['a', 'a']);
});
