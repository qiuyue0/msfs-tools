/* Flight conditions bridge. This file has no DOM dependency. */
(function (context, build) {
    'use strict';
    const api = build();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else context.QYFlight = api;
})(this, function () {
    'use strict';

    // This is also the complete allowlist for writes. A different mode set
    // outside this panel can be identified but cannot be requested here.
    const ids = Object.freeze(['MULTIPLAYEROFF', 'MULTIPLAYERALL']);
    const known = ids.concat('MULTIPLAYERLIVE');
    const root = 'Game/CurrentFlight/';
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

    function timeout(work, ms) {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('timeout')), ms);
            Promise.resolve(work).then(value => {
                clearTimeout(timer);
                resolve(value);
            }, error => {
                clearTimeout(timer);
                reject(error);
            });
        });
    }

    // Never infer a mode from isLiveMultiplayer. Both ALL and OFF report false.
    function snapshot(store) {
        if (!store || !store.getData) return null;
        function get(path) {
            const entry = store.getData(path);
            return entry ? entry.value : undefined;
        }
        const conditions = get(root + 'FlightConditions');
        if (!conditions || !Array.isArray(conditions.multiplayer)) return null;
        const states = {};
        let current = null;
        for (const option of conditions.multiplayer) {
            if (!option || known.indexOf(option.id) < 0) continue;
            if (states[option.id]) return null;
            states[option.id] = {disabled: option.disabled !== false};
            if (option.selected === true) {
                if (current) return null;
                current = option.id;
            }
        }
        if (!ids.some(id => states[id])) return null;
        const blocked = get('Elements/FlightConditions/InteractionBlocked') === true;
        return { current, states, blocked };
    }

    function allowed(state, id) {
        return !!(state && !state.blocked && ids.indexOf(id) >= 0 &&
            state.states[id] && !state.states[id].disabled);
    }

    class FlightBridge {
        constructor(host) {
            this.host = host;
            this.listener = null;
            this.owned = false;
            this.connecting = null;
            this.ready = false;
        }
        connect() {
            if (this.ready && this.host._globalDataLoader) return Promise.resolve();
            if (this.connecting) return this.connecting;
            const host = this.host;
            if (typeof host.RegisterViewListener !== 'function' ||
                !host.Coherent || typeof host.Coherent.call !== 'function') {
                return Promise.reject(new Error('missing bridge'));
            }
            const name = 'UI_GLOBAL_STORE';
            const manager = host.ViewListener && host.ViewListener.g_ViewListenersMgr;
            const shared = manager && manager.getListenerByName && manager.getListenerByName(name);
            this.owned = !shared;
            const init = new Promise((resolve, reject) => {
                this.listener = host.RegisterViewListener(name, () => {
                    if (host._globalDataLoader) resolve();
                    else reject(new Error('missing loader'));
                }, true);
            });
            this.connecting = timeout(init, 4200).then(() => {
                this.ready = true;
                this.connecting = null;
            }, error => {
                this.dispose();
                throw error;
            });
            return this.connecting;
        }
        read() {
            if (!this.ready) return null;
            try { return snapshot(this.host._globalDataLoader); }
            catch (_) { return null; }
        }
        refresh() {
            return timeout(this.host.Coherent.call('requestData', root + 'UpdateFlightConditions', ''), 2800);
        }
        select(id) {
            if (!allowed(this.read(), id)) return Promise.reject(new Error('locked'));
            return timeout(this.host.Coherent.call('requestData', root + 'SetFlightConditionConfiguration', id), 3000);
        }
        dispose() {
            if (this.owned && this.listener && this.listener.unregister) {
                try { this.listener.unregister(); } catch (_) { /* The view may already be gone. */ }
            }
            this.listener = null;
            this.owned = false;
            this.ready = false;
            this.connecting = null;
        }
    }

    // A successful native call only acknowledges receipt. Display the actual
    // selection from FlightConditions, including when the sim rejects a change.
    class Controller {
        constructor(bridge, draw) {
            this.bridge = bridge;
            this.draw = draw;
            this.visible = false;
            this.busy = false;
            this.status = 'reading';
            this.revision = 0;
            this.interval = null;
        }
        publish(state, status, target) {
            if (!this.visible) return;
            this.state = state;
            this.status = status;
            this.draw(state, status, target || null);
        }
        open() {
            if (this.visible) return;
            this.visible = true;
            this.interval = setInterval(() => this.sync(), 1200);
            return this.refresh();
        }
        hide() {
            this.visible = false;
            ++this.revision;
            clearInterval(this.interval);
            this.interval = null;
            this.busy = false;
            this.state = null;
        }
        destroy() {
            this.hide();
            this.bridge.dispose();
        }
        sync() {
            if (!this.visible || this.busy) return;
            const state = this.bridge.read();
            if (JSON.stringify(state) !== JSON.stringify(this.state)) {
                this.publish(state, state ? 'ready' : 'unavailable');
            }
        }
        async refresh() {
            if (!this.visible || this.busy) return;
            const rev = ++this.revision;
            this.busy = true;
            this.publish(this.bridge.read(), 'reading');
            try {
                await this.bridge.connect();
                if (rev !== this.revision) return;
                await this.bridge.refresh();
                if (rev !== this.revision) return;
                const state = this.bridge.read();
                this.publish(state, state ? 'ready' : 'unavailable');
            } catch (_) {
                if (rev === this.revision) this.publish(null, 'unavailable');
            } finally {
                if (rev === this.revision) this.busy = false;
            }
        }
        async choose(id) {
            if (!this.visible || this.busy || ids.indexOf(id) < 0) return;
            const before = this.bridge.read();
            if (!before) return this.publish(null, 'unavailable');
            if (before.current === id) return this.publish(before, 'ready');
            if (!allowed(before, id)) return this.publish(before, 'locked');
            const rev = ++this.revision;
            this.busy = true;
            this.publish(before, 'writing', id);
            try {
                await this.bridge.select(id);
                if (rev !== this.revision) return;
                await this.bridge.refresh();
                for (const delay of [0, 100, 220, 420, 700]) {
                    if (delay) await pause(delay);
                    if (rev !== this.revision) return;
                    const result = this.bridge.read();
                    if (result && result.current === id) {
                        this.publish(result, 'ready');
                        return;
                    }
                }
                if (rev === this.revision) this.publish(this.bridge.read(), 'unconfirmed');
            } catch (_) {
                if (rev !== this.revision) return;
                const result = this.bridge.read();
                this.publish(result, result && result.current === id ? 'ready' : 'unconfirmed');
            } finally {
                if (rev === this.revision) this.busy = false;
            }
        }
    }
    return {ids, snapshot, allowed, FlightBridge, Controller};
});
