/* Give the shortcuts their own lifecycle. Do not watch inputs without a binding. */
(function () {
    'use strict';
    class MultiplayerKeysPanel extends TemplateElement {
        connectedCallback() {
            super.connectedCallback();
            if (this.service) return;
            this.service = new window.QYShortcuts.Service(window);
            const frame = this.querySelector('ingame-ui');
            this.zeroRect = () => {
                Coherent.trigger('UPDATE_PANEL_RECT','PANEL_QY_MULTIPLAYER_KEYS',0,0,0,0);
            };
            frame.addEventListener('panelActive',this.zeroRect);
            this.zeroRect();
            if (typeof RegisterToolBarListener === 'function') {
                this.toolbar = RegisterToolBarListener(()=>{
                    if (!this.service) return;
                    Coherent.call('TOOLBAR_BUTTON_ENABLE','PANEL_QY_MULTIPLAYER_KEYS',false);
                    this.zeroRect();
                });
            }
        }
        disconnectedCallback() {
            if (this.service) {
                this.querySelector('ingame-ui').removeEventListener('panelActive',this.zeroRect);
                this.service.remove();
                this.service = null;
            }
            super.disconnectedCallback();
        }
    }
    window.customElements.define('ingamepanel-qymultiplayer-keys',MultiplayerKeysPanel);
    checkAutoload();
})();
