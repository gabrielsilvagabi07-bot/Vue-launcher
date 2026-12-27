export function withStatus (command: string): string {
	return `{ ${command}; } 2>&1; echo "[exit $?]"`;
}

/** The exit code from the last line of withStatus output, or null. */
export function parseExit (output: string): number | null {
	const match = /\[exit (\d+)\]\s*$/.exec(output);
	return match ? Number(match[1]) : null;
}

/** The last meaningful line of some output, for telling the user what went wrong. */
export function lastLine (output: string): string {
	const lines = output.split('\n').map((l) => l.trim()).filter((l) => l.length > 0 && !/^\[exit \d+\]$/.test(l));
	return lines.length ? lines[lines.length - 1].slice(0, 140) : '';
}

/** Commands that write `text` (ASCII only) to `path`, carried as base64 so nothing needs quoting, in
 *  pieces of at most ~4000 characters (the first piece creates the file, the rest append). Each piece
 *  is a multiple of 4 base64 characters, so each decodes on its own. */
export function writeFileCommands (path: string, text: string): string[] {
	const encoded = btoa(text);
	const pieces: string[] = [];
	for (let i = 0; i < encoded.length; i += 4000) pieces.push(encoded.slice(i, i + 4000));
	if (!pieces.length) pieces.push('');
	return pieces.map((piece, n) => `echo '${piece}' | base64 -d ${n === 0 ? '>' : '>>'} '${path}'`);
}

