// Keep the gateway's storage adapter independent of Expo startup.
let remove: ((endpoint: string) => void) | undefined;
export function listenForSessionRemoval(listener: (endpoint: string) => void) {
    remove = listener;
}
export function notifySessionRemoval(endpoint: string) {
    remove?.(endpoint);
}
