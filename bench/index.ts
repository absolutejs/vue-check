#!/usr/bin/env bun
import { corpus } from './corpus';
const action = process.argv[2];
if (action === 'setup' || action === 'sweep') {
	await corpus(action, process.argv.slice(3));
} else {
	await import('./run');
}
