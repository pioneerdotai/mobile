export function parseInvitation(value: string, code: string) {
    const match = /^pioneer:\/\/link\/#([A-Za-z2-9–-]+)\/(https?:\/\/[^\s]+)$/.exec(value.trim());
    return match
        ? { code: match[1], address: match[2] }
        : { address: value.trim(), code: code.trim() };
}

export function moveRoute<T>(routes: T[], from: number, to: number) {
    if (from < 0 || from >= routes.length || to < 0 || to >= routes.length || from === to)
        return routes;
    const copy = routes.slice();
    const [selected] = copy.splice(from, 1);
    copy.splice(to, 0, selected);
    return copy;
}

export function routeKind(address: string) {
    let host: string;
    try {
        host = new URL(address.includes('://') ? address : 'http://' + address).hostname
            .toLowerCase()
            .replace(/\.$/, '')
            .replace(/^\[|\]$/g, '');
    } catch {
        return 'direct';
    }
    if (host.endsWith('.getpioneer.dev')) return 'Pioneer Relay';
    if (host.endsWith('.ts.net') || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+$/.test(host))
        return 'Tailscale';
    if (
        host.endsWith('.local') ||
        /^(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01])|169\.254)\.\d+\.\d+$/.test(host) ||
        /^(?:f[cd]..|fe[89ab].):/.test(host)
    )
        return 'local';
    return 'direct';
}
