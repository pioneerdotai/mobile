import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { leftHeaderButton, rightHeaderButton } from '@/components/navigation/header-buttons';
import { BackButton } from '@/components/buttons/back';
import { CreateButton } from '@/components/buttons/create';
import ThreadMembersScreen from '@/screens/thread-members';

const normalizeRouteParam = (value: string | string[] | undefined): string | null => {
    const raw = Array.isArray(value) ? value[0] : value;
    const normalized = raw?.trim();
    return normalized ? normalized : null;
};

const ThreadMembersRoute = () => {
    const params = useLocalSearchParams<{ threadId?: string | string[] }>();
    const threadId = normalizeRouteParam(params.threadId);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [canAddMember, setCanAddMember] = useState(false);
    const { t } = useTranslation('threads');

    const close = useCallback(() => {
        if (router.canGoBack()) router.back();
        else router.navigate('/');
    }, []);
    const openPicker = useCallback(() => setPickerOpen(true), []);
    const closePicker = useCallback(() => setPickerOpen(false), []);

    return (
        <>
            <Stack.Screen
                options={{
                    ...leftHeaderButton(<BackButton onPressHandler={close} />),
                    ...rightHeaderButton(
                        threadId && canAddMember ? (
                            <CreateButton
                                variant="primary"
                                accessibilityLabel={t('members.add')}
                                onPressHandler={openPicker}
                            />
                        ) : null,
                    ),
                }}
            />
            {threadId ? (
                <ThreadMembersScreen
                    threadId={threadId}
                    pickerOpen={pickerOpen}
                    onPickerClose={closePicker}
                    onCanAddMemberChange={setCanAddMember}
                />
            ) : null}
        </>
    );
};

export default ThreadMembersRoute;
