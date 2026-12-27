export type Variant = 'new' | 'old';

const OLD_PERMISSIONS = ['READ_INSTALLED_APPS'];
const NEW_PERMISSIONS = OLD_PERMISSIONS;
/** A saved variant read from storage: anything but 'new' means the old request (keys made before S1 used it). */
export const variantOf = (v: unknown): Variant => (v === 'new' ? 'new' : 'old');

/** The JSON text of the register message. */
export function registerMessage (key: string, variant: Variant): string {
	const manifest: Record<string, unknown> = variant === 'new'
		? {manifestVersion: 1, permissions: NEW_PERMISSIONS}
		: {manifestVersion: 1, appVersion: '1.0', permissions: OLD_PERMISSIONS};
	const payload: Record<string, unknown> = {forcePairing: false, pairingType: 'PROMPT', manifest};
	if (key) payload['client-key'] = key;
	return JSON.stringify({type: 'register', id: 'register_0', payload});
}

/** Error for a socket the TV closed during register. `early` = it closed before sending any reply (the firmware's silent refusal). */
export interface CloseError extends Error {early?: boolean}

export function closedError (code: number | undefined, replied: boolean): CloseError {
	const e: CloseError = new Error('the TV closed the connection (code ' + (code === undefined ? '?' : code) + ', ' + (replied ? 'after a reply' : 'no reply') + ')');
	e.early = !replied;
	return e;
}

export const isEarlyClose = (e: unknown): boolean => !!(e && (e as CloseError).early);
