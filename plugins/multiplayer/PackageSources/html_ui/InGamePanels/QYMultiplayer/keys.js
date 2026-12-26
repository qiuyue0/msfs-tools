/* The Controls store supplies device IDs, real switch states and current
   assignments. No system keyboard hook, input remapping or simulator preset edits. */
(function (context, make) {
    'use strict';
    const api = make();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else context.QYKeys = api;
})(this, function () {
    'use strict';
    const storage = 'QY.MULTIPLAYER.HOTKEYS.v1';
    const root = 'Game/Options/Controls/';
    const isModifier = id => id >= 160 && id <= 165;
    const keyboard = d => d.deviceType === 2;
    const mouse = d => d.deviceType === 3;
    const identity = d => JSON.stringify([d.deviceType,d.rawName,keyboard(d)||mouse(d)?'':d.displayName]);
    const unique = array => Array.from(new Set(array));
    function matches(a,b) {
        return Array.isArray(a) && a.length === b.length && b.every(id => a.indexOf(id) >= 0);
    }
    function button(d,k) {
        return k && k.axisID === -1 && Number.isInteger(k.keyID) && k.keyID >= 0 &&
            (!mouse(d) || (k.keyID >= 2 && k.keyID <= 4)) && (!keyboard(d) || k.keyID !== 27);
    }
    function valid(d,ids) {
        return Array.isArray(ids) && ids.length > 0 && ids.length <= 4 &&
            ids.length === unique(ids).length && ids.every(id => button(d,{keyID:id,axisID:-1})) &&
            (!keyboard(d) || ids.some(id => !isModifier(id)));
    }
    function buttonName(k) {
        const found = /data-buttondesc='([^']+)'/.exec(k.hTML || '') ||
            /data-button='([^']+)'/.exec(k.hTML || '');
        if (!found) return '#' + (k.keyID+1);
        const label = found[1].replace(/&apos;/g,"'").replace(/&amp;/g,'&')
            .replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
        return /^[a-z]$/.test(label) ? label.toUpperCase() : label;
    }
    function labels(data,ids) {
        return ids.map(id => {
            const key = data.find(k => k.keyID === id);
            return key ? buttonName(key) : '#' + (id+1);
        }).join(' + ');
    }
    function request(d) {
        return JSON.stringify({DeviceID:d.deviceID,DeviceName:d.displayName,DeviceRawName:d.rawName,
            InputFilter:0,ActionFilter:0,CtxFilters:4,MetaCategory:'',CurrentPreset:{},
            SearchValue:'',ReadFromCache:false});
    }
    function conflicts(categories,ids) {
        if (!Array.isArray(categories) || !categories.length || !ids.length) return null;
        const names = [];
        let count = 0;
        for (const c of categories) {
            if (!c || !Array.isArray(c.actions)) return null;
            for (const a of c.actions) {
                if (!a || !Array.isArray(a.mapping) || !Array.isArray(a.secondMapping)) return null;
                ++count;
                if (matches(a.mapping,ids) || matches(a.secondMapping,ids)) {
                    if (!a.info || !a.info.displayName) return null;
                    names.push(a.info.displayName);
                }
            }
        }
        return count ? unique(names) : null;
    }
    // A throttle can have many switches latched on when scanning begins.
    // Ignore those until released, collect just the newly pressed chord, and
    // commit when all its buttons are released. Analog axes never bind.
    class Recorder {
        constructor(device) {
            this.device = device;
            this.held = null;
            this.ids = [];
        }
        feed(data) {
            const d = this.device;
            const down = data.filter(k => k.axisID === -1 && k.value > 0).map(k=>k.keyID);
            if (keyboard(d) && down.includes(27)) return {cancel:true};
            if (this.held === null) { this.held = down; return null; }
            this.held = this.held.filter(id => down.includes(id));
            const fresh = down.filter(id => !this.held.includes(id));
            const keys = data.filter(k => button(d,k) && fresh.includes(k.keyID)).map(k=>k.keyID);
            this.ids = unique(this.ids.concat(keys));
            if (!this.ids.length) return null;
            if (this.ids.length > 4) return {cancel:true};
            if (!keys.length && !valid(d,this.ids)) {
                this.ids = [];
                return {ids:[],done:false};
            }
            return {ids:this.ids.slice(), done:keys.length === 0};
        }
    }
    // Require a fresh down edge. A switch held on startup and modifier
    // releases must not change the mode. Other latched switches are ignored.
    class Trigger {
        constructor(device,ids) {
            this.device = device;
            this.ids = ids;
            this.main = keyboard(device) ? ids.filter(id => !isModifier(id)) : ids;
            this.previous = null;
        }
        feed(data) {
            const keys = data.filter(k => button(this.device,k) && k.value > 0).map(k=>k.keyID);
            const previous = this.previous;
            this.previous = keys.filter(id => this.ids.includes(id));
            if (!previous || !this.ids.every(id => keys.includes(id))) return false;
            if (keyboard(this.device) && !matches(keys,this.ids)) return false;
            return this.main.some(id => !previous.includes(id));
        }
    }
    function load(host) {
        try {
            const records = JSON.parse(host.GetStoredData(storage) || '[]');
            if (!Array.isArray(records)) return [];
            return records.filter(x => x && typeof x.device === 'string' && x.device.length <= 520 &&
                Array.isArray(x.ids) && x.ids.length && x.ids.length <= 4 &&
                x.ids.every(id => Number.isInteger(id) && id >= 0 && id < 65536));
        } catch (_) { return []; }
    }
    function save(host,d,ids) {
        if (ids.length && !valid(d,ids)) return false;
        const device = identity(d);
        const records = load(host).filter(r=>r.device!==device);
        if (ids.length) records.push({device,ids:ids.slice()});
        try {
            const payload = JSON.stringify(records);
            host.SetStoredData(storage,payload);
            return host.GetStoredData(storage) === payload;
        } catch (_) { return false; }
    }
    function deadline(work) {
        return new Promise((resolve,reject) => {
            const timer = setTimeout(()=>reject(new Error('Controls timeout')),3500);
            Promise.resolve(work).then(x=>{clearTimeout(timer);resolve(x);},
                e=>{clearTimeout(timer);reject(e);});
        });
    }
    class Controls {
        constructor(host,bridge) {
            this.host = host;
            this.bridge = bridge;
        }
        async fetch(kind,d) {
            if (!['FetchAllDevices','FetchDeviceKeys','FetchAllActions'].includes(kind))
                throw new Error('Unknown input query');
            await this.bridge.connect();
            const path = root + kind;
            const param = d ? request(d) : '';
            await deadline(this.host.Coherent.call('requestData',path,param));
            const item = this.host._globalDataLoader.getData(path + '/' + param);
            if (!item || !Array.isArray(item.value)) throw new Error('No input data');
            return item.value;
        }
        async devices() {
            const all = await this.fetch('FetchAllDevices');
            return all.filter(d => d && d.active && d.deviceType !== 0 && d.displayName &&
                Number.isInteger(d.deviceID)).sort((a,b)=>{
                    const order = d => keyboard(d) ? 0 : mouse(d) ? 2 : 1;
                    return order(a)-order(b);
                });
        }
        async check(d,ids) {
            try { return conflicts(await this.fetch('FetchAllActions',d),ids); }
            catch (_) { return null; }
        }
        // Register the same per-device value query as the simulator's
        // Controls screen. The initial snapshot seeds the latch state.
        watch(d,update,fail) {
            let id = null, sub = null, closed = false, timer = 0, seen = false;
            const host = this.host, path = root+'FetchDeviceKeys', param = request(d);
            const stop = () => {
                closed = true;
                clearTimeout(timer);
                if (sub) { sub.clear(); sub = null; }
                if (id !== null) {
                    try { host._globalDataLoader.unregisterQueryOnChange(path,param,id); } catch (_) {}
                    id = null;
                }
            };
            const receive = rows => {
                if (!closed && Array.isArray(rows)) update(rows);
            };
            const abort = () => { if (!closed) { stop(); if (fail) fail(); } };
            const start = async () => {
                await this.bridge.connect();
                if (closed) return;
                id = host._globalDataLoader.registerQueryOnChange(path,param,'QY.Multiplayer.' + d.deviceID);
                sub = host.Coherent.on('OnGlobalValueChanged',(ids,value) => {
                    if (closed || !ids || ids.indexOf(id)<0) return;
                    if (!value || !Array.isArray(value.value)) return abort();
                    seen = true;
                    receive(value.value);
                });
                const initial = await this.fetch('FetchDeviceKeys',d);
                if (!closed && !seen) receive(initial);
                // On some legacy panel hosts query notifications are suspended.
                // Only resample if MSFS hasn't supplied an event for this device.
                const sample = async () => {
                    if (closed || seen) return;
                    try {
                        const keys = await this.fetch('FetchDeviceKeys',d);
                        if (!seen) receive(keys);
                        if (!closed && !seen) timer = setTimeout(sample,32);
                    } catch (_) { abort(); }
                };
                if (!closed && !seen) timer = setTimeout(sample,52);
            };
            start().catch(abort);
            return stop;
        }
    }
    return {Controls,Recorder,Trigger,button,valid,keyboard,identity,labels,conflicts,load,save,request,matches};
});
