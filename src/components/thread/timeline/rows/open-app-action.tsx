import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native-unistyles';
import { pioneerClient } from '@/client/native';
import { Text } from '@/components/primitives/text';
import { MessageAction, MessageActions } from './message-actions';
import { allowedAppNavigation } from './app-action';

type Target = { workspace: string; app: string };
type View = { url: string; base: string } | 'loading' | 'failed';

export function OpenAppAction({ workspace, app }: Target) {
    const { t } = useTranslation('threads');
    const [open, setOpen] = useState(false);
    return (
        <MessageActions>
            <MessageAction onPress={() => setOpen(true)}>{t('appAction.open')}</MessageAction>
            {open && (
                <AppWindow workspace={workspace} app={app} close={() => setOpen(false)} />
            )}
        </MessageActions>
    );
}

function AppWindow({ workspace, app, close }: Target & { close: () => void }) {
    const { t } = useTranslation('threads');
    const [view, setView] = useState<View>('loading');
    const failed = view === 'failed';
    useEffect(() => {
        if (failed) return;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let ticket: number | null | undefined;
        try {
            ticket = pioneerClient.appView({
                kind: 'app_view_open', workspace_id: workspace, app_id: app, isolated_webview: true,
            }).view_ticket;
            if (ticket == null) throw new Error('app_view_unavailable');
            const id = ticket;
            const poll = () => {
                try {
                    const current = pioneerClient.appView({ kind: 'app_view_poll', ticket: id }).app_view;
                    if (current?.state === 'loading') {
                        timer = setTimeout(poll, 250);
                        return;
                    }
                    const url = current?.url;
                    const base = current?.base_url;
                    if (current?.state !== 'ready' || current.development || !url || !base ||
                        !allowedAppNavigation(url, base)) {
                        setView('failed');
                        return;
                    }
                    setView((previous) =>
                        typeof previous === 'object' && previous.url === url && previous.base === base
                            ? previous : { url, base },
                    );
                    timer = setTimeout(poll, 1000);
                } catch {
                    setView('failed');
                }
            };
            poll();
        } catch {
            setView('failed');
        }
        return () => {
            if (timer !== undefined) clearTimeout(timer);
            if (ticket != null) {
                try {
                    pioneerClient.appView({ kind: 'app_view_close', ticket });
                } catch {
                    // The old client epoch may already have retired this view.
                }
            }
        };
    }, [app, workspace, failed]);

    return (
        <Modal visible onRequestClose={close} presentationStyle="fullScreen">
            <SafeAreaView style={styles.window}>
                <MessageAction onPress={close}>{t('appAction.close')}</MessageAction>
                {view === 'loading' ? <ActivityIndicator /> : view === 'failed' ? (
                    <Text>{t('appAction.unavailable')}</Text>
                ) : (
                    <WebView
                        source={{ uri: view.url }}
                        incognito
                        cacheEnabled={false}
                        sharedCookiesEnabled={false}
                        thirdPartyCookiesEnabled={false}
                        allowFileAccess={false}
                        allowFileAccessFromFileURLs={false}
                        allowUniversalAccessFromFileURLs={false}
                        javaScriptCanOpenWindowsAutomatically={false}
                        onOpenWindow={() => {}}
                        originWhitelist={['*']}
                        onShouldStartLoadWithRequest={({ url }) => allowedAppNavigation(url, view.base)}
                        onError={() => setView('failed')}
                        renderError={() => <Text>{t('appAction.unavailable')}</Text>}
                    />
                )}
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create((theme) => ({
    window: { flex: 1, backgroundColor: theme.colors.background },
}));
