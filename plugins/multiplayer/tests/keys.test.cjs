'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const base = '../PackageSources/html_ui/InGamePanels/QYMultiplayer/';
const q = require(base+'flight.js');
const keys = require(base+'keys.js');
const {Service,ensureService} = require(base+'shortcuts.js')(keys,q);
const text = require(base+'i18n.js');
const kb = {deviceType:2,deviceID:0,rawName:'Keyboard',displayName:'键盘',active:true};
const stick = {deviceType:5,deviceID:7,rawName:'Unknown Device',displayName:'Controller A',active:true};
const mouse = {deviceType:3,deviceID:1,rawName:'Mouse',displayName:'Mouse',active:true};
const rows = (...ids) => ids.map(keyID=>({keyID,axisID:-1,value:1,hTML:''}));
const tick = () => new Promise(r=>setImmediate(r));

test('capture is scoped, chord ends on release and Esc cancels', () => {
    const r = new keys.Recorder(kb);
    assert.equal(r.feed([]),null);
    assert.deepEqual(r.feed(rows(162)),{ids:[162],done:false});
    assert.deepEqual(r.feed(rows(162,160,77)),{ids:[162,160,77],done:false});
    assert.deepEqual(r.feed(rows(160)),{ids:[162,160,77],done:false});
    assert.deepEqual(r.feed([]),{ids:[162,160,77],done:true});
    const e = new keys.Recorder(kb);
    e.feed([]);
    assert.deepEqual(e.feed(rows(27)),{cancel:true});
    assert.deepEqual(new keys.Recorder(kb).feed(rows(27)),{cancel:true});
    assert.equal(keys.valid(kb,[162,160]),false);
    assert.equal(keys.valid(kb,[162,77,77]),false);
    assert.equal(keys.valid(kb,[27]),false);
    assert.equal(keys.valid(kb,[162,77]),true);
});

test('held throttle switches, moving axes and the mouse click that armed capture do not bind', () => {
    const r = new keys.Recorder(stick);
    const throttle = {axisID:256,keyID:529,value:0.8};
    r.feed([...rows(0,4,7,11),throttle]);
    assert.equal(r.feed([...rows(0,4,7,11),throttle]),null);
    assert.deepEqual(r.feed([...rows(0,4,7,11,17),throttle]),{ids:[17],done:false});
    assert.deepEqual(r.feed([...rows(0,4,7,11),throttle]),{ids:[17],done:true});
    assert.ok(!keys.button(mouse,rows(0)[0]));
    assert.ok(!keys.button(mouse,rows(1)[0]));
    assert.ok(keys.button(mouse,rows(4)[0]));
    assert.ok(keys.button(stick,rows(0)[0]));
});

test('a key held at launch, auto-repeat and modifier release never toggle', () => {
    const edge = new keys.Trigger(kb,[162,77]);
    assert.ok(!edge.feed(rows(162,77)));
    edge.feed([]);
    assert.ok(!edge.feed(rows(160,162,77)));
    assert.ok(!edge.feed(rows(162,77)));
    edge.feed(rows(162));
    assert.ok(edge.feed(rows(162,77)));
    for (let i=0;i<40;i++) assert.ok(!edge.feed(rows(162,77)));
    edge.feed([]);
    assert.ok(edge.feed(rows(77,162)));
    const stickEdge = new keys.Trigger(stick,[0]);
    stickEdge.feed(rows(16,21));
    assert.ok(stickEdge.feed(rows(0,16,21)));
    assert.ok(!stickEdge.feed(rows(0,16)));
});

test('conflicts include primary and secondary mappings for the exact chord, only once per name', () => {
    const action = (displayName,mapping,secondMapping=[])=>({info:{displayName},mapping,secondMapping});
    const categories = [{actions:[action('Alpha',[77,162]),action('No',[77])]},
        {actions:[action('Bravo',[162,46],[162,77]),action('Alpha',[162,77])]}];
    assert.deepEqual(keys.conflicts(categories,[162,77]),['Alpha','Bravo']);
    assert.deepEqual(keys.conflicts(categories,[163,77]),[]);
    assert.equal(keys.conflicts([],[77]),null);
    assert.equal(keys.conflicts([{}],[77]),null);
    assert.equal(keys.conflicts([{actions:[{}]}],[77]),null);
    assert.ok(keys.conflicts([{actions:[action('First',[0])]}],[0]).includes('First'));
});

test('only one saved chord per named device, stable across renumbering and keyboard language', () => {
    let saved = '';
    const store = {GetStoredData:()=>saved, SetStoredData:(k,v)=>{saved=v;}};
    assert.ok(keys.save(store,kb,[162,77]));
    assert.ok(keys.save(store,stick,[0]));
    assert.equal(keys.load(store).length,2);
    assert.equal(keys.identity(kb),keys.identity({...kb,displayName:'Keyboard'}));
    assert.equal(keys.identity(stick),keys.identity({...stick,deviceID:9}));
    assert.notEqual(keys.identity(stick),keys.identity({...stick,displayName:'Controller B'}));
    assert.equal(keys.save(store,kb,[162]),false);
    assert.ok(keys.save(store,stick,[]));
    assert.equal(keys.load(store).length,1);
    assert.ok(keys.save(store,kb,[]));
    assert.deepEqual(keys.load(store),[]);
    saved='{';
    assert.deepEqual(keys.load(store),[]);
    assert.equal(keys.save({GetStoredData:()=>'',SetStoredData:()=>{}},kb,[77]),false);
});

test('all installed locales can use the game language independently of the webview', () => {
    const tags='cs-CZ da-DK de-DE el-GR en-US es-ES es-MX fi-FI fr-FR hi-IN hu-HU id-ID it-IT ja-JP ko-KR ms-MY nb-NO nl-NL pl-PL pt-BR pt-PT ru-RU sv-SE th-TH tr-TR vi-VN zh-CN zh-TW'.split(' ');
    for (const tag of tags) {
        const t = text({g_externalVariables:{currentLanguage:tag}},{translate:id=>id});
        assert.ok(t.title && t.details.length===2 && t.modes.length===2);
        if (tag!=='en-US') assert.notEqual(t.scan,'Bind shortcut');
        if (tag==='zh-CN') assert.equal(t.scan,'绑定快捷键');
    }
});

test('service toggles with no toolbar, backs off while editing, then releases its subscriptions',async t=>{
    let saved='', changes=0, keyUpdate, releaseCount=0;
    let current=q.ids[1];
    const host={
        GetStoredData:()=>saved,SetStoredData:(k,v)=>{saved=v;},
        document:{addEventListener(){},removeEventListener(){}},
        Coherent:{on:()=>({clear(){}})}
    };
    const bridge = {
        read:()=>({current,states:{[q.ids[0]]:{disabled:false},[q.ids[1]]:{disabled:false}},blocked:false}),
        refresh:async()=>{},select:async id=>{current=id; changes++;}
    };
    const service = new Service(host,bridge,()=>{});
    t.after(()=>service.remove());
    assert.equal(service.stops.length,0);
    keys.save(host,stick,[4]);
    service.controls.devices=async()=>[stick];
    service.controls.watch=(d,cb)=>{keyUpdate=cb;cb(rows(0));return ()=>{releaseCount++;};};
    await service.reload();
    keyUpdate(rows(0,4));keyUpdate(rows(0,4));await tick();
    assert.equal(changes,1);
    assert.equal(current,q.ids[0]);
    service.edit(true);
    assert.equal(releaseCount,1);
    keyUpdate([]);keyUpdate(rows(4));await tick();
    assert.equal(changes,1);
    service.last=0;
    service.edit(false);await tick();
    keyUpdate(rows(4));await tick();
    assert.equal(current,q.ids[1]);
    assert.equal(changes,2);
});

test('shortcut from Live selects Off, and respects a locked Off target',async t=>{
    let active='MULTIPLAYERLIVE',locked=true;
    const host={document:{addEventListener(){},removeEventListener(){}},
        Coherent:{on:()=>({clear(){}})}};
    const writes=[];
    const bridge={refresh:async()=>{},select:async id=>{writes.push(id);active=id;},
        read:()=>({current:active,states:{[q.ids[0]]:{disabled:locked},[q.ids[1]]:{disabled:false}},blocked:false})};
    const service=new Service(host,bridge,()=>{});
    t.after(()=>service.remove());
    await service.toggle();
    assert.equal(writes.length,0);
    locked=false;
    service.last=0;
    await service.toggle();
    assert.deepEqual(writes,['MULTIPLAYEROFF']);
});

test('opening the main panel wakes only the dormant helper and hides its extra toolbar entry',async()=>{
    const id='PANEL_QY_MULTIPLAYER_KEYS', calls=[];
    const row={panelData:{id,state:'Invisible'},buttonData:{buttonVisible:true}};
    const host={RegisterToolBarListener(){},Coherent:{call:async(...args)=>calls.push(args)},
        _globalDataLoader:{getData:path=>path==='Game/InGamePanels/ToolBarPanels'?{value:[row]}:null}};
    const bridge={connect:async()=>{}};
    assert.equal(await ensureService(host,bridge),true);
    assert.deepEqual(calls,[['TOOLBAR_BUTTON_TOGGLE',id,true],['TOOLBAR_BUTTON_ENABLE',id,false]]);
    row.buttonData.buttonVisible=false;
    row.panelData.state='Detached';
    assert.equal(await ensureService(host,bridge),true);
    assert.equal(calls.length,2);
});

test('flight startup conceals only the shortcut helper, including after toolbar restoration',()=>{
    const frame=new EventTarget(), id='PANEL_QY_MULTIPLAYER_KEYS';
    const calls=[], rectangles=[];
    let Panel, connected, live=0, unregistered=0;
    const context={
        TemplateElement:class {
            connectedCallback(){}
            disconnectedCallback(){}
            querySelector(selector){assert.equal(selector,'ingame-ui');return frame;}
        },
        QYShortcuts:{Service:class {
            constructor(){live++;}
            remove(){live--;}
        }},
        customElements:{define(name,ctor){assert.equal(name,'ingamepanel-qymultiplayer-keys');Panel=ctor;}},
        checkAutoload(){},
        RegisterToolBarListener(cb){connected=cb;return {unregister(){unregistered++;}};},
        Coherent:{trigger(...args){rectangles.push(args);},call(...args){calls.push(args);}}
    };
    context.window=context;
    vm.runInNewContext(fs.readFileSync(require.resolve(base+'service.js'),'utf8'),context);
    const helper=new Panel();
    helper.connectedCallback();
    helper.connectedCallback();
    assert.equal(live,1);
    assert.equal(calls.length,0);
    connected();
    frame.dispatchEvent(new Event('panelActive'));
    const hide=['TOOLBAR_BUTTON_ENABLE',id,false];
    assert.deepEqual(calls,[hide,hide]);
    assert.equal(rectangles.length,3);
    for(const event of rectangles) assert.deepEqual(event,['UPDATE_PANEL_RECT',id,0,0,0,0]);
    helper.disconnectedCallback();
    frame.dispatchEvent(new Event('panelActive'));
    connected();
    assert.equal(calls.length,2);
    assert.equal(live,0);
    assert.equal(unregistered,1);
});

test('per-device query seeds once, routes by id, and disarms without any remaining calls',async()=>{
    let listener, removed=0, received=0;
    const host={
        Coherent:{
            on:(topic,cb)=>{listener=cb;return {clear:()=>{removed++;}};},
            call:async()=>true
        },
        _globalDataLoader:{
            registerQueryOnChange:()=>22,
            unregisterQueryOnChange:(path,input,id)=>{assert.equal(id,22);removed++;},
            getData:()=>({value:rows(1)})
        }
    };
    const controls=new keys.Controls(host,{connect:async()=>{}});
    const stop=controls.watch(stick,()=>received++,()=>assert.fail('input query'));
    await tick();
    assert.equal(received,1);
    listener([4],{value:rows(19)});
    assert.equal(received,1);
    listener([22],{value:rows(2)});
    assert.equal(received,2);
    stop();stop();
    listener([22],{value:rows(1)});
    assert.equal(received,2);
    assert.equal(removed,2);
});
