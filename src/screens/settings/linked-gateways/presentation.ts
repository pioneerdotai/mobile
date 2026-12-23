export function parseInvitation(value: string, code: string) {
    const match = /^pioneer:\/\/link\/#([A-Za-z2-9-]+)\/(https?:\/\/[^\s]+)$/.exec(value.trim());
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
