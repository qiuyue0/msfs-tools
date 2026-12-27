/* Flight conditions bridge. This file has no DOM dependency. */
(function (context, build) {
    'use strict';
    const api = build();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else context.QYFlight = api;
})(this, function () {
    'use strict';

    // The complete allowlist for flight mode changes. A different mode set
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
            (!state.settings || (state.settings.online && state.settings.online.value)) &&
            state.states[id] && !state.states[id].disabled);
    }

    const actions = Object.freeze(['online','players','plates']);
    const general = 'Game/Options/General/';
    const settings = {
        online: {section:'MENU_OPTIONS_DATA', titles:['TT:MENU.DATA_MULTIPLAYER']},
        plates: {section:'MENU_OPTIONS_FLIGHT_INTERFACE',
            titles:['TT:MENU.TRAFFIC_SHOW_ONLINE_IDS_NAMEPLATES','TT:MENU.AIR_TRAFFIC_SHOW_NAMEPLATES']}
    };
    function get(store,path) {
        const item = store && store.getData(path);
        return item && item.value;
    }

    // Option GUIDs belong to this menu instance. Resolve every write anew,
    // verify the route and both choices, and never apply an entire options page.
    function optionAt(store, spec, route) {
        const d = get(store,route);
        if (!d || !spec.titles.includes(d.sTitle) || d.__Type !== 'ListButtonData' ||
            typeof d.strId !== 'string' || !/^OptionsGeneralItemGUID_\{[0-9a-f-]+\}$/i.test(d.strId) ||
            route.toUpperCase() !== (general+'Item/'+spec.section+'/'+d.strId).toUpperCase() ||
            ![0,1].includes(d.iDefault) || !Array.isArray(d.daChoices) || d.daChoices.length !== 2 ||
            !/(^|,)TT:MENU\.OFF$/.test(d.daChoices[0]) || !/(^|,)TT:MENU\.ON$/.test(d.daChoices[1]) ||
            !Array.isArray(d.daMetadatas) || d.daMetadatas.length !== 2 || typeof d.strParam !== 'string') return null;
        return d;
    }
    class GeneralOptions {
        constructor(host) {
            this.host = host;
            this.routes = {};
            this.pending = {};
        }
        data(action) {
            const route = this.routes[action];
            return route && optionAt(this.host._globalDataLoader,settings[action],route);
        }
        read(action) {
            const d = this.data(action);
            return d ? {value:d.iDefault===1, disabled:d.bDisabled!==false || d.bVisible!==true,
                title:d.sTitle} : null;
        }
        async resolve(action,full) {
            const host = this.host, spec = settings[action];
            const path = general+'Item/'+spec.section;
            const store = host._globalDataLoader;
            await timeout(host.Coherent.call('requestData',general+'UpdateSectionOptionsGeneral',spec.section),2400);
            const n = get(store,path);
            if (!Number.isInteger(n) || n<1 || n>500) throw new Error('Missing options');
            // UpdateSectionOptionsGeneral alone leaves iDefault stale. Always
            // request the setting row. A changed route or a missed acknowledgement
            // causes a full enumeration before we trust the value again.
            const cached=this.routes[action];
            const index=!full && cached ? Array.from({length:n},(_,i)=>get(store,path+'/'+i))
                .findIndex(row=>row && row.dataRoute===cached) : -1;
            let confirmed=false;
            if (index>=0) {
                await timeout(host.Coherent.call('requestArrayElements',path,index,1),2400);
                const row=get(store,path+'/'+index);
                confirmed=row && row.optionType===0 && row.dataRoute===cached &&
                    optionAt(store,spec,cached) && get(store,general+'shouldRefresh')!==true;
            }
            if (!confirmed) await timeout(host.Coherent.call('requestArrayElements',path,0,n),2400);
            const found = [];
            for (let i=0;i<n;i++) {
                const row = get(store,path+'/'+i);
                if (!row || row.optionType!==0 || typeof row.dataRoute!=='string') continue;
                const d = get(store,row.dataRoute);
                if (d && spec.titles.includes(d.sTitle)) found.push({title:d.sTitle,route:row.dataRoute});
            }
            for (const title of spec.titles) {
                const rows = found.filter(item=>item.title===title);
                if (!rows.length) continue;
                if (rows.length===1 && optionAt(store,spec,rows[0].route)) return rows[0].route;
                break;
            }
            return null;
        }
        refresh(action,full=false) {
            if (!Object.prototype.hasOwnProperty.call(settings,action)) return Promise.reject(new Error('Unknown option'));
            if (this.pending[action]) return this.pending[action];
            const load = async () => {
                try { this.routes[action] = await this.resolve(action,full); }
                catch (_) { this.routes[action] = null; }
                finally { this.pending[action] = null; }
                return this.read(action);
            };
            return this.pending[action] = load();
        }
        async refreshAll() {
            // MSFS uses one shared General page. Read its sections sequentially.
            await this.refresh('online');
            await this.refresh('plates');
        }
        async change(action,previous,active,written) {
            const before = await this.refresh(action);
            if (!active() || !before || before.disabled) return 'locked';
            if (previous && (previous.value!==before.value || previous.title!==before.title)) return 'ready';
            const value = before.value ? 0 : 1;
            const d = this.data(action);
            if (!d || d.sTitle!==before.title || d.iDefault===value ||
                d.bDisabled!==false || d.bVisible!==true) return 'locked';
            this.host.LaunchFlowEventToGlobalFlow('VALIDATE',d.strId,value,d.daMetadatas[value],d.strParam);
            if (written) written(value===1);
            for (const ms of [30,95,220,400,850]) {
                await pause(ms);
                if (!active()) return 'unconfirmed';
                const current = await this.refresh(action,ms>30);
                if (current && current.title===before.title && current.value===!!value) return 'ready';
            }
            return 'unconfirmed';
        }
    }

    // After reconnecting, FlightConditions can remain frozen in the offline
    // state even though General already reports that multiplayer is enabled.
    function waitingForModes(state) {
        return !!(state && !state.blocked && state.settings && state.settings.online &&
            state.settings.online.value && ids.every(id=>state.states[id] && state.states[id].disabled));
    }

    function controlState(state,action) {
        if (!state) return {value:null,disabled:true};
        if (action==='players') {
            const offline=state.settings && state.settings.online && !state.settings.online.value;
            const value = offline ? false : state.current===ids[1] ? true : state.current===ids[0] ? false : null;
            const target = state.current===ids[0] ? ids[1] : ids[0];
            return {value, disabled:!state.current || !allowed(state,target),target};
        }
        const option = state.settings && state.settings[action];
        return option ? {value:option.value, disabled:option.disabled || state.blocked} : {value:null,disabled:true};
    }

    class FlightBridge {
        constructor(host) {
            this.host = host;
            this.options = typeof host.LaunchFlowEventToGlobalFlow === 'function' ? new GeneralOptions(host) : null;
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
            try {
                const state = snapshot(this.host._globalDataLoader);
                if (state && this.options) state.settings = {
                    online:this.options.read('online'), plates:this.options.read('plates')
                };
                return state;
            }
            catch (_) { return null; }
        }
        optionsDirty() {
            return get(this.host._globalDataLoader,general+'shouldRefresh')===true;
        }
        async toggleSetting(action,previous,active,continueConnection=active) {
            if (!this.options || !['plates','online'].includes(action)) return 'unavailable';
            const canWrite = () => {
                const state = this.read();
                return active() && !!state && !state.blocked;
            };
            let enabling=false;
            const result = await this.options.change(action,previous,canWrite,value=>{enabling=value;});
            if (action!=='online' || !active()) return result;
            await this.refresh();
            // Only this explicit Off -> On gesture gets a one-time All request.
            // Opening the panel, external changes and normal sync never select a mode.
            if (result!=='ready' || !enabling) return result;
            return this.enablePlayers(continueConnection);
        }
        async enablePlayers(active) {
            for (const delay of [0,120,240,450,800,1250,1900]) {
                if (!active()) return 'ready';
                if (delay) {
                    await pause(delay);
                    if (!active()) return 'ready';
                    await this.refresh();
                }
                if (!active()) return 'ready';
                if (this.optionsDirty()) await this.options.refresh('online');
                const state=this.read();
                if (!state || !state.settings.online) return 'unconfirmed';
                if (!active() || !state.settings.online.value || state.current==='MULTIPLAYERLIVE') return 'ready';
                if (state.blocked || !state.current || waitingForModes(state)) continue;
                if (state.current===ids[1]) return 'ready';
                if (state.current!==ids[0] || !allowed(state,ids[1])) return 'locked';
                await this.select(ids[1]);
                await this.refresh();
                // A late acknowledgement must never trigger a second write.
                for (const wait of [0,110,230,450,700]) {
                    if (wait) await pause(wait);
                    if (!active()) return 'ready';
                    const confirmed=this.read();
                    if (confirmed && confirmed.current===ids[1]) return 'ready';
                }
                return 'unconfirmed';
            }
            return 'locked';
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
            this.modeRetries = 0;
            this.nextProbe = 0;
        }
        publish(state, status, target) {
            if (!this.visible) return;
            if (!waitingForModes(state)) this.modeRetries=0;
            this.state = state;
            this.status = status;
            this.draw(state, status, target || null);
        }
        open() {
            if (this.visible) return;
            this.visible = true;
            this.interval = setInterval(() => this.sync(), 850);
            return this.refresh();
        }
        hide() {
            this.visible = false;
            ++this.revision;
            clearInterval(this.interval);
            this.interval = null;
            this.busy = false;
            this.state = null;
            this.modeRetries = 0;
            this.nextProbe = 0;
        }
        destroy() {
            this.hide();
            this.bridge.dispose();
        }
        async sync(force=false) {
            if (!this.visible || this.busy) return;
            const b=this.bridge, rev=this.revision;
            const active=()=>this.visible && !this.busy && rev===this.revision;
            const update=()=>{
                const latest=b.read();
                if (JSON.stringify(latest)!==JSON.stringify(this.state))
                    this.publish(latest,latest?'ready':'unavailable');
                return latest;
            };
            const state=update();
            if (!b.options || !b.ready || this.polling) return;
            const optionsDue=force || b.optionsDirty() || Date.now()-this.lastRead>2400;
            const modesDue=waitingForModes(state) && (force || !this.modeRetries || Date.now()>=this.nextProbe);
            if (!optionsDue && !modesDue) return;
            this.polling=true;
            try {
                if (optionsDue) {
                    await b.options.refreshAll();
                    if (!active()) return;
                    this.lastRead=Date.now();
                }
                const current=update();
                if (waitingForModes(current) && (modesDue || !this.modeRetries)) {
                    // Passive refresh never writes a mode. Back off if the
                    // flight is genuinely restricted.
                    ++this.modeRetries;
                    this.nextProbe=Date.now()+(this.modeRetries<6 ? 650 : 5000);
                    await b.refresh();
                    if (!active()) return;
                    const refreshed=update();
                    if (this.modeRetries===6 && waitingForModes(refreshed))
                        this.publish(refreshed,'locked');
                }
            } catch (_) {
                if (active()) this.publish(b.read(),'unconfirmed');
            } finally { this.polling=false; }
        }
        async refresh() {
            if (!this.visible || this.busy) return;
            const rev = ++this.revision;
            this.busy = true;
            this.modeRetries=0;
            this.publish(this.bridge.read(), 'reading');
            try {
                await this.bridge.connect();
                if (rev !== this.revision) return;
                await this.bridge.refresh();
                if (rev !== this.revision) return;
                if (this.bridge.options) await this.bridge.options.refreshAll();
                if (rev !== this.revision) return;
                this.lastRead = Date.now();
                const state = this.bridge.read();
                this.publish(state, state ? 'ready' : 'unavailable');
            } catch (_) {
                if (rev === this.revision) this.publish(null, 'unavailable');
            } finally {
                if (rev === this.revision) this.busy = false;
            }
        }
        async toggle(action) {
            if (!this.visible || this.busy || !actions.includes(action)) return;
            const before = this.bridge.read();
            const row = controlState(before,action);
            if (row.disabled) return this.publish(before,'locked');
            if (action==='players') return this.choose(row.target);
            const rev = ++this.revision;
            this.busy = true;
            this.publish(before,'writing',action);
            let status = 'unconfirmed';
            try {
                status = await this.bridge.toggleSetting(action,before.settings[action],()=>rev===this.revision);
            } catch (_) { /* Do not display a successful write without confirmation. */ }
            finally {
                if (rev===this.revision) {
                    this.busy = false;
                    this.publish(this.bridge.read(),status);
                }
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
                if (this.bridge.options) {
                    await this.bridge.options.refresh('online');
                    if (rev !== this.revision) return;
                    const fresh = this.bridge.read();
                    if (!allowed(fresh,id)) return this.publish(fresh,'locked');
                    if (fresh.current!==before.current) return this.publish(fresh,'ready');
                }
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
    return {ids, actions, snapshot, allowed, waitingForModes, controlState, GeneralOptions, FlightBridge, Controller};
});
