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
    // Embedded SVGs use the current Coherent view's foreground color.
    const check = '<svg viewBox="0 0 20 20" aria-hidden="true"><path stroke-width="2.6" d="M4.5 10.5 8.3 14l7.2-8"/></svg>';
    const lock = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="8.5" width="12" height="9" rx="1.8"/><path d="M6.4 8.5V6a3.6 3.6 0 0 1 7.2 0v2.5M10 12v2"/></svg>';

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
            this.buttons = q.ids.map((id, index) => {
                const btn = body.querySelector('[data-mode="' + id + '"]');
                const press = () => this.control.choose(id);
                btn.addEventListener('click', press);

                return {btn, id, press, detail: btn.querySelector('.qmp-detail'), mark: btn.querySelector('.qmp-affordance')};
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
                this.buttons.forEach((row,i) => label(row.btn.querySelector('strong'), t.modes[i]));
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
                    this.control.hide();
                } else {
                    this.fit();
                    if (!this.control.visible && !frame.qyService) shortcuts.ensureService(window,bridge);
                    this.control.open();
                }
            };
            this.closePanel = () => {
                if (!this.control) return;
                if (this.moving && this.drag) this.drag.dragEnd();
                if (this.control.visible) this.control.hide();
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
            const count = editing && this.keys.expanded ? Math.min(8,this.keys.devices.length) : 0;
            const settingsHeight = count ? 6.84 + count*2.26 : 13.65;
            const height = Math.ceil(pixels * (this.folded ? 2.6 : editing ? settingsHeight : 10.1));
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
            this.buttons.forEach((row, index) => {
                const selected = !!state && state.current === row.id;
                const disabled = !q.allowed(state, row.id);
                const unavailable = disabled && !selected && !!state;
                row.btn.disabled = disabled || pending;
                row.btn.setAttribute('aria-pressed', String(selected));
                row.btn.classList.toggle('locked', unavailable);
                row.btn.classList.toggle('pending', target === row.id);
                label(row.detail, unavailable ? t.locked : t.details[index]);
                const symbol = selected ? check : unavailable ? lock : '';
                if (row.symbol !== symbol) {
                    row.mark.innerHTML = symbol;
                    row.symbol = symbol;
                }
            });
            let message = status === 'ready' ? '' : t[status];
            let warning = !pending && !!message;
            if (status === 'writing') message = message.replace('{mode}', t.modes[q.ids.indexOf(target)]);
            if (!message && state) {
                if (state.blocked || !q.ids.some(id => q.allowed(state, id))) {
                    message = t.blocked;
                    warning = true;
                } else if (!state.current) {
                    message = t.unknown;
                    warning = true;
                } else if (!q.ids.includes(state.current)) {
                    message = t.other;
                }
            }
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
                this.buttons.forEach(row => row.btn.removeEventListener('click', row.press));
                window.removeEventListener('resize', this.resize);
                this.control = this.body = null;
            }
            super.disconnectedCallback();
        }
    }
    return MultiplayerPanel;
});
