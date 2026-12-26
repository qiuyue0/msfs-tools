/* Give the shortcuts their own lifecycle. Do not watch inputs without a binding. */
(function () {
    'use strict';
    const helperId = 'PANEL_QY_MULTIPLAYER_KEYS';
    class MultiplayerKeysPanel extends TemplateElement {
        connectedCallback() {
            super.connectedCallback();
            if (this.service) return;
            this.service = new window.QYShortcuts.Service(window);
            const frame = this.querySelector('ingame-ui');
            this.toolbarReady = false;
            // MSFS can restore a visible toolbar slot for a non-managed panel.
            // Keep the listener running and remove only our helper's button.
            this.conceal = () => {
                if (!this.service) return;
                Coherent.trigger('UPDATE_PANEL_RECT',helperId,0,0,0,0);
                if (this.toolbarReady) Coherent.call('TOOLBAR_BUTTON_ENABLE',helperId,false);
            };
            frame.addEventListener('panelActive',this.conceal);
            this.conceal();
            if (typeof RegisterToolBarListener === 'function') {
                this.toolbar = RegisterToolBarListener(()=>{
                    if (!this.service) return;
                    this.toolbarReady = true;
                    this.conceal();
                });
            }
        }
        disconnectedCallback() {
            if (this.service) {
                this.querySelector('ingame-ui').removeEventListener('panelActive',this.conceal);
                if (this.toolbar && this.toolbar.unregister) this.toolbar.unregister();
                this.toolbar = null;
                this.toolbarReady = false;
                this.service.remove();
                this.service = null;
            }
            super.disconnectedCallback();
        }
    }
    window.customElements.define('ingamepanel-qymultiplayer-keys',MultiplayerKeysPanel);
    checkAutoload();
})();
