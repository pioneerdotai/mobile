import {
    BottomSheetModal,
    BottomSheetScrollView,
    type BottomSheetScrollViewMethods,
    BottomSheetTextInput,
} from '@gorhom/bottom-sheet';
import * as Clipboard from 'expo-clipboard';
import { router, useNavigation } from 'expo-router';
import {
    ArrowLeftRight,
    Check,
    ChevronRight,
    Copy,
    Ellipsis,
    Globe,
    GripVertical,
    KeyRound,
    Laptop,
    Link2,
    Server,
    Terminal,
    WifiOff,
} from 'lucide-react-native';
import { usePreventRemove } from 'expo-router/react-navigation';
import {
    type PropsWithChildren,
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { Keyboard, PanResponder, Platform, View } from 'react-native';
import { ScrollViewMarker } from 'react-native-screens/experimental';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { leftHeaderButton, rightHeaderButton } from '@/components/navigation/header-buttons';
import type {
    Link,
    Machine,
    Reply,
    Route,
    Status,
} from '@/client/generated/gateway_links_publication';
import { BackButton } from '@/components/buttons/back';
import { Button } from '@/components/buttons/base';
import { CreateButton } from '@/components/buttons/create';
import { Input, type InputProps } from '@/components/forms/input';
import Spinner from '@/components/feedback/spinner';
import { Backdrop } from '@/components/overlays/components/backdrop';
import { Handle } from '@/components/overlays/components/handle';
import { Pressable } from '@/components/primitives/pressable';
import { ScrollView } from '@/components/primitives/scrollview';
import { Text } from '@/components/primitives/text';
import { useAdministrationCapabilities } from '@/hooks/use-administration-capabilities';
import { screenScrollEdgeEffects } from '@/hooks/use-screen';
import { useGatewayStore } from '@/stores/gateway';
import { styles as s } from './styles';
import { useLinks } from './use-links';
import { ResourceAccess, useAccess, type AccessScreen } from './access';
import { moveRoute, parseInvitation, routeKind } from './presentation';

type Step =
    | 'actions'
    | 'invite'
    | 'form'
    | 'trust'
    | 'confirm'
    | 'done'
    | 'route'
    | 'check'
    | 'pause'
    | 'remove'
    | 'unlink';
type Purpose = 'pair' | 'edit' | 'add' | 'test';
type Invitation = Extract<Reply, { kind: 'invitation' }>;
const display = (route: Route) =>
    route.ssh ? route.ssh.server + ':' + route.ssh.port + ' → ' + route.address : route.address;
const formatDate = (time: number) => new Date(time * 1000).toLocaleString();
const blank = {
    address: '',
    server: '',
    port: '22',
    key: '',
    code: '',
    ssh: false,
    fingerprint: '',
};

function Draggable({
    index,
    route,
    kind,
    onMove,
}: {
    index: number;
    route: Route;
    kind: string;
    onMove: (from: number, offset: number) => void;
}) {
    const { theme } = useUnistyles();
    const [offset, setOffset] = useState(0);
    const height = theme.space(16);
    const pan = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => true,
                onMoveShouldSetPanResponder: () => true,
                onPanResponderMove: (_, g) => setOffset(g.dy),
                onPanResponderRelease: (_, g) => {
                    setOffset(0);
                    onMove(index, Math.round(g.dy / height));
                },
                onPanResponderTerminate: () => setOffset(0),
            }),
        [index, height, onMove],
    );
    return (
        <View
            {...pan.panHandlers}
            style={[s.drag, offset !== 0 && s.dragActive, { transform: [{ translateY: offset }] }]}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={display(route)}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) =>
                onMove(index, e.nativeEvent.actionName === 'increment' ? 1 : -1)
            }
        >
            <GripVertical size={theme.space(5)} color={theme.colors.typography} />
            <View style={s.grow}>
                <Text numberOfLines={1}>{display(route)}</Text>
                <Text style={s.small}>{kind}</Text>
            </View>
            <Text style={s.small}>{String(index + 1).padStart(2, '0')}</Text>
        </View>
    );
}

function SheetInput(props: InputProps) {
    const { theme } = useUnistyles();
    return (
        <Input
            inputComponent={BottomSheetTextInput}
            placeholderTextColor={theme.colors.neutral[400]}
            returnKeyType="done"
            keyboardType="ascii-capable"
            {...props}
        />
    );
}

export default function LinkedGateways() {
    const id = useGatewayStore((state) => state.registry.active_gateway_id);
    const auth = useAdministrationCapabilities().capabilitySnapshot;
    const allowed = Boolean(auth?.global?.can_manage_gateway_settings);
    return (
        <GatewayLinks
            key={String(id) + '-' + String(auth?.principal_id) + '-' + String(allowed)}
            allowed={allowed}
        />
    );
}

function useLinkSheet(step: Step | undefined) {
    const sheet = useRef<BottomSheetModal>(null);
    const scroll = useRef<BottomSheetScrollViewMethods>(null);
    const bottomFieldFocused = useRef(false);
    const focusTop = () => scroll.current?.scrollTo({ y: 0 });
    const focusBottom = () => {
        bottomFieldFocused.current = true;
        if (Keyboard.isVisible()) scroll.current?.scrollToEnd();
    };
    const blurBottom = () => {
        bottomFieldFocused.current = false;
    };
    const close = () => sheet.current?.dismiss();
    useEffect(() => {
        if (step !== 'form') return;
        const subscription = Keyboard.addListener('keyboardDidShow', () => {
            if (bottomFieldFocused.current) scroll.current?.scrollToEnd();
        });
        return () => {
            bottomFieldFocused.current = false;
            subscription.remove();
        };
    }, [step]);
    const presented = step !== undefined;
    useEffect(() => {
        // Dismissing a sheet before its first presentation blocks portal rendering.
        if (presented) sheet.current?.present();
    }, [presented]);
    return { sheet, scroll, focusTop, focusBottom, blurBottom, close };
}

// Each page owns a new scroll view. The stack only configures the one present
// when the controller attaches, so the marker must share the page's lifetime.
function GatewayPage({ children }: PropsWithChildren) {
    const content = <ScrollView contentContainerStyle={s.page}>{children}</ScrollView>;
    return Platform.OS === 'ios' ? (
        <ScrollViewMarker style={s.shell} scrollEdgeEffects={screenScrollEdgeEffects}>
            {content}
        </ScrollViewMarker>
    ) : (
        <View style={s.shell}>{content}</View>
    );
}

function GatewayLinks({ allowed }: { allowed: boolean }) {
    const { theme, rt } = useUnistyles();
    const { t } = useTranslation('settings');
    const label = (key: string, args?: Record<string, string | number>) =>
        t(('links.' + key) as 'links.title', args ?? {});
    const navigation = useNavigation();
    const [selected, setSelected] = useState<string>();
    const [step, setStep] = useState<Step>();
    const { sheet, scroll, focusTop, focusBottom, blurBottom, close } = useLinkSheet(step);
    const [purpose, setPurpose] = useState<Purpose>('pair');
    const [form, setForm] = useState(blank);
    const [invitation, setInvitation] = useState<Invitation>();
    const [peer, setPeer] = useState<Machine>();
    const [index, setIndex] = useState(0);
    const [order, setOrder] = useState<Route[]>([]);
    const [route, setRoute] = useState<Route>();
    const [copied, setCopied] = useState(false);
    const [chooser, setChooser] = useState<'key' | 'saved'>();
    const [now, setNow] = useState(() => Date.now());
    const [accessScreen, setAccessScreen] = useState<AccessScreen>();
    const { overview, saved, busy, error, send, reset, setError } = useLinks(
        allowed,
        !step && !accessScreen && !order.length,
    );
    const link = overview?.links.find((l) => l.peer.id === selected);
    const access = useAccess(link, send, busy);
    const { title: accessTitle, back: accessBack } = access.navigation(accessScreen, label);
    const active = link?.routes[index];
    const color = theme.colors.typography;
    const size = theme.space(5);
    const left = Math.max(0, (invitation?.expires ?? 0) - Math.floor(now / 1000));
    const problem = error
        ? label(error === 'ssh' ? 'ssh_error' : error === 'paused' ? 'peer_paused' : error)
        : '';
    const update = (value: Partial<typeof blank>) => {
        setForm((f) => ({ ...f, ...value }));
        setError(undefined);
    };
    const dismiss = useCallback(() => {
        reset();
        setStep(undefined);
        setForm(blank);
        setPeer(undefined);
        setInvitation(undefined);
        setRoute(undefined);
        setChooser(undefined);
        setCopied(false);
        setOrder([]);
    }, [reset]);
    const open = useCallback(
        (next: Step) => {
            setStep(next);
            setError(undefined);
        },
        [setError],
    );
    const start = useCallback(() => open('actions'), [open]);
    const back = useCallback(() => {
        if (order.length) setOrder([]);
        else if (accessScreen) setAccessScreen(accessBack);
        else if (link) setSelected(undefined);
        else return router.back();
        setError(undefined);
    }, [accessScreen, accessBack, link, setError, order.length]);
    usePreventRemove(!!link && !step, back);
    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: accessTitle ?? (link ? t('links.details') : t('links.title')),
            ...leftHeaderButton(<BackButton onPressHandler={back} />),
            ...rightHeaderButton(
                !link && allowed ? (
                    <CreateButton
                        variant="primary"
                        accessibilityLabel={t('links.link')}
                        onPressHandler={start}
                    />
                ) : null,
            ),
        });
    }, [navigation, t, start, allowed, link, accessTitle, back]);
    useEffect(() => {
        if (step !== 'invite') return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [step]);
    const invite = () => {
        if (!step) open('invite');
        else setStep('invite');
        setCopied(false);
        setInvitation(undefined);
        send({ action: 'invite' }, (r) => {
            if (r.kind === 'invitation') {
                setNow(Date.now());
                setInvitation(r);
            }
        });
    };
    const begin = (p: Purpose) => {
        setPurpose(p);
        const current = p === 'edit' ? active : undefined;
        setForm({
            ...blank,
            ssh: !!current?.ssh,
            address: current?.address ?? '',
            key: current?.ssh?.key ?? overview?.ssh_keys[0] ?? '',
            server: current?.ssh?.server ?? '',
            port: String(current?.ssh?.port ?? 22),
        });
        if (!step) open('form');
        else setStep('form');
    };
    const submit = (trusted = false) => {
        Keyboard.dismiss();
        const { code, address } = parseInvitation(form.address, form.code);
        if (purpose === 'pair' && code.replace(/[-– ]/g, '').length !== 12) {
            setError('invalid_code');
            return;
        }
        const server = form.server.trim(),
            port = Number(form.port);
        if (form.ssh && !trusted) {
            if (!Number.isInteger(port) || port < 1 || port > 65535 || !server || !form.key) {
                setError('ssh');
                return;
            }
            send({ action: 'fingerprint', server, port }, (r) => {
                if (r.kind === 'fingerprint') {
                    update({ fingerprint: r.fingerprint });
                    setStep('trust');
                }
            });
            return;
        }
        const candidate: Route = {
            address,
            ssh: form.ssh ? { server, port, key: form.key, fingerprint: form.fingerprint } : null,
        };
        update({ address, code });
        setRoute(candidate);
        setStep('form');
        if (purpose === 'pair') {
            send({ action: 'preview', code, route: candidate }, (r) => {
                if (r.kind === 'preview') {
                    setPeer(r.peer);
                    setStep('confirm');
                }
            });
        } else if (link)
            send({ action: 'check', route: candidate, revision: link.revision }, () =>
                setStep('check'),
            );
    };
    const save = (routes: Route[]) => {
        if (link)
            send(
                { action: 'routes', revision: link.revision, routes },
                order.length ? () => setOrder([]) : close,
            );
    };
    const move = useCallback(
        (from: number, offset: number) =>
            setOrder((rows) =>
                moveRoute(rows, from, Math.max(0, Math.min(rows.length - 1, from + offset))),
            ),
        [],
    );
    const icon = (machine: Machine) =>
        machine.os === 'linux' ? (
            <Server color={color} size={size} />
        ) : (
            <Laptop color={color} size={size} />
        );
    const copy = (value: string) =>
        void Clipboard.setStringAsync(value).then(
            () => setCopied(true),
            () => setError('storage'),
        );
    const copyButton = (value: string) => (
        <Pressable style={s.press} accessibilityLabel={label('copy')} onPress={() => copy(value)}>
            <Copy size={size} color={color} />
        </Pressable>
    );
    const status = (value: Status) => (
        <View style={s.horizontal}>
            <View
                style={[
                    s.dot,
                    {
                        backgroundColor:
                            value === 'online'
                                ? theme.colors.lime[500]
                                : value === 'paused'
                                  ? theme.colors.neutral[500]
                                  : value === 'connecting'
                                    ? theme.colors.warningText
                                    : theme.colors.dangerText,
                    },
                ]}
            />
            <Text style={s.small}>{label(value)}</Text>
        </View>
    );
    const action = (key: string, onPress: () => void, danger = false) => (
        <Pressable
            accessibilityRole="button"
            style={danger ? s.plainButton : s.mutedButton}
            onPress={onPress}
        >
            <Text style={[s.action, danger && s.danger]}>{label(key)}</Text>
        </Pressable>
    );
    const primary = (key: string, onPress: () => void, danger = false) => (
        <Button
            title={label(key)}
            onPress={onPress}
            containerStyle={danger ? { backgroundColor: theme.colors.dangerText } : undefined}
            textStyle={danger ? { color: theme.colors.white } : undefined}
        />
    );
    const heading = (key: string) => <Text style={s.title}>{label(key)}</Text>;
    const info = (key: string, value: string, canCopy = false) => (
        <View
            style={[s.row, (key === 'id' || key === 'direction' || key === 'seen') && s.rowDivider]}
        >
            <Text style={s.note}>{label(key)}</Text>
            <Text style={[s.grow, { textAlign: 'right' }]} selectable>
                {canCopy && value.length > 18 ? value.slice(0, 11) + '…' + value.slice(-4) : value}
            </Text>
            {canCopy ? copyButton(value) : null}
        </View>
    );
    const routeLabel = (r: Route) => {
        if (r.ssh) return 'SSH';
        const kind = routeKind(r.address);
        return kind === 'direct' || kind === 'local' ? label(kind) : kind;
    };
    const routeAddress = (r: Route) =>
        r.ssh?.server ?? r.address.replace(/^https?:\/\//i, '').replace(/\/$/, '');
    const row = (l: Link, i: number) => (
        <Pressable
            accessibilityRole="button"
            key={l.revision}
            style={[s.row, i > 0 && s.rowDivider]}
            onPress={() => setSelected(l.peer.id)}
        >
            {icon(l.peer)}
            <View style={s.grow}>
                <Text style={s.label}>{l.peer.name}</Text>
                {l.routes.length ? (
                    <Text style={s.small} numberOfLines={1}>
                        {routeAddress(l.routes[l.active_route ?? 0] ?? l.routes[0])}
                    </Text>
                ) : null}
            </View>
            {status(l.status)}
            <ChevronRight color={color} size={size} />
        </Pressable>
    );
    function list() {
        if (!overview)
            return error ? null : (
                <View style={s.center}>
                    <Spinner size={size} color={color} />
                </View>
            );
        return (
            <>
                <View style={s.section}>
                    <View style={s.card}>
                        <View style={s.row}>
                            {icon(overview.local)}
                            <View style={s.grow}>
                                <Text fontWeight="medium">{overview.local.name}</Text>
                                <Text style={s.note}>{label('here')}</Text>
                            </View>
                        </View>
                    </View>
                </View>
                {overview.links.length ? (
                    <View style={s.section}>
                        <View style={s.card}>{overview.links.map(row)}</View>
                        <Text style={s.note}>{label('choose_gateway')}</Text>
                    </View>
                ) : (
                    <View style={s.center}>
                        <Link2 color={color} size={theme.space(8)} />
                        {heading('empty')}
                        <Text style={s.note}>{label('empty_hint')}</Text>
                    </View>
                )}
                {!overview.links.length ? (
                    <View style={s.section}>
                        {primary('link', () => begin('pair'))}
                        {action('invite', invite)}
                    </View>
                ) : null}
            </>
        );
    }
    function detail(l: Link) {
        const revoked = l.status === 'revoked';
        return (
            <>
                <View style={s.card}>
                    <View style={s.row}>
                        <View style={s.disc}>{icon(l.peer)}</View>
                        <View style={s.grow}>
                            <Text style={s.title}>{l.peer.name}</Text>
                            {status(l.status)}
                        </View>
                    </View>
                    {info('id', l.peer.id, true)}
                    {info(
                        'direction',
                        l.status === 'online'
                            ? label(l.active_route == null ? 'incoming' : 'outgoing')
                            : '—',
                    )}
                    {l.last_seen && l.status !== 'online'
                        ? info('seen', formatDate(l.last_seen))
                        : null}
                </View>
                {!revoked ? (
                    <>
                        <View style={s.card}>
                            <Pressable
                                accessibilityRole="button"
                                style={[s.row, s.insetRow]}
                                disabled={busy || order.length > 0 || access.pending.length > 0}
                                onPress={() => {
                                    setAccessScreen('home');
                                    access.reload();
                                }}
                            >
                                <View style={s.grow}>
                                    <Text fontWeight="medium">{label('access')}</Text>
                                    <Text style={s.small}>{label('access_caption')}</Text>
                                </View>
                                <ChevronRight size={size} color={color} />
                            </Pressable>
                        </View>
                        <View style={s.section}>
                            <View style={s.space}>
                                <Text fontWeight="semibold">{label('routes')}</Text>
                                {l.routes.length > 1 ? (
                                    <Pressable
                                        style={s.press}
                                        accessibilityRole="button"
                                        disabled={busy}
                                        onPress={() =>
                                            order.length ? save(order) : setOrder(l.routes)
                                        }
                                    >
                                        <Text style={s.action}>
                                            {label(order.length ? 'save' : 'order')}
                                        </Text>
                                    </Pressable>
                                ) : null}
                            </View>
                            <View style={s.card}>
                                {order.length ? (
                                    order.map((r, i) => (
                                        <Draggable
                                            key={display(r)}
                                            index={i}
                                            route={r}
                                            kind={routeLabel(r)}
                                            onMove={move}
                                        />
                                    ))
                                ) : l.routes.length ? (
                                    l.routes.map((r, i) => {
                                        const state =
                                            l.active_route === i
                                                ? 'active'
                                                : l.route_states?.[i] === 'checking'
                                                  ? 'checking_route'
                                                  : l.route_states?.[i] === 'unavailable'
                                                    ? 'route_unavailable'
                                                    : undefined;
                                        return (
                                            <Pressable
                                                accessibilityRole="button"
                                                key={i}
                                                style={[s.row, i > 0 && s.rowDivider]}
                                                onPress={() => {
                                                    setIndex(i);
                                                    open('route');
                                                }}
                                            >
                                                {r.ssh ? (
                                                    <Terminal color={color} size={size} />
                                                ) : (
                                                    <Globe color={color} size={size} />
                                                )}
                                                <View style={s.grow}>
                                                    <Text style={s.label}>{routeAddress(r)}</Text>
                                                    <Text style={s.small}>
                                                        {[routeLabel(r), state && label(state)]
                                                            .filter(Boolean)
                                                            .join('  ·  ')}
                                                    </Text>
                                                </View>
                                                <Ellipsis color={color} size={size} />
                                            </Pressable>
                                        );
                                    })
                                ) : (
                                    <View style={s.row}>
                                        <ArrowLeftRight color={color} size={size} />
                                        <Text style={[s.note, s.grow]}>{label('reverse')}</Text>
                                    </View>
                                )}
                            </View>
                            {!order.length ? action('add_route', () => begin('add')) : null}
                            {order.length || l.routes.length > 1 ? (
                                <Text style={s.note}>
                                    {label(order.length ? 'drag' : 'routes_hint')}
                                </Text>
                            ) : null}
                        </View>
                        {l.status === 'offline' ? (
                            <View style={s.section}>
                                <View style={s.row}>
                                    <WifiOff color={color} size={size} />
                                    <Text style={[s.note, s.grow]}>
                                        {label(
                                            l.error === 'ssh'
                                                ? 'ssh_error'
                                                : (l.error ?? 'unreachable'),
                                        )}
                                    </Text>
                                </View>
                                {action('retry', () =>
                                    send({ action: 'retry', revision: l.revision }),
                                )}
                            </View>
                        ) : null}
                        {l.status === 'paused' && !l.paused ? (
                            <Text style={s.note}>{label('peer_paused')}</Text>
                        ) : (
                            action(l.paused ? 'resume' : 'pause', () =>
                                l.paused
                                    ? send({ action: 'pause', revision: l.revision, paused: false })
                                    : open('pause'),
                            )
                        )}
                    </>
                ) : null}
                {action(revoked ? 'remove' : 'unlink', () => open('unlink'), true)}
            </>
        );
    }
    function fields() {
        return (
            <>
                {heading(
                    purpose === 'pair' ? 'link' : purpose === 'add' ? 'add_route' : 'edit_route',
                )}
                <View style={s.segment}>
                    {[false, true].map((ssh) => (
                        <Pressable
                            key={String(ssh)}
                            style={[s.tab, form.ssh === ssh && s.activeTab]}
                            onPress={() => {
                                if (form.ssh !== ssh)
                                    update({
                                        ssh,
                                        address: ssh ? '127.0.0.1:17878' : '',
                                        fingerprint: '',
                                    });
                                setChooser(undefined);
                            }}
                        >
                            <Text style={s.label}>{ssh ? 'SSH' : label('address')}</Text>
                        </Pressable>
                    ))}
                </View>
                {form.ssh ? (
                    <>
                        <View style={s.horizontal}>
                            <View style={s.grow}>
                                <SheetInput
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    label={label('ssh_server')}
                                    onFocus={focusTop}
                                    value={form.server}
                                    placeholder="user@server"
                                    onChangeText={(server) => update({ server })}
                                />
                            </View>
                            <View style={s.port}>
                                <SheetInput
                                    label={label('port')}
                                    keyboardType="number-pad"
                                    onFocus={focusTop}
                                    value={form.port}
                                    onChangeText={(port) => update({ port })}
                                />
                            </View>
                        </View>
                        <Pressable
                            style={s.row}
                            onPress={() => setChooser(chooser === 'key' ? undefined : 'key')}
                        >
                            <KeyRound size={size} color={color} />
                            <View style={s.grow}>
                                <Text style={s.label}>{label('key')}</Text>
                                <Text style={s.note}>{form.key || label('no_key')}</Text>
                            </View>
                            <ChevronRight color={color} size={size} />
                        </Pressable>
                        {chooser === 'key'
                            ? overview?.ssh_keys.map((key) => (
                                  <Pressable
                                      key={key}
                                      style={s.row}
                                      onPress={() => {
                                          update({ key });
                                          setChooser(undefined);
                                      }}
                                  >
                                      <Text>{key}</Text>
                                  </Pressable>
                              ))
                            : null}
                    </>
                ) : null}
                <SheetInput
                    label={label(form.ssh ? 'destination' : 'enter')}
                    onFocus={focusBottom}
                    onBlur={blurBottom}
                    keyboardType="url"
                    value={form.address}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="https://…"
                    onChangeText={(value) => update(parseInvitation(value, form.code))}
                />
                {!form.ssh && saved.length
                    ? action('saved', () => setChooser(chooser === 'saved' ? undefined : 'saved'))
                    : null}
                {chooser === 'saved'
                    ? saved.map((item, i) => (
                          <Pressable
                              key={i}
                              style={s.row}
                              onPress={() => {
                                  update({ address: item.address });
                                  setChooser(undefined);
                              }}
                          >
                              <Server color={color} size={size} />
                              <View style={s.grow}>
                                  <Text style={s.label}>{item.name}</Text>
                                  <Text style={s.note}>{item.address}</Text>
                              </View>
                          </Pressable>
                      ))
                    : null}
                {!form.ssh ? <Text style={s.note}>{label('url_hint')}</Text> : null}
                {purpose === 'pair' ? (
                    <SheetInput
                        label={label('code')}
                        onFocus={focusBottom}
                        onBlur={blurBottom}
                        value={form.code}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        placeholder="XXXX–XXXX–XXXX"
                        onChangeText={(code) => {
                            if (!code.trim().startsWith('pioneer://link/#'))
                                return update({ code });
                            const parsed = parseInvitation(code, form.code);
                            update(form.ssh && form.address ? { code: parsed.code } : parsed);
                        }}
                    />
                ) : null}
                <Text style={s.note}>
                    {purpose === 'pair'
                        ? label('code_hint')
                        : label('verify_address', {
                              local: overview?.local.name ?? '',
                              peer: link?.peer.name ?? '',
                          })}
                </Text>
                {form.ssh ? <Text style={s.note}>{label('headless')}</Text> : null}
                {primary(purpose === 'pair' ? 'next' : 'check', () => submit())}
            </>
        );
    }
    function sheetBody() {
        if (busy)
            return (
                <View style={s.center}>
                    <Spinner size={size} color={color} />
                    {heading('waiting')}
                </View>
            );
        switch (step) {
            case 'actions':
                return (
                    <>
                        {heading('title')}
                        <View style={s.card}>
                            <Pressable
                                accessibilityRole="button"
                                style={s.row}
                                onPress={() => begin('pair')}
                            >
                                <Link2 size={size} color={color} />
                                <View style={s.grow}>
                                    <Text fontWeight="medium">{label('link')}</Text>
                                    <Text style={s.note}>{label('action_link')}</Text>
                                </View>
                            </Pressable>
                            <Pressable
                                accessibilityRole="button"
                                style={[s.row, s.rowDivider]}
                                onPress={invite}
                            >
                                <KeyRound size={size} color={color} />
                                <View style={s.grow}>
                                    <Text fontWeight="medium">{label('invite')}</Text>
                                    <Text style={s.note}>{label('action_code')}</Text>
                                </View>
                            </Pressable>
                        </View>
                    </>
                );
            case 'invite':
                return (
                    <>
                        {heading('invite_title')}
                        <Text fontWeight="medium">{overview?.local.name}</Text>
                        <Text style={s.note}>{label('invite_hint')}</Text>
                        {invitation && left > 0 ? (
                            <>
                                <View style={s.space}>
                                    <Text style={s.label}>{label('code')}</Text>
                                    <Text style={s.small}>
                                        {label('left')}{' '}
                                        {String(Math.floor(left / 60)).padStart(2, '0')}:
                                        {String(left % 60).padStart(2, '0')}
                                    </Text>
                                </View>
                                <View style={s.card}>
                                    <View style={s.row}>
                                        <Text selectable style={s.code}>
                                            {invitation.code}
                                        </Text>
                                        {copyButton(invitation.code)}
                                    </View>
                                </View>
                                {info('address', invitation.address, true)}
                                <Text style={s.note}>
                                    {label(
                                        /127\.0\.0\.1|\[::1\]/.test(invitation.address)
                                            ? 'loopback'
                                            : 'once',
                                    )}
                                </Text>
                                {primary(copied ? 'copied' : 'copy_invite', () =>
                                    copy(
                                        'pioneer://link/#' +
                                            invitation.code +
                                            '/' +
                                            invitation.address,
                                    ),
                                )}
                            </>
                        ) : (
                            <>
                                {invitation ? (
                                    <Text style={s.error}>{label('expired')}</Text>
                                ) : null}
                                {primary('new_code', invite)}
                            </>
                        )}
                    </>
                );
            case 'form':
                return fields();
            case 'trust':
                return (
                    <>
                        {heading('fingerprint')}
                        <Text style={s.note}>{label('verify_key')}</Text>
                        {info('ssh_server', form.server)}
                        {info('key', form.fingerprint, true)}
                        {primary('trust', () => submit(true))}
                    </>
                );
            case 'confirm':
            case 'done':
                return (
                    <>
                        {heading(step === 'confirm' ? 'pair_title' : 'linked')}
                        {peer && overview ? (
                            <View style={s.row}>
                                <View style={s.pair}>
                                    {icon(overview.local)}
                                    <Text>{overview.local.name}</Text>
                                </View>
                                {step === 'done' ? (
                                    <Check color={theme.colors.lime[500]} size={size} />
                                ) : (
                                    <Link2 color={color} size={size} />
                                )}
                                <View style={s.pair}>
                                    {icon(peer)}
                                    <Text>{peer.name}</Text>
                                </View>
                            </View>
                        ) : null}
                        {step === 'confirm' && peer && route ? (
                            <>
                                {info('address', display(route))}
                                {info('id', peer.id, true)}
                                <Text style={s.note}>{label('pair_hint')}</Text>
                                {primary('pair', () =>
                                    send(
                                        {
                                            action: 'pair',
                                            route,
                                            code: form.code,
                                            peer_id: peer.id,
                                        },
                                        () => {
                                            setForm(blank);
                                            setStep('done');
                                        },
                                    ),
                                )}
                            </>
                        ) : (
                            <>
                                <Text style={s.note}>{label('linked_hint')}</Text>
                                {primary('done', close)}
                            </>
                        )}
                    </>
                );
            case 'route':
                return active && link ? (
                    <>
                        {heading('route')}
                        <Text selectable>{display(active)}</Text>
                        {action('check', () => {
                            setRoute(active);
                            setPurpose('test');
                            send({ action: 'check', route: active, revision: link.revision }, () =>
                                setStep('check'),
                            );
                        })}
                        {action('edit', () => begin('edit'))}
                        {action('remove', () => setStep('remove'), true)}
                    </>
                ) : null;
            case 'check':
                return (
                    <>
                        {heading('checked')}
                        {route ? info('address', display(route)) : null}
                        {primary(purpose === 'test' ? 'done' : 'save', () => {
                            if (!route || !link || purpose === 'test') {
                                close();
                                return;
                            }
                            const rows = link.routes.slice();
                            if (purpose === 'add') rows.push(route);
                            else rows[index] = route;
                            save(rows);
                        })}
                    </>
                );
            case 'pause':
            case 'unlink':
            case 'remove':
                return link ? (
                    <>
                        {heading(
                            step === 'pause'
                                ? 'pause_title'
                                : step === 'remove'
                                  ? 'delete_route'
                                  : 'unlink_title',
                        )}
                        <Text fontWeight="semibold">
                            {step === 'remove' && active ? display(active) : link.peer.name}
                        </Text>
                        <Text style={s.note}>
                            {label(
                                step === 'pause'
                                    ? 'pause_hint'
                                    : step === 'remove'
                                      ? 'delete_hint'
                                      : 'unlink_hint',
                            )}
                        </Text>
                        {primary(
                            step,
                            () => {
                                if (step === 'remove')
                                    save(link.routes.filter((_, i) => i !== index));
                                else if (step === 'pause')
                                    send(
                                        { action: 'pause', revision: link.revision, paused: true },
                                        close,
                                    );
                                else
                                    send({ action: 'unlink', revision: link.revision }, () => {
                                        setSelected(undefined);
                                        close();
                                    });
                            },
                            step !== 'pause',
                        )}
                        {action('cancel', close)}
                    </>
                ) : null;
        }
    }
    if (!allowed)
        return (
            <View style={s.center}>
                <Text>{label('forbidden')}</Text>
            </View>
        );
    return (
        <>
            <GatewayPage
                key={
                    typeof accessScreen === 'object'
                        ? accessScreen.id
                        : (accessScreen ?? selected ?? 'list')
                }
            >
                {link && accessScreen ? (
                    <ResourceAccess
                        state={access}
                        local={overview?.local.name ?? ''}
                        screen={accessScreen}
                        navigate={setAccessScreen}
                        label={label}
                    />
                ) : link ? (
                    detail(link)
                ) : (
                    list()
                )}
                {error && !step && !accessScreen ? (
                    <>
                        <Text style={s.error}>{problem}</Text>
                        {action('retry', () => send({ action: 'list' }))}
                    </>
                ) : null}
            </GatewayPage>
            <BottomSheetModal
                ref={sheet}
                stackBehavior="push"
                topInset={rt.insets.top + theme.space(5)}
                keyboardBlurBehavior="restore"
                enableBlurKeyboardOnGesture
                onDismiss={dismiss}
                enableContentPanningGesture
                backdropComponent={(props) => <Backdrop {...props} pressBehavior="close" />}
                handleComponent={(props) => (
                    <View style={s.sheetHandle}>
                        <Handle {...props} handleClose={close} closeButton />
                    </View>
                )}
                backgroundStyle={s.sheetBackground}
            >
                <BottomSheetScrollView
                    ref={scroll}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={s.sheet}
                >
                    {sheetBody()}
                    {error ? <Text style={s.error}>{problem}</Text> : null}
                </BottomSheetScrollView>
            </BottomSheetModal>
        </>
    );
}
