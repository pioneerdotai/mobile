import { describe, expect, it } from '@jest/globals';
import { createInstance } from 'i18next';

import { supportedLanguages } from './constants';
import resources from './translations/resources.json';

const values = { local: 'Laptop', peer: 'Server', workspace: 'Team', selected: 2, total: 7 };
const variables = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();

describe('linked gateway translations', () => {
    it.each(supportedLanguages)('resolves every label in %s without fallback', async (lng) => {
        const i18n = createInstance();
        await i18n.init({ lng, resources, defaultNS: 'settings', fallbackLng: false });

        const source = resources.en.settings.links;
        const links: Record<string, string> = i18n.getResource(lng, 'settings', 'links');
        expect(Object.keys(links).sort()).toEqual(Object.keys(source).sort());
        for (const [key, original] of Object.entries(source)) {
            const template = links[key];
            expect(template.trim()).not.toBe('');
            expect(variables(template)).toEqual(variables(original));
            const translated = i18n.t(`links.${key}`, values);
            expect(translated).toBe(
                template.replace(/{{(\w+)}}/g, (_, name: keyof typeof values) =>
                    String(values[name]),
                ),
            );
        }
    });
});
