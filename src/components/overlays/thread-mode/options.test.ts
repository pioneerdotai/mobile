import { describe, expect, it } from '@jest/globals';

import { THREAD_MODE_OPTIONS } from './options';

describe('mobile thread mode options', () => {
    it('exposes Message, Agent, Chat, Image, Video and Speech in product order', () => {
        expect(THREAD_MODE_OPTIONS).toEqual([
            'Message',
            'Agent',
            'Chat',
            'Image',
            'Video',
            'Speech',
        ]);
    });
});
