(function (context, make) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = make;
    else context.QYShortcuts = make(context.QYKeys,context.QYFlight);
})(this, function (keys,q) {
    'use strict';
    const bus = 'JS_LISTENER_TOOLBAR_PANELS';
    const topic = 'QY_MULTIPLAYER_BINDINGS_1';
    const serviceId = 'PANEL_QY_MULTIPLAYER_KEYS';
    // MSFS may restore a new custom panel as visible in the toolbar but
    // inactive, even with buttonVisible=false in its descriptor.
    async function ensureService(host,bridge) {
        if (!host.Coherent || !host.RegisterToolBarListener || !bridge) return false;
        try {
            await bridge.connect();
            const item = host._globalDataLoader.getData('Game/InGamePanels/ToolBarPanels');
            const row = item && Array.isArray(item.value) && item.value.find(v=>
                v && v.panelData && v.panelData.id===serviceId);
            if (!row) return false;
            if (['Invisible','Unset'].includes(row.panelData.state)) {
                await Promise.resolve(host.Coherent.call('TOOLBAR_BUTTON_TOGGLE',serviceId,true));
            }
            if (row.buttonData && row.buttonData.buttonVisible) {
                await Promise.resolve(host.Coherent.call('TOOLBAR_BUTTON_ENABLE',serviceId,false));
            }
            return true;
        } catch (_) { return false; }
    }
    function announce(host,action) {
        host.Coherent.trigger('TRIGGER_EVENT_TO_ALL_SUBSCRIBERS',bus,topic,JSON.stringify(action));
    }
    function listen(host,callback) {
        return host.Coherent.on(topic,data => {
            if (typeof data === 'string' && data[0] === '"') {
                try { data=JSON.parse(data); } catch (_) { return; }
            }
            callback(data);
        });
    }
    // Lives in a non-interactive flight view. The toolbar itself can be closed.
    class Service {
        constructor(host,bridge,notify) {
            this.host = host;
            this.bridge = bridge || new q.FlightBridge(host);
            this.ownsBridge = !bridge;
            this.controls = new keys.Controls(host,this.bridge);
            this.notify = notify || (()=>announce(host,'changed'));
            this.stops = [];
            this.epoch = 0;
            this.last = 0;
            this.busy = false;
            this.onStore = () => this.reload();
            this.channel = listen(host,msg=>{
                if (msg === 'editing') this.edit(true);
                if (msg === 'resume' && this.suspended) this.edit(false);
                if (msg === 'reload') this.reload();
            });
            host.document.addEventListener('dataStorageReady',this.onStore);
            this.reload();
        }
        clear() {
            ++this.epoch;
            clearTimeout(this.retry);
            this.stops.splice(0).forEach(stop=>stop());
        }
        edit(active) {
            if (this.destroyed) return;
            const changed = !!this.suspended !== !!active;
            this.suspended = active;
            clearTimeout(this.lease);
            if (active) {
                if (changed) this.clear();
                // A window can disappear during a device scan.
                this.lease = setTimeout(()=>this.edit(false),6500);
            } else this.reload();
        }
        reloadSoon(delay=130) {
            clearTimeout(this.retry);
            if (!this.destroyed) this.retry = setTimeout(()=>this.reload(),delay);
        }
        async reload() {
            this.clear();
            const rev = this.epoch;
            if (this.destroyed || this.suspended) return;
            const config = keys.load(this.host);
            if (!config.length) return;
            try {
                const devices = await this.controls.devices();
                if (this.epoch !== rev) return;
                let missing = false;
                for (const record of config) {
                    const matches = devices.filter(d=>keys.identity(d)===record.device);
                    if (matches.length !== 1) { missing = true; continue; }
                    const d = matches[0];
                    if (!keys.valid(d,record.ids)) continue;
                    const edge = new keys.Trigger(d,record.ids);
                    this.stops.push(this.controls.watch(d,rows=>{
                        if (this.epoch !== rev) return;
                        if (!rows.length) { this.reloadSoon(4000); return; }
                        if (edge.feed(rows)) this.toggle();
                    },()=>this.reloadSoon(4000)));
                }
                if (missing) this.reloadSoon(8000);
            } catch (_) { if (this.epoch === rev) this.reloadSoon(4000); }
        }
        async toggle() {
            const now = Date.now();
            if (this.busy || this.suspended || this.destroyed || now-this.last<400) return;
            const doc = this.host.document;
            if (doc.activeElement && (/^(INPUT|TEXTAREA)$/.test(doc.activeElement.tagName) ||
                doc.activeElement.isContentEditable)) return;
            const initial = this.bridge.read();
            if (initial && initial.blocked) return;
            const rev = this.epoch;
            this.busy = true;
            this.last = now;
            try {
                await this.bridge.refresh();
                const state = this.bridge.read();
                if (rev !== this.epoch || !state || !state.current || state.blocked) return;
                if (initial && initial.current && state.current !== initial.current) return;
                const id = state.current === q.ids[0] ? q.ids[1] : q.ids[0];
                if (!q.allowed(state,id)) return;
                await this.bridge.select(id);
                await this.bridge.refresh();
                for (const ms of [0,120,260,540]) {
                    if (ms) await new Promise(r=>setTimeout(r,ms));
                    if (this.destroyed) return;
                    const result = this.bridge.read();
                    if (result && result.current === id) break;
                }
            } catch (_) { /* Always re-read the real selection. */ }
            finally {
                if (!this.destroyed) this.notify();
                this.busy = false;
            }
        }
        remove() {
            this.destroyed = true;
            clearTimeout(this.lease);
            this.clear();
            this.channel.clear();
            this.host.document.removeEventListener('dataStorageReady',this.onStore);
            if (this.ownsBridge) this.bridge.dispose();
        }
    }
    const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M10 1h4l.55 2.85 1.85.79 2.41-1.61 2.16 2.16-1.61 2.41.79 1.85L23 10v4l-2.85.55-.79 1.85 1.61 2.41-2.16 2.16-2.41-1.61-1.85.79L14 23h-4l-.55-2.85-1.85-.79-2.41 1.61-2.16-2.16 1.61-2.41-.79-1.85L1 14v-4l2.85-.55.79-1.85-1.61-2.41 2.16-2.16L7.6 4.64l1.85-.79ZM12 7.7a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 1 0 0-8.6Z"/></svg>';
    class Picker {
        constructor(host,view,service) {
            this.host = host;
            this.view = view;
            this.service = service;
            this.controls = new keys.Controls(host,view.control.bridge);
            this.rev = 0;
            this.lookup = 0;
            this.checking = false;
            this.devices = [];
            this.allKeys = [];
            this.index = 0;
            this.draft = [];
            this.editing = false;
            this.t = view.strings;
            const body = view.body;
            this.list = body.querySelector('.qmp-list');
            this.panel = body.querySelector('#qmp-settings');
            this.el = {};
            for (const id of ['device','devices','device-name','scan','key','message','back','clear']) {
                this.el[id] = body.querySelector('#qmp-'+id);
            }
            const el = this.el;
            this.nav = host.document.createElement('button');
            this.nav.type = 'button';
            this.nav.id = 'qmp-bind';
            this.nav.className = 'nodrag auto-pointer-events';
            this.nav.innerHTML = icon;
            this.nav.onclick = () => this.editing ? this.hide() : this.show();
            this.attach = () => {
                const parent = body.querySelector('.qy-handle') ||
                    this.view.frame.querySelector('ingame-ui-header .icons, header');
                if (!parent) return;
                const first = parent.querySelector('.qy-fold, .Reduce, i');
                parent.insertBefore(this.nav,first && first.parentElement === parent ? first : parent.firstChild);
                if (this.headerWatch) this.headerWatch.disconnect();
            };
            this.headerWatch = new MutationObserver(this.attach);
            this.headerWatch.observe(view.frame,{childList:true,subtree:true});
            this.attach();
            el.device.onclick = () => this.dropdown(!this.expanded);
            el.device.onkeydown = e => {
                if (e.key==='ArrowDown' || e.key==='ArrowUp') {
                    e.preventDefault();
                    this.dropdown(true);
                    const active = el.devices.querySelector('[aria-selected=true]');
                    if (active) active.focus();
                } else if (e.key==='Escape' && this.expanded) {
                    e.preventDefault();
                    this.dropdown(false);
                }
            };
            el.devices.onkeydown = e => {
                if (e.key==='Escape') {
                    e.preventDefault();
                    this.dropdown(false);
                    el.device.focus();
                } else if (e.key==='ArrowUp' || e.key==='ArrowDown') {
                    e.preventDefault();
                    const items=Array.from(el.devices.querySelectorAll('button:not(:disabled)'));
                    const index=items.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
                    if (items.length) items[(index+items.length)%items.length].focus();
                }
            };
            el.key.innerHTML = '<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15.7 16.8 3a1.4 1.4 0 0 1 2 0l2.2 2.2a1.4 1.4 0 0 1 0 2L8.3 20 3 21zM14.6 5.3l4.1 4.1"/></svg>';
            this.keyLabel = el.key.querySelector('span');
            // A user can release the chord between mouse-down and click on
            // Cancel. Disarm on mouse-down and do not let that click re-arm.
            this.beforeClick = event => {
                this.dismiss = null;
                if (!this.scanning || event.button!==0) return;
                const target = event.target.closest('button');
                if (target===el.scan || target===el.key) this.dismiss = target;
                if (this.dismiss || target===el.back || target===this.nav ||
                    (target && target.matches('.qy-close,.qy-fold'))) this.cancelScan();
            };
            body.addEventListener('mousedown',this.beforeClick,true);
            el.scan.onclick = el.key.onclick = event => {
                const ignore = this.dismiss===event.currentTarget;
                this.dismiss = null;
                if (!ignore) this.scanning ? this.cancelScan() : this.scan();
            };
            this.onEscape = event => {
                if (!this.scanning || !(event.key==='Escape' || event.key==='Esc' || event.keyCode===27)) return;
                event.preventDefault();
                event.stopPropagation();
                this.cancelScan();
            };
            this.onLeave = () => this.cancelScan();
            this.onVisibility = () => { if (host.document.hidden) this.cancelScan(); };
            el.back.onclick = () => this.hide();
            el.clear.onclick = () => this.commit([]);
            el.message.onclick = () => {
                if (this.conflicts && this.conflicts.length > 1) {
                    this.conflictIndex = (this.conflictIndex+1)%this.conflicts.length;
                    this.paint();
                }
            };
            this.channel = listen(host,msg=>{
                if (msg === 'changed' && view.control) view.control.sync();
            });
            this.localize(view.strings);
        }
        get device() { return this.devices[this.index]; }
        get saved() {
            if (!this.device) return [];
            const record = keys.load(this.host).find(r=>r.device===keys.identity(this.device));
            return record ? record.ids : [];
        }
        localize(text) {
            this.t = text;
            const el = this.el;
            this.nav.title = this.editing ? text.back : text.settings;
            this.nav.setAttribute('aria-label',this.nav.title);
            this.nav.setAttribute('aria-expanded',String(this.editing));
            el.devices.setAttribute('aria-label',text.devices);
            el.back.textContent = text.back;
            el.clear.textContent = text.clear;
            this.panel.setAttribute('aria-label',text.toggle);
            if (this.editing) this.paint();
        }
        suspend(on) {
            clearInterval(this.renew);
            if (this.service) {
                this.service.edit(on);
                if (on) this.renew = setInterval(()=>this.service.edit(true),3000);
            } else {
                announce(this.host,on?'editing':'resume');
                if (on) this.renew = setInterval(()=>announce(this.host,'editing'),3000);
            }
        }
        async show() {
            if (this.editing || !this.view.control.visible) return;
            if (!this.service) ensureService(this.host,this.view.control.bridge);
            this.editing = true;
            this.cleared = false;
            this.list.hidden = true;
            this.panel.hidden = false;
            this.view.body.classList.add('qmp-editing');
            this.busy = true;
            this.error = '';
            this.localize(this.view.strings);
            this.view.fit();
            const rev = ++this.rev;
            try {
                const devices = await this.controls.devices();
                if (rev !== this.rev) return;
                this.devices = devices;
                if (!devices.length) throw new Error('No devices');
                const stored = keys.load(this.host);
                const current = devices.findIndex(d=>stored.some(r=>r.device===keys.identity(d)));
                await this.select(current < 0 ? 0 : current);
            } catch (_) {
                if (rev !== this.rev) return;
                this.error = this.t.unavailable;
                this.busy = false;
                this.paint();
            }
        }
        hide() {
            if (!this.editing) return;
            if (this.expanded) this.dropdown(false);
            this.stopScan();
            this.invalidateCheck();
            this.busy = false;
            this.editing = false;
            this.panel.hidden = true;
            this.list.hidden = false;
            this.view.body.classList.remove('qmp-editing');
            this.localize(this.view.strings);
            this.devices = [];
            this.allKeys = [];
            this.draft = [];
            this.view.fit();
            this.view.control.sync();
        }
        dropdown(expand) {
            if (expand && (!this.editing || this.scanning || !this.devices.length)) return;
            const e = this.el;
            this.expanded = !!expand;
            e.device.setAttribute('aria-expanded',String(this.expanded));
            this.panel.classList.toggle('choosing',this.expanded);
            e.devices.hidden = !this.expanded;
            e.devices.textContent = '';
            if (this.expanded) {
                this.devices.forEach((d,index)=>{
                    const option = this.host.document.createElement('button');
                    option.type = 'button';
                    option.className = 'qmp-device-option';
                    option.setAttribute('role','option');
                    option.setAttribute('aria-selected',String(index===this.index));
                    option.dataset.index = String(index);
                    option.innerHTML = '<span></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10l4 4 8-9"/></svg>';
                    option.firstElementChild.textContent=d.displayName;
                    option.title = d.displayName;
                    option.onclick=()=>{
                        this.dropdown(false);
                        if (index!==this.index) this.select(index);
                    };
                    e.devices.appendChild(option);
                });
            }
            this.view.fit();
            if (this.expanded) {
                const active = e.devices.querySelector('[aria-selected=true]');
                if (active) e.devices.scrollTop = Math.max(0,active.offsetTop-e.devices.clientHeight+active.offsetHeight);
            }
        }
        async select(index) {
            if (!this.devices.length || !this.editing) return;
            this.stopScan();
            this.invalidateCheck();
            this.index = (index+this.devices.length)%this.devices.length;
            this.cleared = false;
            this.draft = this.saved.slice();
            this.allKeys = [];
            this.conflicts = [];
            this.error = '';
            this.busy = true;
            this.paint();
            const rev = ++this.rev;
            try {
                const d = this.device;
                const data = await this.controls.fetch('FetchDeviceKeys',d);
                if (this.rev !== rev) return;
                this.allKeys = data.filter(k=>keys.button(d,k)).map(k=>({keyID:k.keyID,hTML:k.hTML}));
                if (!this.allKeys.length || this.devices.filter(v=>keys.identity(v)===keys.identity(d)).length!==1)
                    throw new Error('Unavailable device');
                await this.check();
            } catch (_) {
                if (this.rev !== rev) return;
                this.error = this.t.unavailable;
                this.busy = false;
                this.paint();
            }
        }
        stopScan() {
            ++this.rev;
            clearTimeout(this.timeout);
            const wasScanning = this.scanning;
            this.scanning = false;
            this.host.removeEventListener('keydown',this.onEscape,true);
            this.host.removeEventListener('blur',this.onLeave);
            this.host.removeEventListener('pagehide',this.onLeave);
            this.host.document.removeEventListener('visibilitychange',this.onVisibility);
            if (this.stop) this.stop();
            if (this.stopEscape) this.stopEscape();
            this.stop = null;
            this.stopEscape = null;
            this.captured = [];
            if (wasScanning) this.suspend(false);
        }
        cancelScan() {
            if (!this.scanning) return;
            this.stopScan();
            this.paint();
        }
        scan() {
            if (!this.editing || this.scanning || this.expanded || this.busy || !this.device || !this.allKeys.length) return;
            this.stopScan();
            const rev = this.rev;
            this.scanning = true;
            this.suspend(true);
            this.el.scan.blur();
            this.el.key.blur();
            this.host.addEventListener('keydown',this.onEscape,true);
            this.host.addEventListener('blur',this.onLeave);
            this.host.addEventListener('pagehide',this.onLeave);
            this.host.document.addEventListener('visibilitychange',this.onVisibility);
            this.error = '';
            const recorder = new keys.Recorder(this.device);
            this.paint();
            // Detached Coherent panels do not always receive DOM key events.
            // While binding a controller only Escape from the keyboard matters.
            const keyboard = this.devices.find(keys.keyboard);
            if (keyboard && !keys.keyboard(this.device)) {
                this.stopEscape = this.controls.watch(keyboard,rows=>{
                    if (rev===this.rev && rows.some(k=>k.keyID===27 && k.axisID===-1 && k.value>0))
                        this.cancelScan();
                });
            }
            this.stop = this.controls.watch(this.device,rows=>{
                if (rev!==this.rev) return;
                if (!rows.length) return this.cancelScan();
                const capture = recorder.feed(rows);
                if (!capture) return;
                if (capture.cancel) return this.cancelScan();
                if (!capture.done && keys.matches(this.captured,capture.ids)) return;
                this.captured = capture.ids;
                if (!capture.done) { this.paint(); return; }
                this.commit(capture.ids);
            },()=>{
                if (rev!==this.rev) return;
                this.error = this.t.unavailable;
                this.cancelScan();
            });
            this.timeout = setTimeout(()=>{ if (rev===this.rev) this.cancelScan(); },12000);
        }
        invalidateCheck() {
            ++this.lookup;
            this.checking = false;
            this.conflicts = [];
            this.conflictIndex = 0;
        }
        async check() {
            // Conflict queries can outlive the next scan. Cancelling a scan
            // keeps the previous binding's check, replacing it invalidates it.
            this.invalidateCheck();
            const lookup = this.lookup;
            this.busy = false;
            this.checking = this.draft.length>0;
            this.error = '';
            this.paint();
            if (!this.checking) return;
            const found = await this.controls.check(this.device,this.draft.slice());
            if (lookup!==this.lookup || !this.editing) return;
            this.conflicts = found;
            this.checking = false;
            this.paint();
        }
        commit(ids) {
            if (!this.editing || this.busy || !this.device || this.expanded ||
                (ids.length ? !this.scanning : this.scanning)) return;
            // Persist synchronously on release, before a close or device change
            // can cancel the slower conflict lookup. Never save a partial chord.
            const wasScanning = this.scanning;
            const stored = keys.save(this.host,this.device,ids);
            this.stopScan();
            if (!stored) {
                this.draft = this.saved.slice();
                this.error = this.t.saveFailed;
                this.paint();
                return;
            }
            this.draft = ids.slice();
            this.cleared = !ids.length;
            if (!wasScanning && this.service) this.service.reload();
            else if (!this.service) announce(this.host,'reload');
            return this.check();
        }
        paint() {
            const e = this.el, t = this.t, d = this.device, scan = this.scanning;
            const ids = scan ? this.captured : this.draft;
            const showConflicts = !this.busy && !this.checking && !scan && ids.length>0;
            const list = this.conflicts;
            const warning = showConflicts && (!list || list.length);
            e['device-name'].textContent = d ? d.displayName : (this.busy?t.reading:t.unavailable);
            e.device.title = e['device-name'].textContent;
            e.device.disabled = !this.devices.length || !!scan;
            this.keyLabel.textContent = ids.length ? keys.labels(this.allKeys,ids) : (scan?t.press:t.unassigned);
            e.key.title = (scan?t.cancel:t.scan)+' · '+this.keyLabel.textContent;
            e.key.setAttribute('aria-label',e.key.title);
            e.key.setAttribute('aria-pressed',String(!!scan));
            e.scan.textContent = scan?t.cancel:t.scan;
            e.key.disabled = e.scan.disabled = !!(this.busy || !d || !this.allKeys.length || this.error===t.unavailable);
            e.clear.disabled = !!(this.busy || scan || !this.draft.length);
            this.panel.classList.toggle('scanning',!!scan);
            const index = this.conflictIndex || 0;
            const count = list && list.length>1 ? ' ('+(index+1)+'/'+list.length+')' : '';
            const status = this.error || (scan ? t.warning : this.busy ? t.reading :
                this.checking ? t.assigned+'  ·  '+t.conflict+'…' :
                !ids.length ? (this.cleared ? t.cleared : t.toggle) : !list ? t.checkFailed :
                list.length ? t.conflict + count + ' · ' + list[index] :
                t.assigned + '  ·  ' + t.noConflict);
            e.message.textContent = status;
            e.message.title = showConflicts && list && list.length ? list.join('\n') : status;
            e.message.disabled = !(showConflicts && list && list.length>1);
            e.message.classList.toggle('caution',!!(scan || warning || this.error));
        }
        remove() {
            this.hide();
            this.view.body.removeEventListener('mousedown',this.beforeClick,true);
            this.headerWatch.disconnect();
            this.channel.clear();
            this.nav.remove();
            Object.keys(this.el).forEach(k=>{this.el[k].onclick=null;this.el[k].onkeydown=null;});
        }
    }
    return {Service,Picker,ensureService};
});
