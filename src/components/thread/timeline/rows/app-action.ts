// Matches pioneer_client::apps::split_message_action. Message text can name
// an installation but cannot supply a URL or a credential.
export function parseAppAction(text: string) {
    const trimmed = text.trimEnd();
    const split = trimmed.lastIndexOf('\n');
    const match = /^\[\[pioneer-app:([a-zA-Z0-9_-]{1,128}):([a-zA-Z0-9_-]{1,128})\]\]$/.exec(
        trimmed.slice(split + 1),
    );
    if (!match) return null;
    return {
        body: split < 0 ? '' : trimmed.slice(0, split).trimEnd(),
        workspace: match[1],
        app: match[2],
    };
}

export function allowedAppNavigation(url: string, base: string) {
    try {
        const target = new URL(url);
        const root = new URL(base);
        return (
            (root.protocol === 'https:' || root.protocol === 'http:') &&
            target.origin === root.origin &&
            !target.username && !target.password &&
            root.pathname.endsWith('/') &&
            target.pathname.startsWith(root.pathname)
        );
    } catch {
        return false;
    }
}
