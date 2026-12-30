import React from 'react';
import { leftHeaderButton, rightHeaderButton } from '../navigation/header-buttons';
import type { LucideIcon } from 'lucide-react-native';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

const mockUseVariants = jest.fn();
const mockTheme = {
    colors: {
        background: '#0a0a0a',
        foreground: '#ffffff',
        muted: '#171717',
        blue: { 100: '#dbeafe', 500: '#3b82f6' },
        neutral: { 150: '#e5e5e5', 925: '#121212' },
        typography: '#ffffff',
        white: '#ffffff',
    },
    radius: { full: 999 },
    space: (value: number) => value * 4,
};
const mockIcon = (props: Record<string, unknown>) => React.createElement('Icon', props);
const mockPressable = (props: Record<string, unknown>) =>
    React.createElement('Pressable', props, props.children as React.ReactNode);
const mockBox = (props: Record<string, unknown>) =>
    React.createElement('Box', props, props.children as React.ReactNode);
const mockSpinner = (props: Record<string, unknown>) => React.createElement('Spinner', props);

jest.mock('react-native-unistyles', () => ({
    StyleSheet: {
        create: () => ({
            container: {},
            unavailable: () => ({}),
            useVariants: mockUseVariants,
        }),
    },
    useUnistyles: () => ({ theme: mockTheme }),
}));

jest.mock('@/components/primitives/pressable', () => ({ Pressable: mockPressable }));
jest.mock('@/components/primitives/box', () => ({ Box: mockBox }));
jest.mock('@/components/feedback/spinner', () => ({ __esModule: true, default: mockSpinner }));

const { BaseIconButton } =
    jest.requireActual<typeof import('./base-icon-button')>('./base-icon-button');

describe('BaseIconButton', () => {
    let tree: ReactTestRenderer | null = null;

    beforeEach(() => {
        mockUseVariants.mockClear();
    });

    afterEach(() => {
        act(() => tree?.unmount());
        tree = null;
    });

    it.each(['left', 'right'])('uses a native control for each %s header action', (side) => {
        const press = jest.fn();
        const button = (label: string) => (
            <BaseIconButton
                Icon={mockIcon as unknown as LucideIcon}
                accessibilityLabel={label}
                onPressHandler={() => press(label)}
            />
        );
        const items =
            side === 'left'
                ? leftHeaderButton(button('Collapse')).unstable_headerLeftItems()
                : rightHeaderButton(
                      <>
                          {button('Call')}
                          {button('Actions')}
                      </>,
                  ).unstable_headerRightItems();
        act(() => {
            tree = renderer.create(items[0].element);
        });
        const controls = tree!.root.findAll(
            (node) => String(node.type) === 'RNGestureHandlerButton',
        );
        const labels = side === 'left' ? ['Collapse'] : ['Call', 'Actions'];
        expect(controls.map((control) => control.props.accessibilityLabel)).toEqual(labels);
        for (const control of controls) {
            act(() => {
                const event = { nativeEvent: { x: 22, y: 22 } };
                control.props.onLayout({ nativeEvent: { layout: { width: 44, height: 44 } } });
                control.props.onButtonPressIn(event);
                control.props.onButtonPressOut(event);
                control.props.onButtonPress(event);
            });
        }
        expect(press.mock.calls).toEqual(labels.map((label) => [label]));
    });

    it('passes the themed foreground through the Lucide color prop', () => {
        act(() => {
            tree = renderer.create(
                <BaseIconButton
                    Icon={mockIcon as unknown as LucideIcon}
                    accessibilityLabel="Back"
                    onPressHandler={jest.fn()}
                    variant="secondary"
                />,
            );
        });

        expect(mockUseVariants).toHaveBeenCalledWith({ variant: 'secondary' });
        expect(tree!.root.findByType(mockIcon).props.color).toBe(mockTheme.colors.typography);
        expect(tree!.root.findByType(mockPressable).props.accessibilityLabel).toBe('Back');
    });

    it('uses the inverse themed color for the primary variant', () => {
        act(() => {
            tree = renderer.create(
                <BaseIconButton
                    Icon={mockIcon as unknown as LucideIcon}
                    onPressHandler={jest.fn()}
                    variant="primary"
                />,
            );
        });

        expect(mockUseVariants).toHaveBeenCalledWith({ variant: 'primary' });
        expect(tree!.root.findByType(mockIcon).props.color).toBe(mockTheme.colors.background);
    });

    it('owns the loading and disabled presentation for confirm actions', () => {
        act(() => {
            tree = renderer.create(
                <BaseIconButton
                    Icon={mockIcon as unknown as LucideIcon}
                    loading
                    onPressHandler={jest.fn()}
                    variant="confirm"
                />,
            );
        });

        const pressable = tree!.root.findByType(mockPressable);
        expect(pressable.props.disabled).toBe(true);
        expect(pressable.props.accessibilityState).toEqual({ disabled: true, busy: true });
        expect(tree!.root.findByType(mockSpinner).props.color).toBe(mockTheme.colors.white);
        expect(tree!.root.findAllByType(mockIcon)).toHaveLength(0);
    });
});
