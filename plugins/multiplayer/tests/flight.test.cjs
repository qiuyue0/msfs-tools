'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {ids, allowed, snapshot, FlightBridge, Controller} =
    require('../PackageSources/html_ui/InGamePanels/QYMultiplayer/flight.js');
const [OFF, ALL] = ids;
const LIVE = 'MULTIPLAYERLIVE';
const root = 'Game/CurrentFlight/';
const setter = root + 'SetFlightConditionConfiguration';

function makeHost() {
    const calls = [];
    const state = {
        multiplayer: [LIVE, ALL, OFF].map(id => ({id, selected: id === ALL, disabled: id === LIVE})),
        airtraffic: [{id: 'AIRTRAFFICOFF', selected: true}],
        weather: [{id: 'WEATHERLIVE', selected: true}]
    };
    const values = {
        [root + 'FlightConditions']: state,
        [root + 'GameFlight/isLiveTime']: false,
        [root + 'GameFlight/isLiveWeather']: true,
        'Elements/FlightConditions/InteractionBlocked': false
    };
    const loader = { getData: key => ({value: values[key]}) };
    function setMode(mode) {
        state.multiplayer.forEach(item => { item.selected = item.id === mode; });
    }
    const host = {
        values, state, calls, loader, setMode, releases: 0, seen: 0, shared: false,
        RegisterViewListener(name, cb, singleton) {
            assert.equal(name, 'UI_GLOBAL_STORE');
            assert.equal(singleton, true);
            this.seen++;
            queueMicrotask(() => { this._globalDataLoader = loader; cb(); });
            return {unregister() { host.releases++; }};
        },
        ViewListener: {g_ViewListenersMgr: {getListenerByName() { return host.shared; }}},
        Coherent: {call: async (method, key, id) => {
            assert.equal(method, 'requestData');
            calls.push([key, id]);
            if (key === setter) setMode(id);
            else {
                assert.equal(key, root + 'UpdateFlightConditions');
                assert.equal(id, '');
            }
        }}
    };
    return host;
}

async function start(t, host = makeHost()) {
    const bridge = new FlightBridge(host);
    const renders = [];
    const c = new Controller(bridge, (state, status, id) => renders.push([state && state.current, status, id]));
    t.after(() => c.destroy());
    await c.open();
    return {c, host, bridge, renders};
}

test('uses native ids even when MSFS lists Live, All, Off in a different order', () => {
    const h = makeHost();
    const s = snapshot(h.loader);
    assert.equal(s.current, ALL);
    assert.deepEqual(ids, ['MULTIPLAYEROFF','MULTIPLAYERALL']);
    assert.ok(!('liveTime' in s));
    assert.ok(allowed(s, OFF));
    assert.ok(!allowed(s, LIVE));
    h.setMode(OFF);
    assert.equal(snapshot(h.loader).current, OFF);
    assert.equal(s.current, ALL);
});

test('Off and All are the only permitted writes even with other modes unlocked', async t => {
    const {host, c, renders} = await start(t);
    assert.equal(c.state.current, ALL);
    await c.choose(OFF);
    assert.equal(c.state.current, OFF);
    await c.choose(ALL);
    await c.choose(LIVE);
    assert.equal(c.status, 'ready');
    assert.equal(c.state.current, ALL);
    host.values[root + 'GameFlight/isLiveTime'] = true;
    host.state.multiplayer[0].disabled = false;
    c.sync();
    await c.choose(LIVE);
    assert.equal(c.state.current, ALL);
    await assert.rejects(c.bridge.select(LIVE), /locked/);
    host.setMode(LIVE);
    c.sync();
    assert.equal(c.state.current, LIVE);
    assert.equal(allowed(c.state, LIVE), false);
    assert.deepEqual(host.calls.map(([k, v]) => k === setter ? v : 'refresh'),
        ['refresh', OFF, 'refresh', ALL, 'refresh']);
    assert.deepEqual(renders.find(row => row[1] === 'writing'), [ALL, 'writing', OFF]);
    assert.equal(host.state.weather[0].selected, true);
    assert.equal(host.state.airtraffic[0].selected, true);
});

test('an external Live selection can switch directly to either enabled mode without changing time or weather', async t => {
    const {host,c} = await start(t);
    host.state.multiplayer[0].disabled = false;
    host.values[root + 'GameFlight/isLiveTime'] = true;
    for (const target of [OFF,ALL]) {
        host.setMode(LIVE);
        c.sync();
        assert.equal(c.state.current,LIVE);
        assert.ok(allowed(c.state,target));
        await c.choose(target);
        assert.equal(c.state.current,target);
        assert.equal(c.status,'ready');
    }
    host.setMode(LIVE);
    host.state.multiplayer[1].disabled = true;
    c.sync();
    await c.choose(ALL);
    assert.equal(c.status,'locked');
    assert.equal(c.state.current,LIVE);
    assert.deepEqual(host.calls.filter(([k])=>k===setter).map(row=>row[1]),[OFF,ALL]);
    assert.equal(host.values[root + 'GameFlight/isLiveTime'],true);
    assert.equal(host.values[root + 'GameFlight/isLiveWeather'],true);
    assert.equal(host.state.weather[0].selected,true);
});

test('preflight checks block stale, disabled, unknown and duplicate clicks', async t => {
    const {c, host} = await start(t);
    for (const id of [ALL, LIVE, 'WEATHERLIVE', 'AIRTRAFFICLIVE', 'RESET_GAME_FLIGHT', '__proto__', '']) {
        await c.choose(id);
    }
    host.state.multiplayer[2].disabled = true;
    await c.choose(OFF);
    host.state.multiplayer[2].disabled = false;
    host.values['Elements/FlightConditions/InteractionBlocked'] = true;
    await c.choose(OFF);
    assert.equal(host.calls.length, 1);
    assert.equal(c.state.current, ALL);
    host.values['Elements/FlightConditions/InteractionBlocked'] = false;
    await Promise.all([c.choose(OFF), c.choose(ALL), c.choose(OFF), c.refresh()]);
    assert.equal(host.calls.filter(([k]) => k === setter).length, 1);
});

test('missing data, duplicated ids or ambiguous selection cannot be guessed', () => {
    assert.equal(snapshot(null), null);
    assert.equal(snapshot({ getData: () => null }), null);
    const h = makeHost();
    h.state.multiplayer[2].selected = true;
    assert.equal(snapshot(h.loader), null);
    h.setMode(ALL);
    h.state.multiplayer.push(h.state.multiplayer[0]);
    assert.equal(snapshot(h.loader), null);
    h.state.multiplayer = [{id: OFF, selected: true}];
    assert.equal(allowed(snapshot(h.loader), OFF), false);
    assert.equal(allowed(snapshot(h.loader), LIVE), false);
});

test('delayed native update does not produce an optimistic checkmark', async t => {
    const {c, host, renders} = await start(t);
    host.Coherent.call = async (_, key, id) => {
        if (key === setter) setTimeout(() => host.setMode(id), 55);
    };
    const pending = c.choose(OFF);
    assert.equal(c.state.current, ALL);
    await pending;
    assert.deepEqual(renders.at(-1), [OFF, 'ready', null]);
});

test('ack without a change keeps real selection and warns', async t => {
    const {c, host} = await start(t);
    host.Coherent.call = async () => true;
    await c.choose(OFF);
    assert.equal(c.state.current, ALL);
    assert.equal(c.status, 'unconfirmed');
    assert.equal(c.busy, false);
});

test('failed bridge can recover, never chooses a local default', async t => {
    const host = makeHost();
    const register = host.RegisterViewListener;
    host.RegisterViewListener = null;
    const {c} = await start(t, host);
    assert.equal(c.status, 'unavailable');
    assert.equal(c.state, null);
    host.RegisterViewListener = register;
    await c.refresh();
    assert.equal(c.state.current, ALL);
    host.Coherent.call = () => Promise.reject(new Error('native request rejected'));
    await c.choose(OFF);
    assert.equal(c.status, 'unconfirmed');
    assert.equal(c.state.current, ALL);
});

test('hiding cancels timers and stale responses, reopening re-reads current state', async t => {
    const {c, host, renders} = await start(t);
    const original = host.Coherent.call;
    let resolve;
    host.Coherent.call = () => new Promise(done => { resolve = done; });
    const pending = c.choose(OFF);
    c.hide();
    assert.equal(c.interval, null);
    const n = renders.length;
    resolve();
    await pending;
    await c.choose(OFF);
    c.sync();
    assert.equal(renders.length, n);
    host.Coherent.call = original;
    host.setMode(OFF);
    await c.open();
    assert.equal(c.state.current, OFF);
    assert.equal(host.seen, 1);
    c.destroy();
    assert.equal(host.releases, 1);
});

test('shares an existing view listener without releasing another client', async t => {
    const host = makeHost();
    host.shared = true;
    const {c} = await start(t, host);
    c.destroy();
    assert.equal(host.releases, 0);
});
