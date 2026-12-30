import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
    AppState,
    NativeModules,
    Platform,
    Pressable,
    View,
    findNodeHandle,
    type ViewInstance,
} from 'react-native';
import { File } from 'expo-file-system';
import { nanoid } from 'nanoid';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { PioneerClientNativeError, pioneerClient } from '@/client';
import {
    artifactPresentationError,
    type MobileArtifactActionErrorCode,
} from '@/services/artifacts/mobile-action-state';
import { beginArtifactAction, dispatchArtifact } from '@/client/artifact-actions';
import { useThreadArtifacts } from '@/client/thread-artifacts';
import { useThreadCapabilities } from '@/client/thread-capabilities';
import type { HtmlPublication } from '@/client/generated/timeline_snapshot';
import { BodyText } from './status';
import { HtmlViewportContext } from '../html-viewport';
import { prepare, layoutMeasurement, type Palette, type ScrollRect } from './html-document';

// The key is the immutable publication identity, including its exact version.
// LegendList may recycle the containing component; the renderer below never is.
export function HtmlRow({
    publication,
    responseThreadId,
    viewable = true,
}: {
    publication: HtmlPublication;
    responseThreadId: string;
    viewable?: boolean;
}) {
    return (
        <HtmlInstance
            key={`${publication.artifact.artifact_id}:${publication.artifact.version_id}`}
            publication={publication}
            responseThreadId={responseThreadId}
            viewable={viewable}
        />
    );
}

function HtmlInstance({
    publication,
    responseThreadId,
    viewable,
}: {
    publication: HtmlPublication;
    responseThreadId: string;
    viewable: boolean;
}) {
    const { theme } = useUnistyles();
    const viewport = useContext(HtmlViewportContext);
    const surface = useRef<ViewInstance>(null);
    const [intersects, setIntersects] = useState(() => viewport === null);
    const { t } = useTranslation('artifacts');
    const [foreground, setForeground] = useState(AppState.currentState === 'active');
    useEffect(() => {
        const listener = AppState.addEventListener('change', (state) =>
            setForeground(state === 'active'),
        );
        return () => listener.remove();
    }, []);
    const artifacts = useThreadArtifacts(responseThreadId, true, publication.workspaceId);
    const capability = useThreadCapabilities(responseThreadId, true, publication.workspaceId);
    const permitted =
        capability?.request.kind !== 'failed' &&
        capability?.snapshot?.thread?.capabilities.can_read_artifacts === true;
    // The artifact panel is paginated. Absence from its first page is not an
    // authoritative deletion; the exact download and semantic descriptor are.
    const current = artifacts?.items.find(
        (summary) => summary.artifact.artifact_id === publication.artifact.artifact_id,
    );
    const available =
        publication.artifact.status === 'ready' &&
        (!current ||
            (current.artifact.status === 'ready' &&
                current.artifact.version_id === publication.artifact.version_id));
    const [document, setDocument] = useState<string | null>(null);
    const [failure, setFailure] = useState<MobileArtifactActionErrorCode | null>(null);
    const [height, setHeight] = useState(1);
    const visible = permitted && available && viewable && intersects;
    const shouldDownload = visible && foreground;
    // iOS snapshots the window for the app switcher after it resigns active.
    // Keep the visible document mounted while downloads and measurements pause.
    const showWebView = visible && (foreground || Platform.OS === 'ios');
    useEffect(() => {
        if (!viewport || !viewable || !foreground) return;
        let alive = true;
        let generation = 0;
        const unsubscribe = viewport.subscribe((top, viewportHeight) => {
            const current = ++generation;
            surface.current?.measureInWindow((_x, y, _width, measuredHeight) => {
                if (!alive || current !== generation) return;
                setIntersects(
                    viewportHeight > 0 &&
                        measuredHeight > 0 &&
                        y < top + viewportHeight &&
                        y + measuredHeight > top,
                );
            });
        });
        return () => {
            alive = false;
            unsubscribe();
        };
    }, [viewport, viewable, foreground, height, document]);
    const palette = useMemo(
        () => ({
            appearance: theme.appearance,
            background: theme.colors.background,
            foreground: theme.colors.text,
            muted: theme.colors.textMuted,
            border: theme.colors.border,
            accent: theme.colors.accent,
            'accent-foreground': theme.colors.accentForeground,
        }),
        [theme.appearance, theme.colors],
    );

    useEffect(() => {
        if (!shouldDownload || document !== null || failure) return;
        let cancelled = false;
        let identity: ReturnType<typeof beginArtifactAction> = null;
        const load = async () => {
            identity = beginArtifactAction(
                responseThreadId,
                publication.artifact.artifact_id,
                publication.artifact.version_id ?? null,
                'share',
            );
            if (!identity) throw new Error('HTML artifact action unavailable');
            const operation = `html-${nanoid()}`;
            // Shared Rust admission defers this action while all eight slots are busy.
            // Cleanup cancels the waiting identity before it can download or present.
            const result = await pioneerClient.artifactDownload({
                identity,
                operation_id: operation,
                thread_id: responseThreadId,
                workspace_id: publication.workspaceId,
                artifact_id: publication.artifact.artifact_id,
                version_id: publication.artifact.version_id,
            });
            // Rust resolves the configured remote Gateway, owns authentication,
            // checks the exact version, length and SHA, and returns a verified file.
            if (cancelled) return;
            if (
                result.operation_id !== operation ||
                result.artifact_id !== publication.artifact.artifact_id ||
                result.version_id !== publication.artifact.version_id ||
                result.sha256 !== publication.artifact.sha256 ||
                result.size_bytes !== publication.artifact.size_bytes
            ) {
                setFailure('integrity_failed');
                return;
            }
            let html: string;
            try {
                html = await new File(result.local_file_path).text();
            } catch {
                if (!cancelled) setFailure('viewer_failed');
                return;
            }
            if (cancelled) return;
            if (!dispatchArtifact({ kind: 'claim_presentation', identity })) {
                setFailure('cancelled');
                return;
            }
            dispatchArtifact({ kind: 'complete_presentation', identity, error: null });
            setDocument(html);
        };
        void load().catch((error: unknown) => {
            if (cancelled) return;
            const code = error instanceof PioneerClientNativeError ? error.code : null;
            setFailure(artifactPresentationError(code ?? 'download_failed'));
        });
        return () => {
            cancelled = true;
            if (identity) dispatchArtifact({ kind: 'cancel_action', identity });
        };
    }, [
        shouldDownload,
        document,
        failure,
        responseThreadId,
        publication.workspaceId,
        publication.artifact.artifact_id,
        publication.artifact.version_id,
        publication.artifact.sha256,
        publication.artifact.size_bytes,
    ]);
    if (
        !available ||
        capability?.request.kind === 'failed' ||
        (capability?.request.kind === 'ready' && !permitted) ||
        (document !== null && !permitted)
    )
        return <BodyText>{t('actionErrors.revoked_or_unavailable')}</BodyText>;
    return (
        <View
            ref={surface}
            collapsable={false}
            style={{ height: failure || document === null ? undefined : height, width: '100%' }}
        >
            {failure ? (
                <Pressable accessibilityRole="button" onPress={() => setFailure(null)}>
                    <BodyText>
                        {t(`actionErrors.${failure}`)} · {t('common:retry')}
                    </BodyText>
                </Pressable>
            ) : document === null ? (
                <BodyText>{t('loading')}</BodyText>
            ) : showWebView ? (
                <HtmlWebView
                    html={document}
                    palette={palette}
                    height={height}
                    onHeight={setHeight}
                    onFailure={() => setFailure('viewer_failed')}
                />
            ) : null}
        </View>
    );
}

// Each mount has its own generation. Late native callbacks from an evicted or
// recycled instance cannot affect its successor, even for the same publication.
function HtmlWebView({
    html,
    palette,
    height,
    onHeight,
    onFailure,
}: {
    html: string;
    palette: Palette;
    height: number;
    onHeight: (height: number) => void;
    onFailure: () => void;
}) {
    const webview = useRef<WebView<object>>(null);
    const host = useRef<ViewInstance>(null);
    const gestureTag = useRef<number | null>(null);
    const scrollRects = useRef<ScrollRect[]>([]);
    const [instance] = useState(() => nanoid());
    const [initialPalette] = useState(palette);
    const source = useMemo(
        () => ({ html: prepare(html, instance, initialPalette) }),
        [html, instance, initialPalette],
    );
    const live = useRef(true);
    const frame = useRef<number | null>(null);
    const pending = useRef<number | null>(null);
    const width = useRef(0);
    useLayoutEffect(() => {
        live.current = true;
        return () => {
            live.current = false;
            if (gestureTag.current !== null)
                NativeModules.PioneerHtmlLayout?.release(gestureTag.current, instance);
            if (frame.current !== null) cancelAnimationFrame(frame.current);
        };
    }, [instance]);
    useEffect(() => {
        webview.current?.injectJavaScript(
            `window.dispatchEvent(new CustomEvent('pioneer-theme',{detail:${JSON.stringify(palette)}}));true;`,
        );
    }, [palette]);
    const fail = () => {
        if (live.current) onFailure();
    };
    const onMessage = (event: WebViewMessageEvent) => {
        if (!live.current) return;
        const next = layoutMeasurement(
            event.nativeEvent.data,
            event.nativeEvent.url,
            instance,
            width.current,
        );
        if (next === null) return;
        scrollRects.current = next.scrollRects;
        if (gestureTag.current !== null)
            NativeModules.PioneerHtmlLayout.update(
                gestureTag.current,
                instance,
                width.current,
                next.scrollRects,
            );
        pending.current = next.height;
        if (frame.current !== null) return;
        frame.current = requestAnimationFrame(() => {
            frame.current = null;
            if (live.current && pending.current !== null) onHeight(pending.current);
        });
    };
    return (
        <View
            ref={host}
            collapsable={false}
            style={{ height, width: '100%' }}
            onLayout={(event) => {
                const nextWidth = event.nativeEvent.layout.width;
                if (Platform.OS === 'android' && gestureTag.current === null) {
                    const tag = findNodeHandle(host.current);
                    const layout = NativeModules.PioneerHtmlLayout;
                    if (tag == null || !layout) {
                        fail();
                        return;
                    }
                    gestureTag.current = tag;
                    void layout
                        .attach(tag, instance)
                        .then((attached: boolean) => {
                            if (!live.current) {
                                layout.release(tag, instance);
                                return;
                            }
                            if (!attached) {
                                fail();
                                return;
                            }
                            layout.update(tag, instance, width.current, scrollRects.current);
                        })
                        .catch(fail);
                }
                if (nextWidth !== width.current) {
                    width.current = nextWidth;
                    webview.current?.injectJavaScript(
                        "window.dispatchEvent(new Event('pioneer-measure'));true;",
                    );
                }
            }}
        >
            <WebView<object>
                ref={webview}
                source={source}
                style={{ height, backgroundColor: palette.background }}
                containerStyle={{ height }}
                originWhitelist={['*']}
                onShouldStartLoadWithRequest={(request) => request.url === 'about:blank'}
                onMessage={onMessage}
                onError={fail}
                onRenderProcessGone={fail}
                onContentProcessDidTerminate={fail}
                onLoadEnd={() =>
                    webview.current?.injectJavaScript(
                        `window.dispatchEvent(new CustomEvent('pioneer-theme',{detail:${JSON.stringify(palette)}}));window.dispatchEvent(new Event('pioneer-measure'));true;`,
                    )
                }
                scrollEnabled={false}
                nestedScrollEnabled={false}
                bounces={false}
                overScrollMode="never"
                automaticallyAdjustContentInsets={false}
                automaticallyAdjustsScrollIndicatorInsets={false}
                contentInsetAdjustmentBehavior="never"
                javaScriptEnabled
                javaScriptCanOpenWindowsAutomatically={false}
                setSupportMultipleWindows={false}
                allowFileAccess={false}
                allowFileAccessFromFileURLs={false}
                allowUniversalAccessFromFileURLs={false}
                sharedCookiesEnabled={false}
                thirdPartyCookiesEnabled={false}
                incognito
                cacheEnabled={false}
                geolocationEnabled={false}
                mediaCapturePermissionGrantType="deny"
                allowsLinkPreview={false}
                allowsBackForwardNavigationGestures={false}
                mediaPlaybackRequiresUserAction
                webviewDebuggingEnabled={false}
            />
        </View>
    );
}
