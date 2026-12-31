import { allowedAppNavigation, parseAppAction } from './app-action';

it('recognizes only a final standalone app action', () => {
    expect(parseAppAction('Ready\n\n[[pioneer-app:w_1:x-y]]\n')).toEqual({
        body: 'Ready', workspace: 'w_1', app: 'x-y',
    });
    expect(parseAppAction('Example [[pioneer-app:w:a]]')).toBeNull();
    expect(parseAppAction('[[pioneer-app:w:a]]\nmore')).toBeNull();
    expect(parseAppAction('[[pioneer-app:w:../x]]')).toBeNull();
});

it('keeps navigation within the published app root', () => {
    const base = 'https://gateway.example/storage/app-views/a/';
    expect(allowedAppNavigation(base + 'index.html', base)).toBe(true);
    expect(allowedAppNavigation(base + '../other/', base)).toBe(false);
    expect(allowedAppNavigation('https://other.example/', base)).toBe(false);
    expect(allowedAppNavigation('file:///tmp/index.html', base)).toBe(false);
});
