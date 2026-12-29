// Subtract occurrences, not just distinct messages. A repeated diagnostic
// should be visible even when both checkers emitted it at least once.
export const minus = (lines: string[], reference: string[]) => {
	const counts = new Map<string, number>();
	for (const line of reference) counts.set(line, (counts.get(line) ?? 0) + 1);
	return lines.filter(line => {
		const left = counts.get(line) ?? 0;
		if (!left) return true;
		counts.set(line, left - 1);
		return false;
	});
};
