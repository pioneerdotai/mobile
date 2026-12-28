import { expect, jest, test } from '@jest/globals';

import { mobileClientBinding } from './mobile-client-binding';
import { dispatchSettings } from './settings';

jest.mock('expo-router', () => ({}));
jest.mock('./mobile-client-binding', () => ({
    mobileClientBinding: { dispatch: jest.fn(), drain: jest.fn() },
}));

test('device activation only refreshes sessions and the activation state', () => {
    dispatchSettings({ kind: 'create_device_activation' });

    expect(jest.mocked(mobileClientBinding.drain).mock.calls).toEqual([
        [{ kind: 'auth_sessions' }],
        [{ kind: 'device_activation' }],
    ]);
});
