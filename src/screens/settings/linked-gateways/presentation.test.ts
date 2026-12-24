import { describe, expect, test } from 'bun:test';
import { moveRoute, parseInvitation, routeKind } from './presentation';

describe('Gateway link presentation', () => {
    test('pasted invitations separate the code from the network destination', () => {
        expect(parseInvitation('pioneer://link/#ABCD-EFGH-JKLM/https://dev.example/', '')).toEqual({
            address: 'https://dev.example/',
            code: 'ABCD-EFGH-JKLM',
        });
        expect(parseInvitation(' 10.0.0.3:17878 ', 'AA23')).toEqual({
            address: '10.0.0.3:17878',
            code: 'AA23',
        });
    });
    test('classifies the destination host independently of its port and path', () => {
        expect(routeKind('https://edge.getpioneer.dev:443/base')).toBe('Pioneer Relay');
        expect(routeKind('build.dns.ts.net:17878')).toBe('Tailscale');
        expect(routeKind('100.127.2.3:123')).toBe('Tailscale');
        expect(routeKind('100.128.2.3:123')).toBe('direct');
        expect(routeKind('https://build.local')).toBe('local');
        expect(routeKind('https://10.0.0.5.example.net/')).toBe('direct');
        expect(routeKind('http://[fd00::12]:17878')).toBe('local');
    });
    test('reordering does not mutate the last confirmed route order', () => {
        const routes = ['a', 'b', 'c'];
        expect(moveRoute(routes, 0, 2)).toEqual(['b', 'c', 'a']);
        expect(moveRoute(routes, 2, 0)).toEqual(['c', 'a', 'b']);
        expect(moveRoute(routes, 0, -1)).toBe(routes);
        expect(routes).toEqual(['a', 'b', 'c']);
    });
});
