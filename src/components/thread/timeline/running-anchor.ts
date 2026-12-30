import type { LegendListRef } from '@legendapp/list/react-native';
import { createRef } from 'react';
import type { ViewInstance } from 'react-native';

// A recycled Running cell and its sticky avatar have independent lifetimes.
// Measure in scroll-content coordinates so scrolling needs no JS measurements.
export class RunningAnchors {
    private readonly views = new Map<string, ViewInstance>();
    private readonly listeners = new Map<string, (center: number | null) => void>();
    private frame: number | null = null;
    private generation = 0;

    readonly contentRef = createRef<ViewInstance>();

    attach(key: string, view: ViewInstance) {
        this.views.set(key, view);
        this.schedule();
        return () => {
            if (this.views.get(key) !== view) return;
            this.views.delete(key);
            this.listeners.get(key)?.(null);
            this.schedule();
        };
    }

    watch(key: string, listener: (center: number | null) => void, list: LegendListRef | null) {
        const state = list?.getState();
        // Inserting equal-height items can move a cell without changing the
        // position stored at its new index, so also observe the list extent.
        const stopPosition = state?.listenToPosition(key, this.schedule);
        const stopSize = state?.listen('totalSize', this.schedule);
        this.listeners.set(key, listener);
        this.schedule();
        return () => {
            stopPosition?.();
            stopSize?.();
            if (this.listeners.get(key) !== listener) return;
            this.listeners.delete(key);
            this.schedule();
        };
    }

    readonly schedule = () => {
        ++this.generation;
        if (!this.views.size || !this.listeners.size) {
            if (this.frame !== null) cancelAnimationFrame(this.frame);
            this.frame = null;
            return;
        }
        if (this.frame !== null) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = null;
            const generation = this.generation;
            const content = this.contentRef.current;
            for (const [key, listener] of this.listeners) {
                const view = this.views.get(key);
                if (!view || !content) {
                    listener(null);
                    continue;
                }
                const publish = (center: number | null) => {
                    if (generation === this.generation) listener(center);
                };
                view.measureLayout(
                    content,
                    (_x, y, _width, height) => {
                        const center = y + height / 2;
                        publish(height > 0 && Number.isFinite(center) ? center : null);
                    },
                    () => publish(null),
                );
            }
        });
    };
}
