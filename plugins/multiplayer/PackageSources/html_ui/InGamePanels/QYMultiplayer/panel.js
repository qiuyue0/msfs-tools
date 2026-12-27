(function (makePanel) {
    'use strict';
    if (typeof module === 'object' && module.exports) {
        module.exports = makePanel;
    } else {
        window.customElements.define('ingamepanel-qymultiplayer',
            makePanel(TemplateElement, window.QYFlight, window.Coherent, null, window.QYText, window.QYShortcuts));
        checkAutoload();
    }
})(function (Base, q, translation, existingBridge, getText, shortcuts) {
    'use strict';
    function label(node, value) {
        if (node.textContent !== value) node.textContent = value;
    }

    class MultiplayerPanel extends Base {
        connectedCallback() {
            super.connectedCallback();
            if (this.control) return;
            const frame = this.frame = this.querySelector('ingame-ui');
            const body = this.body = this.querySelector('#qmp');
            this.strings = getText(window, translation);
            this.physical = frame.qyPhysical || frame;
            const caption = this.caption = body.querySelector('.qy-caption');
            const exit = body.querySelector('.qy-close');
            const fold = body.querySelector('.qy-fold');
            const restore = body.querySelector('.qy-restore');
            exit.onclick = () => {
                if (this.keys) this.keys.cancelScan();
                frame.closePanel();
            };
            fold.onclick = () => this.fold(true);
            restore.onclick = () => this.fold(false);
            if (typeof DragDropHandler !== 'undefined') {
                this.drag = new DragDropHandler(this.physical,
                    {dragElement:caption,handleByGame:true,saving:false});
                this.drag.OnDragStart(() => {
                    this.moving = true;
                    this.physical.isDragging = true;
                    if (this.physical.attached && this.physical.detachPanel) this.physical.detachPanel();
                });
                this.drag.OnDragEnd(() => {
                    this.moving = false;
                    this.physical.isDragging = false;
                    if (this.physical.sendRect) this.physical.sendRect();
                });
            }
            this.status = body.querySelector('#qmp-status');
            this.footer = body.querySelector('.qmp-footer');
            const reload = this.reload = body.querySelector('#qmp-refresh');

            const bridge = existingBridge || new q.FlightBridge(window);
            this.control = new q.Controller(bridge, (state, status, target) => this.paint(state, status, target));
            this.buttons = q.actions.map(id => {
                const btn = body.querySelector('[data-action="' + id + '"]');
                const link = btn.parentElement.querySelector('.qmp-shortcut');
                const press = () => this.control.toggle(id);
                btn.addEventListener('click',press);
                link.onclick = () => {
                    const entry = this.keys.shortcuts[id];
                    this.keys.show(id,entry && entry.device);
                };
                return {btn,id,press,link,detail:btn.querySelector('.qmp-detail')};
            });
            this.live = body.querySelector('.qmp-live');
            this.modes = q.ids.map(id=>{
                const button=body.querySelector('[data-mode="'+id+'"]');
                button.onclick=()=>this.control.choose(id);
                return button;
            });
            this.localize = () => {
                const t = this.strings = getText(window, translation);
                body.setAttribute('lang',t.language);
                label(caption,t.title);
                [[exit,t.close],[fold,t.minimize],[restore,t.restore]].forEach(pair=>{
                    pair[0].title = pair[1];
                    pair[0].setAttribute('aria-label',pair[1]);
                });
                body.querySelector('.qmp-list').setAttribute('aria-label',t.title);
                this.buttons.forEach(row=>label(row.btn.querySelector('strong'),t.actions[row.id]));
                this.modes.forEach((button,i)=>label(button,t.modes[i]));
                reload.title = t.refresh;
                reload.setAttribute('aria-label', t.refresh);
                if (this.control.visible) this.paint(this.control.state,this.control.status,this.target);
                if (this.keys) this.keys.localize(t);
            };
            this.keys = new shortcuts.Picker(window,this,frame.qyService);
            this.localize();
            this.retry = () => this.control.refresh();
            this.resize = () => this.fit();
            this.visibility = () => {
                if (!this.control) return;
                if (['panelInvisible', 'panelInactive', 'minimized', 'hide'].some(c => frame.classList.contains(c))) {
                    this.closePanel();
                } else if (this.folded) {
                    this.keys.stopPreview();
                    this.control.hide();
                } else {
                    this.fit();
                    if (!this.control.visible && !frame.qyService) shortcuts.ensureService(window,bridge);
                    this.control.open();
                    this.keys.startPreview();
                }
            };
            this.closePanel = () => {
                if (!this.control) return;
                if (this.moving && this.drag) this.drag.dragEnd();
                if (this.control.visible) this.control.hide();
                this.keys.stopPreview();
                this.keys.hide();
                if (this.folded) {
                    this.folded = false;
                    this.body.classList.remove('qmp-icon-only');
                    this.body.querySelector('.qy-restore').hidden = true;
                    this.frame.classList.remove('qy-mini');
                }
                this.sizeStamp = '';
            };
            reload.addEventListener('click', this.retry);
            frame.addEventListener('panelActive', this.visibility);
            frame.addEventListener('panelInactive', this.closePanel);
            frame.addEventListener('OnResize', this.resize);
            window.addEventListener('resize', this.resize);
            if (window.MutationObserver) {
                this.langWatch = new MutationObserver(this.localize);
                this.langWatch.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
                this.classes = new MutationObserver(this.visibility);
                this.classes.observe(frame, {attributes: true, attributeFilter: ['class']});
            }
            if (window.ResizeObserver) {
                this.box = new ResizeObserver(this.resize);
                this.box.observe(body);
            }
            this.visibility();
        }
        fold(value) {
            if (value && this.keys.editing) this.keys.hide();
            this.folded = !!value;
            this.body.classList.toggle('qmp-icon-only',this.folded);
            this.body.querySelector('.qy-restore').hidden = !this.folded;
            this.frame.classList.toggle('qy-mini',this.folded);
            this.fit();
            this.visibility();
        }
        fit() {
            if (!this.body || !this.control || this.moving) return;
            const outer = this.physical;
            const h = Number(window.viewportScreenHeight || window.unscaledScreenHeight ||
                window.screenHeight || window.screen.height) || 1080;
            const editing = !!(this.keys && this.keys.editing);
            const base = Math.max(11.5,16*h/1080);
            const w = Math.max(200,window.innerWidth || 367);
            const pixels = Math.min(base,w / 18.1);
            const list = editing && this.keys.expanded;
            const settingsHeight = list==='action' ? 6.84+q.actions.length*2.26 :
                list==='device' ? 9.34+Math.min(8,this.keys.devices.length)*2.26 : 16.15;
            const mainHeight = 13.2 + (this.footer.hidden ? 0 : 2.24);
            const height = Math.ceil(pixels * (this.folded ? 2.6 : editing ? settingsHeight : mainHeight));
            const font = pixels.toFixed(2)+'px';
            const signature = [this.folded,editing,height,font,w].join('/');
            if (this.body.style.fontSize !== font) this.body.style.fontSize = font;
            if (this.sizeStamp !== signature) {
                this.sizeStamp = signature;
                if (this.frame.qySize) this.frame.qySize(height,this.folded);
                else {
                    this.frame.style.setProperty('--qy-height',height+'px');
                    if (outer.sendRect && outer.active && outer.visible) outer.sendRect();
                }
            }
            label(this.caption, editing ? this.strings.settings : this.strings.title);
            const rect = this.body.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const key = this.caption.textContent + '/' + rect.width + '/' + font;
            if (this.captionKey !== key && this.caption.clientWidth > 0) {
                this.captionKey = key;
                this.caption.style.fontSize = '';
                const ratio = (this.caption.clientWidth-2) / this.caption.scrollWidth;
                if (ratio < .99) this.caption.style.fontSize = Math.max(.82,1.31*ratio).toFixed(3)+'em';
                this.caption.title = this.caption.textContent;
            }
            this.body.classList.toggle('compact',rect.width < pixels*21);
            this.body.classList.toggle('tight',!this.footer.hidden || rect.height < pixels*9);
        }
        paint(state, status, target) {
            this.target = target;
            const t = this.strings;
            const pending = status === 'reading' || status === 'writing';
            this.body.setAttribute('aria-busy', String(pending));
            this.reload.disabled = pending;
            const activeLive = !!state && state.current==='MULTIPLAYERLIVE';
            this.live.hidden = !activeLive;
            this.modes.forEach((button,i)=>{ button.disabled=pending || !q.allowed(state,q.ids[i]); });
            for (const row of this.buttons) {
                const id=row.id, info=q.controlState(state,id);
                const range=id==='players', live=range && activeLive;
                const offline=range && state && state.settings && state.settings.online && !state.settings.online.value;
                const key=this.keys.shortcuts[id];
                const showKey=!!key && !info.disabled && !live;
                const pendingRow=target===id || (range && q.ids.includes(target));
                row.btn.disabled=info.disabled || pending || live;
                row.btn.setAttribute('aria-checked',String(info.value===true));
                row.btn.classList.toggle('locked',info.disabled && !live);
                row.btn.classList.toggle('unknown',info.value===null);
                row.btn.classList.toggle('pending',pendingRow);
                row.btn.classList.toggle('external',live);
                let detail=info.value ? t.on : t.off;
                if (live) detail=t.live;
                else if (offline) detail=t.modes[0];
                else if (range && q.waitingForModes(state)) {
                    const availability=this.control.modeRetries<6 ? t.modeRefresh : t.locked;
                    detail=info.value===null ? availability : t.modes[info.value?1:0]+' · '+availability;
                }
                else if (info.disabled) detail=info.value===null && pending ? t.reading : t.locked;
                else if (range) detail=t.modes[info.value?1:0];
                const setting=state && state.settings && state.settings[id];
                const air=setting && setting.title==='TT:MENU.AIR_TRAFFIC_SHOW_NAMEPLATES';
                row.btn.title=air ? t.air : offline ? t.actions.online+' · '+t.off :
                    range && info.value!==null ? t.details[info.value?1:0] : detail;
                row.btn.setAttribute('aria-label',t.actions[id]+' · '+detail);
                label(row.detail,showKey ? '\u00a0' : detail);
                row.link.hidden=!showKey;
                row.link.disabled=pending;
                if (showKey) {
                    const value=(range ? detail+' · ' : '')+key.label;
                    label(row.link.firstElementChild,value);
                    row.link.title=t.actions[id]+' · '+t.scan+' · '+value;
                    row.link.setAttribute('aria-label',row.link.title);
                }
            }
            let message = status==='ready' ? '' : t[status];
            if (status==='writing') message=t.writing.replace('{mode}',t.actions[target] || t.actions.players);
            if (!message && state) {
                if (state.blocked) message=t.blocked;
                else if (!state.current) message=t.unknown;
                else if (!state.settings || !state.settings.plates || !state.settings.online) message=t.unavailable;
            }
            const warning=!pending && !!message;
            label(this.status, message || '');
            this.status.classList.toggle('caution', warning);
            this.footer.hidden = !message || (pending && !!state);
            this.fit();
        }
        disconnectedCallback() {
            if (this.control) {
                if (this.moving && this.drag) this.drag.dragEnd();
                if (this.drag) this.drag.release();
                this.keys.remove();
                this.control.destroy();
                if (this.classes) this.classes.disconnect();
                if (this.langWatch) this.langWatch.disconnect();
                if (this.box) this.box.disconnect();
                this.frame.removeEventListener('panelActive', this.visibility);
                this.frame.removeEventListener('panelInactive', this.closePanel);
                this.frame.removeEventListener('OnResize', this.resize);
                this.reload.removeEventListener('click', this.retry);
                this.buttons.forEach(row=>{row.btn.removeEventListener('click',row.press);row.link.onclick=null;});
                this.modes.forEach(button=>{button.onclick=null;});
                window.removeEventListener('resize', this.resize);
                this.control = this.body = null;
            }
            super.disconnectedCallback();
        }
    }
    return MultiplayerPanel;
});
