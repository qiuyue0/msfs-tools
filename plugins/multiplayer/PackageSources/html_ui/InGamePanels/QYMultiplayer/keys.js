/* MSFS Controls supplies input events and assignments. Only the primary
   nameplates binding on a verified editable game preset can be changed here. */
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
    const actions = ['online','players','plates'];
    // v1 records had no action. They always meant the flight's Off / All pair.
    function actionOf(record) {
        return record.action===undefined ? 'players' : record.action;
    }
    function load(host) {
        try {
            const records = JSON.parse(host.GetStoredData(storage) || '[]');
            if (!Array.isArray(records)) return [];
            return records.filter(x => x && actions.includes(actionOf(x)) &&
                (actionOf(x)!=='plates' || x.pluginOnly===true) &&
                typeof x.device === 'string' && x.device.length <= 520 &&
                Array.isArray(x.ids) && x.ids.length && x.ids.length <= 4 &&
                x.ids.every(id => Number.isInteger(id) && id >= 0 && id < 65536));
        } catch (_) { return []; }
    }
    function binding(host,d,action) {
        const r = load(host).find(r=>r.device===identity(d) && actionOf(r)===action);
        return r && valid(d,r.ids) ? r.ids : [];
    }
    function duplicate(host,d,ids,action) {
        const other = load(host).find(r=>r.device===identity(d) && actionOf(r)!==action && matches(r.ids,ids));
        return other && actionOf(other);
    }
    function localPlates(d,profile) {
        return !!(d && !keyboard(d) && !mouse(d) && profile && profile.action && !profile.plates.length);
    }
    function save(host,d,ids,action='players') {
        if (action==='plates' && (keyboard(d) || mouse(d))) return false;
        if (!actions.includes(action) || !Array.isArray(ids) ||
            (ids.length && (!valid(d,ids) || duplicate(host,d,ids,action)))) return false;
        const device = identity(d);
        const records = load(host).filter(r=>r.device!==device || actionOf(r)!==action);
        if (ids.length) {
            const record={device,action,ids:ids.slice()};
            if (action==='plates') record.pluginOnly=true;
            records.push(record);
        }
        try {
            const payload = JSON.stringify(records);
            host.SetStoredData(storage,payload);
            return host.GetStoredData(storage) === payload;
        } catch (_) { return false; }
    }
    // Display both slots. Editing also requires an unambiguous localized
    // command, the general category and the known MSFS action and context.
    function nativeBindings(host,categories) {
        if (!Array.isArray(categories) || !categories.length) return null;
        const out = {plates:[],reserved:[],action:null};
        let count=0;
        const commands = ['TOGGLE','ON','OFF'].map((suffix,index)=>{
            const token = 'TT:INPUT.KEY_UI_DISPLAY_NAMEPLATES_'+suffix;
            let name;
            try { name = host.Coherent.translate(token); } catch (_) {}
            if (!name || name.includes(token.slice(3))) name = null;
            return {name, id:[2467,2466,2465][index]};
        });
        for (const c of categories) {
            if (!c || !Array.isArray(c.actions)) return null;
            for (const a of c.actions) {
                if (!a || !a.info) continue;
                const index = commands.findIndex(cmd=>cmd.name ? a.info.displayName===cmd.name :
                    (a.info.gameContextID===40 && a.info.gameActionID===cmd.id));
                if (index<0) continue;
                if (index===0) {
                    ++count;
                    if (commands[0].name && a.info.gameActionID===commands[0].id && a.info.gameContextID===40 &&
                        a.category===1 && Array.isArray(a.mapping) && Array.isArray(a.secondMapping)) {
                        out.action={id:a.info.gameActionID,context:a.info.gameContextID,name:a.info.displayName,
                            primary:a.mapping.slice(),secondary:a.secondMapping.slice()};
                    }
                }
                for (const ids of [a.mapping,a.secondMapping]) {
                    if (!Array.isArray(ids) || !ids.length || !ids.every(Number.isInteger)) continue;
                    if (index===0 && !out.plates.some(x=>matches(x,ids))) out.plates.push(ids.slice());
                    if (!out.reserved.some(x=>matches(x,ids))) out.reserved.push(ids.slice());
                }
            }
        }
        if (count!==1) out.action=null;
        return out;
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
        async native(d,detail=false) {
            try {
                const profile = nativeBindings(this.host,await this.fetch('FetchAllActions',d));
                return detail ? await this.withPreset(d,profile) : profile;
            } catch (_) { return null; }
        }
        async withPreset(d,profile) {
            if (!profile || !profile.action) return profile;
            const preset = await this.presets(d,!localPlates(d,profile)).catch(()=>null);
            const general = preset && preset[1];
            return Object.assign({},profile,{
                presetMissing:!general,
                preset:general && general.type===3 && general.locked===false && general.fileName ?
                    general.fileName : null
            });
        }
        // The initial UNSET value is an empty DevicePresets with deviceID 0,
        // which is also the keyboard ID. It says nothing about editability.
        async presets(d,waitForDevice=true) {
            const host=this.host, loader=host._globalDataLoader, path=root+'PresetsLoaded';
            const parse=data=>{
                if (!data || data.deviceID!==d.deviceID || !Array.isArray(data.general) ||
                    !data.general.length) return undefined;
                const current={};
                for (const group of ['general','category','common']) {
                    if (!Array.isArray(data[group])) return null;
                    for (const r of data[group]) {
                        if (!r || !r.active) continue;
                        if (![1,2,3].includes(r.category) || current[r.category]) return null;
                        current[r.category]=r;
                    }
                }
                return current[1] && data.general.includes(current[1]) ? current : null;
            };
            const read=()=>{
                const item=loader.getData(path);
                return item && item.origin!=='UNSET' ? parse(item.value) : undefined;
            };
            const loaded=read();
            if (loaded) return loaded;
            // MSFS only delivers PresetsLoaded to registered views. The request
            // itself acknowledges receipt, often seconds before the data arrives.
            const listener=this.bridge.listener;
            const wait=waitForDevice ? 16000 : 100;
            let id,handler,timer,ready;
            try {
                if (loader.registerEvent && loader.unregisterEvent && listener && listener.on && listener.off) {
                    id=loader.registerEvent(path,'QYMultiplayer.Presets.'+d.deviceID);
                    if (Number.isInteger(id) && id>=0) {
                        ready=new Promise(resolve=>{
                            handler=(ids,data)=>{
                                if (!Array.isArray(ids) || !ids.includes(id)) return;
                                const result=parse(data);
                                if (result!==undefined) resolve(result);
                            };
                        });
                        listener.on('OnGlobalStoreEvent',handler);
                    }
                }
                await deadline(host.Coherent.call('requestData',root+'FetchDevicePresets',request(d)));
                const current=read();
                if (current!==undefined) return current;
                if (ready) {
                    const expired=new Promise(resolve=>{timer=setTimeout(resolve,wait);});
                    const result=await Promise.race([ready,expired]);
                    return result===undefined ? read() || null : result;
                }
                // Older hosts expose just the shared data, without event delivery.
                const end=Date.now()+wait;
                while (Date.now()<end) {
                    await new Promise(resolve=>setTimeout(resolve,Math.min(wait,125)));
                    const result=read();
                    if (result!==undefined) return result;
                }
                return null;
            } finally {
                clearTimeout(timer);
                if (handler) {
                    listener.off('OnGlobalStoreEvent',handler);
                    loader.unregisterEvent(path,id);
                }
            }
        }
        async actionData(d,action) {
            const query={gameActionID:action.id,gameContextID:action.context,DeviceID:d.deviceID};
            const path=root+'FetchActionDataFromDevice',param=JSON.stringify(query);
            await deadline(this.host.Coherent.call('requestData',path,param));
            const item=this.host._globalDataLoader.getData(path+'/'+param);
            const row=item && item.value;
            if (!row || row.__Type!=='ActionData' || row.category!==1 || !row.info ||
                row.info.gameActionID!==action.id || row.info.gameContextID!==action.context ||
                row.info.displayName!==action.name || !Number.isInteger(row.flags) ||
                !Number.isFinite(row.overrideValue) || !Array.isArray(row.mapping) ||
                !Array.isArray(row.secondMapping)) throw new Error('Unknown game action');
            return row;
        }
        // This is deliberately not a general remapping API. Only the primary
        // Toggle nameplates slot of the same unlocked custom preset is editable.
        async setNameplates(d,profile,ids) {
            if (!profile || !profile.preset || !profile.action || !Array.isArray(ids) ||
                (ids.length && (!valid(d,ids) || duplicate(this.host,d,ids,'plates')))) return false;
            const action=profile.action;
            const devices=await this.devices();
            const same=devices.filter(item=>identity(item)===identity(d));
            if (same.length!==1 || same[0].deviceID!==d.deviceID) return false;
            const fresh=await this.native(d);
            if (!fresh || JSON.stringify(fresh.action)!==JSON.stringify(action) ||
                (ids.length && fresh.reserved.some(c=>matches(c,ids)) && !matches(action.primary,ids))) return false;
            const rows=await this.fetch('FetchDeviceKeys',d);
            if (!ids.every(id=>rows.some(k=>button(d,k) && k.keyID===id))) return false;
            const presets=await this.presets(d);
            const general=presets && presets[1];
            if (!general || general.type!==3 || general.locked!==false ||
                general.fileName!==profile.preset) return false;
            const before=await this.actionData(d,action);
            if (!matches(before.mapping,action.primary) || !matches(before.secondMapping,action.secondary)) return false;
            if (matches(before.mapping,ids)) return true;
            const payload=Object.assign(JSON.parse(request(d)),{
                gameActionID:action.id,gameContextID:action.context,Mapping:ids.slice(),
                ControlFlag:before.flags,OverrideValue:before.overrideValue,CurrentPreset:presets,isSecondary:false
            });
            await deadline(this.host.Coherent.call('requestData',root+'UpdateAction',JSON.stringify(payload)));
            for (const ms of [60,130,270,560]) {
                await new Promise(resolve=>setTimeout(resolve,ms));
                const after=await this.actionData(d,action);
                if (!matches(after.secondMapping,action.secondary)) return false;
                if (matches(after.mapping,ids)) {
                    const result=await this.native(d,true);
                    return !!(result && result.preset===profile.preset && result.action &&
                        result.action.id===action.id && result.action.context===action.context &&
                        matches(result.action.primary,ids) && matches(result.action.secondary,action.secondary));
                }
            }
            return false;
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
                const changed = (ids,value) => {
                    if (closed || !ids || ids.indexOf(id)<0) return;
                    if (!value || !Array.isArray(value.value)) return abort();
                    seen = true;
                    clearTimeout(timer);
                    receive(value.value);
                };
                // In MSFS 2024 input edges are dispatched on UI_GLOBAL_STORE.
                // A global Coherent subscription alone can miss every edge.
                const listener = this.bridge.listener;
                const direct = listener && listener.on && listener.off;
                if (direct) {
                    listener.on('OnGlobalValueChanged',changed);
                    sub={clear:()=>listener.off('OnGlobalValueChanged',changed)};
                } else sub=host.Coherent.on('OnGlobalValueChanged',changed);
                const initial = await this.fetch('FetchDeviceKeys',d);
                if (!closed && !seen) receive(initial);
                // On some legacy panel hosts query notifications are suspended.
                // Only resample if MSFS hasn't supplied an event for this device.
                const sample = async () => {
                    if (closed || seen) return;
                    try {
                        const keys = await this.fetch('FetchDeviceKeys',d);
                        if (!seen) receive(keys);
                        if (!closed && !seen) timer = setTimeout(sample,direct ? 1500 : 16);
                    } catch (_) { abort(); }
                };
                if (!closed && !seen) timer = setTimeout(sample,direct ? 1500 : 32);
            };
            start().catch(abort);
            return stop;
        }
    }
    return {Controls,Recorder,Trigger,button,valid,keyboard,identity,labels,conflicts,load,save,request,matches,
        actionOf,binding,duplicate,localPlates,nativeBindings};
});
