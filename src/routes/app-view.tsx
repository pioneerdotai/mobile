import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, NativeModules, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/js-stack';
import WebView from 'react-native-webview';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { nanoid } from 'nanoid';
import { pioneerClient } from '@/client';
import { CollapseButton } from '@/components/buttons/collapse';
import { Text } from '@/components/primitives/text';
import type { AppViewPublication } from '@/client/generated/plugin_shell_response';

const bootstrapPrefix = '/_pioneer/view-bootstrap/';

// A root base is reserved for dedicated origins. A prefixed base is the
// compatibility transport, where the wrapper and opaque frame remain required.
const viewGrant = (url: string | null | undefined, baseUrl: string | null | undefined) => {
    if (!url || !baseUrl) return null;
    try {
        // Proxies may decode paths more than once. Do not accept encoded dots,
        // separators or percent signs in a grant or a navigation path.
        const unsafePath = (value: string) => /%(?:2e|2f|5c|25)/i.test(value.split(/[?#]/, 1)[0]);
        if (unsafePath(baseUrl)) return null;
        const base = new URL(baseUrl);
        if (
            !['http:', 'https:'].includes(base.protocol) ||
            base.username || base.password || base.search || base.hash ||
            !base.pathname.endsWith('/') || /%(?:2f|5c)/i.test(base.pathname) ||
            !/^\/(?:[a-zA-Z0-9._~/-]|%[0-9a-fA-F]{2})*$/.test(base.pathname)
        ) return null;
        const direct = base.pathname === '/';
        const entry = new URL(url);
        if (direct && ((base.protocol !== 'https:' && !base.hostname.endsWith('.localhost')) ||
            !entry.pathname.startsWith(bootstrapPrefix) ||
            !/^[a-zA-Z0-9_-]{43}$/.test(entry.pathname.slice(bootstrapPrefix.length)) ||
            entry.search || entry.hash)) return null;
        const permits = (candidate: string) => {
            if (/[\\\u0000-\u0020\u007f]/.test(candidate) || unsafePath(candidate)) return false;
            try {
                const parsed = new URL(candidate);
                return (
                    !parsed.username && !parsed.password &&
                    parsed.origin === base.origin &&
                    parsed.pathname.startsWith(base.pathname) &&
                    (!direct || !parsed.pathname.startsWith(bootstrapPrefix) || parsed.href === entry.href) &&
                    !/%(?:2f|5c)/i.test(parsed.pathname)
                );
            } catch {
                return false;
            }
        };
        return permits(url) ? { permits, direct, origin: base.origin, frameSource: `${base.origin}${base.pathname}` } : null;
    } catch {
        return null;
    }
};

async function supportsIsolatedAppView() {
    if (Platform.OS === 'ios') return true;
    if (Platform.OS !== 'android') return false;
    try {
        return await NativeModules.PioneerAppView?.supportsIsolatedAppView() === true;
    } catch {
        return false;
    }
}

export default function AppViewScreen() {
    const { workspace, app } = useLocalSearchParams<{ workspace: string; app: string }>();
    const { t } = useTranslation('settings');
    const { theme } = useUnistyles();
    const webview = useRef<WebView<object>>(null);
    const routeToken = useMemo(() => nanoid(32), [workspace, app]);
    const [legacySession, setLegacySession] = useState<string | null>(null);
    const androidLegacy = legacySession === routeToken;
    // The sandboxed frame cannot read this nonce from its cross-origin parent.
    // ReactNativeWebView is available to subframes on some platforms, so native
    // must not trust an onMessage event without the parent document's nonce.
    const bridgeToken = useMemo(() => nanoid(32), [routeToken, androidLegacy]);
    const legacyBridgeScript = useMemo(() => `(()=>{if(window.top!==window||window.__pioneerAppViewBridge)return;window.__pioneerAppViewBridge=true;const token=${JSON.stringify(bridgeToken)};window.addEventListener('message',event=>{const frame=document.querySelector('iframe');if(!frame||event.source!==frame.contentWindow)return;const data=event.data;if(!data||typeof data!=='object'||typeof data.id!=='string'||!/^[a-zA-Z0-9-]{1,64}$/.test(data.id))return;if(data.type==='pioneer.view.close'&&Object.keys(data).length===2){window.ReactNativeWebView?.postMessage(JSON.stringify({token,type:data.type,id:data.id}));}else if(data.type==='pioneer.view.setPlacement'&&data.placement==='fullscreen'&&Object.keys(data).length===3){window.ReactNativeWebView?.postMessage(JSON.stringify({token,type:data.type,id:data.id,placement:data.placement}));}})})();true;`, [bridgeToken]);
    // The mobile palette is not the SDK's complete desktop Theme snapshot.
    // Do not publish an incompatible partial pioneer.theme message.
    const themeScript = useMemo(() => `(()=>{const p=${JSON.stringify({ appearance: theme.appearance, background: theme.colors.background })};const r=document.documentElement;if(!r)return;r.style.colorScheme=p.appearance;r.style.setProperty('--pioneer-background',p.background)})();true;`, [theme.appearance, theme.colors.background]);
    // Updates use load-time scripts on new documents. The mounted view already
    // has its storage profile before a later theme change reaches it.
    useEffect(() => { webview.current?.injectJavaScript(themeScript); }, [themeScript]);
    const [published, setPublished] = useState<{ key: string; view: AppViewPublication } | null>(null);
    const publication = published?.key === bridgeToken ? published.view : null;
    const [failed, setFailed] = useState(false);
    const documentChallenge = useRef<string | null>(null);
    const topLoadUrl = useRef<string | null>(null);
    const activeSession = useRef<{ key: string; isActive: () => boolean; release: () => void; fail: () => void } | null>(null);
    useEffect(() => {
        setFailed(false); setPublished(null);
        documentChallenge.current = null;
        topLoadUrl.current = null;
        let ticket: number | undefined;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let alive = true;
        const release = () => {
            if (!alive) return;
            alive = false;
            if (timer) clearTimeout(timer);
            if (ticket !== undefined) {
                const closingTicket = ticket;
                ticket = undefined;
                try { pioneerClient.pluginShell({ kind: 'app_view_close', ticket: closingTicket }); } catch { /* The native client may already be shutting down. */ }
            }
        };
        const fail = () => {
            if (!alive) return;
            release();
            setFailed(true);
        };
        const session = { key: bridgeToken, isActive: () => alive, release, fail };
        activeSession.current = session;
        const open = (allowDirect: boolean) => {
            try {
                ticket = pioneerClient.pluginShell({
                    kind: 'app_view_open', workspace_id: workspace, app_id: app,
                    ...(allowDirect ? { isolated_webview: true } : {}),
                }).view_ticket ?? undefined;
                if (ticket === undefined) throw new Error('app_view_unavailable');
                const poll = () => {
                    if (!alive || ticket === undefined) return;
                    try {
                        const next = pioneerClient.pluginShell({ kind: 'app_view_poll', ticket }).app_view ?? null;
                        if (!next) { fail(); return; }
                        const candidate = viewGrant(next.url, next.base_url);
                        if (candidate?.direct && !allowDirect) { fail(); return; }
                        setPublished({ key: bridgeToken, view: next });
                        if (next.state === 'failed' || next.state === 'denied' ||
                            (next.state === 'ready' && !candidate)) {
                            release();
                            return;
                        }
                        timer = setTimeout(poll, 500);
                    } catch { fail(); }
                };
                poll();
            } catch { fail(); }
        };
        if (Platform.OS === 'android' && !androidLegacy) {
            void supportsIsolatedAppView().then(supported => {
                if (alive) open(supported);
            });
        } else {
            open(Platform.OS === 'ios');
        }
        return () => {
            release();
            if (activeSession.current === session) activeSession.current = null;
        };
    }, [workspace, app, bridgeToken, androidLegacy]);
    const currentSession = () => activeSession.current?.key === bridgeToken && activeSession.current.isActive() ? activeSession.current : null;
    const fail = () => currentSession()?.fail();
    const close = () => { currentSession()?.release(); if (router.canGoBack()) router.back(); else router.replace('/'); };
    const url = publication?.state === 'ready' && !failed ? publication.url : null;
    const grant = viewGrant(url, publication?.base_url);
    const origin = grant?.direct ? grant.origin : null;
    const directBridgeScript = useMemo(() => `(()=>{
        const origin=${JSON.stringify(origin)};
        if(window.top!==window||location.origin!==origin||location.pathname.startsWith(${JSON.stringify(bootstrapPrefix)}))return;
        const key=Symbol.for('pioneer.view.document');
        const base=origin+'/';
        const token=${JSON.stringify(bridgeToken)};
        if(!document[key]){
            const doc=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
            Object.defineProperty(document,key,{value:doc});
            Object.defineProperty(window,'__pioneerAppBaseUrl',{value:base});
            let nativeChallenge, shellChallenge;
            const pending=[];
            const send=(message,deadline)=>{
                const remaining=Math.floor(deadline-performance.now());
                if(remaining<=0)return;
                if(nativeChallenge&&shellChallenge){
                    const expiresAt=Date.now()+remaining;
                    window.ReactNativeWebView?.postMessage(JSON.stringify({...message,nativeChallenge,shellChallenge,expiresAt}));
                }else if(pending.length<16){
                    pending.push({message,deadline});
                }
            };
            const flush=()=>{if(nativeChallenge&&shellChallenge)for(const {message,deadline} of pending.splice(0))send(message,deadline)};
            Object.defineProperty(document,Symbol.for('pioneer.view.bindNative'),{
                value:value=>{if(!nativeChallenge){nativeChallenge=value;flush()}},
            });
            const nativePending=Symbol.for('pioneer.view.pendingNativeBinding');
            if(document[nativePending]!==undefined){
                nativeChallenge=document[nativePending];
                delete document[nativePending];
            }
            Object.defineProperty(document,Symbol.for('pioneer.view.bindShell'),{
                value:value=>{if(!shellChallenge){shellChallenge=value;flush()}},
            });
            window.addEventListener('pagehide',()=>{
                nativeChallenge=undefined;
                shellChallenge=undefined;
                pending.length=0;
            });
            window.addEventListener('message',event=>{
                if(event.source!==window||event.origin!==origin)return;
                const data=event.data;
                if(!data||typeof data.id!=='string'||!/^[a-zA-Z0-9-]{1,64}$/.test(data.id))return;
                if(data.type==='pioneer.view.close'&&Object.keys(data).length===2){
                    send({token,doc,type:data.type,id:data.id},event.timeStamp+4000);
                }else if(data.type==='pioneer.view.setPlacement'&&data.placement==='fullscreen'&&Object.keys(data).length===3){
                    send({token,doc,type:data.type,id:data.id,placement:data.placement},event.timeStamp+4000);
                }
            });
        }
    })();true;`, [origin, bridgeToken]);
    const bridgeScript = origin ? directBridgeScript : legacyBridgeScript;
    const receiveViewMessage = (data: string, senderUrl?: string) => {
        if (typeof data !== 'string' || data.length > 1024 || !currentSession()) return;
        try {
            const message = JSON.parse(data);
            if (!message || typeof message !== 'object' || message.token !== bridgeToken) return;
            if (origin) {
                if (!senderUrl || new URL(senderUrl).origin !== origin ||
                    new URL(senderUrl).pathname.startsWith(bootstrapPrefix) ||
                    typeof message.doc !== 'string' || !/^[a-f0-9]{32}$/.test(message.doc) ||
                    !documentChallenge.current || message.shellChallenge !== documentChallenge.current ||
                    !Number.isSafeInteger(message.expiresAt) || message.expiresAt <= Date.now() ||
                    typeof message.nativeChallenge !== 'string' || !/^[a-f0-9]{32}$/.test(message.nativeChallenge)) return;
            }
            if (typeof message.id !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(message.id)) return;
            const fields = Object.keys(message).length - (origin ? 4 : 0);
            if (message.type === 'pioneer.view.close' && fields === 3) {
                close();
            } else if (message.type === 'pioneer.view.setPlacement' && message.placement === 'fullscreen' && fields === 4) {
                const result = JSON.stringify({ type: 'pioneer.view.result', id: message.id, placement: 'fullscreen' });
                webview.current?.injectJavaScript(origin
                    ? `if(location.origin===${JSON.stringify(origin)}&&document[Symbol.for('pioneer.view.document')]===${JSON.stringify(message.doc)})window.postMessage(${result},location.origin);true;`
                    : `document.querySelector('iframe')?.contentWindow.postMessage(${result}, '*');true;`);
            }
        } catch { /* Ignore malformed and untrusted messages. */ }
    };
    const androidProfile = Boolean(origin && Platform.OS === 'android');
    const source = useMemo(() => {
        if (origin && url) return { uri: url, headers: { 'X-Pioneer-App-View-Profile': 'isolated' } };
        const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        return { html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; frame-src ${escape(grant?.frameSource ?? "'none'")}"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;overflow:hidden}body{background:var(--pioneer-background)}iframe{display:block}</style></head><body><iframe title="${escape(t('apps.title'))}" src="${escape(url ?? '')}" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer"></iframe></body></html>`, baseUrl: 'about:blank' };
    }, [url, origin, grant?.frameSource, t]);
    return (
        <SafeAreaView edges={['bottom']} style={styles.root}><KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Stack.Screen options={{ headerShown: true, headerTransparent: false, title: publication?.title || t('apps.title'), headerLeft: () => <CollapseButton accessibilityLabel={t('apps.closeView')} onPressHandler={close} /> }} />
            {url && grant ? <WebView<object>
                key={bridgeToken}
                ref={webview}
                source={source}
                originWhitelist={['*']}
                injectedJavaScriptBeforeContentLoaded={bridgeScript}
                injectedJavaScript={`${bridgeScript}${themeScript}`}
                onLoadEnd={() => {
                    if (!origin && currentSession()) webview.current?.injectJavaScript(`${bridgeScript}${themeScript}`);
                }}
                style={styles.root}
                incognito={!androidProfile}
                useSharedProcessPool={!origin}
                cacheEnabled={false}
                allowFileAccess={false}
                allowFileAccessFromFileURLs={false}
                allowUniversalAccessFromFileURLs={false}
                sharedCookiesEnabled={false}
                thirdPartyCookiesEnabled={false}
                javaScriptEnabled
                domStorageEnabled
                javaScriptCanOpenWindowsAutomatically={false}
                setSupportMultipleWindows={false}
                allowsBackForwardNavigationGestures={false}
                automaticallyAdjustContentInsets={false}
                onShouldStartLoadWithRequest={(request) => Boolean(currentSession()) &&
                    ((!origin && request.url === 'about:blank') || grant.permits(request.url))}
                onLoadStart={(event) => {
                    if (!currentSession()) return;
                    const { url: page, loading } = event.nativeEvent;
                    topLoadUrl.current = page;
                    // The native direct-view adapter signals provisional start
                    // with loading=true and a committed document with loading=false.
                    if (!origin || loading) {
                        documentChallenge.current = null;
                    } else if (!documentChallenge.current && grant.permits(page) &&
                        !new URL(page).pathname.startsWith(bootstrapPrefix)) {
                        const challenge = nanoid(32);
                        documentChallenge.current = challenge;
                        webview.current?.injectJavaScript(`${bridgeScript}${themeScript}
                            document[Symbol.for('pioneer.view.bindShell')]?.(${JSON.stringify(challenge)});true;`);
                    }
                }}
                onMessage={(event) => receiveViewMessage(event.nativeEvent.data, event.nativeEvent.url)}
                onOpenWindow={() => undefined}
                onError={(event) => {
                    const session = currentSession();
                    if (!session) return;
                    if (androidProfile && event.nativeEvent.description === 'Isolated App View unavailable') {
                        session.release();
                        setPublished(null);
                        setLegacySession(routeToken);
                    } else {
                        fail();
                    }
                }}
                onHttpError={(event) => {
                    if (event.nativeEvent.url === url || (origin && event.nativeEvent.url === topLoadUrl.current)) fail();
                }}
                onContentProcessDidTerminate={fail}
                onRenderProcessGone={fail}
            /> : <Text style={styles.message}>{t(publication?.state === 'denied' ? 'apps.denied' : failed || publication?.state === 'failed' || (publication?.state === 'ready' && !grant) ? 'apps.failed' : publication?.state === 'loading' || !publication ? 'apps.loading' : 'apps.offline')}</Text>}
        </KeyboardAvoidingView></SafeAreaView>
    );
}
const styles = StyleSheet.create((theme) => ({ root: { flex: 1, backgroundColor: theme.colors.background }, message: { padding: theme.space(4), color: theme.colors.typography } }));
