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
        assert.notEqual(t.actions.online,t.actions.players,tag);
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

test('old hotkeys stay on the flight mode and other actions save independently',()=>{
    let state=JSON.stringify([{device:keys.identity(kb),ids:[162,77]}]);
    const store={GetStoredData:()=>state,SetStoredData:(name,value)=>{state=value;}};
    assert.deepEqual(keys.binding(store,kb,'players'),[162,77]);
    assert.equal(keys.save(store,kb,[77,162],'online'),false);
    assert.equal(keys.save(store,kb,[164,49],'plates'),false);
    assert.ok(keys.save(store,kb,[162,78],'online'));
    assert.ok(keys.save(store,stick,[7],'online'));
    assert.deepEqual(keys.binding(store,kb,'players'),[162,77]);
    assert.deepEqual(keys.binding(store,kb,'online'),[162,78]);
    assert.ok(keys.save(store,kb,[],'players'));
    assert.deepEqual(keys.binding(store,kb,'online'),[162,78]);
    assert.deepEqual(keys.binding(store,stick,'online'),[7]);
});

function gameControls(device=kb) {
    const store={},writes=[];
    const name='Toggle nameplates';
    const native={__Type:'ActionData',info:{gameActionID:2467,gameContextID:40,displayName:name},
        mapping:[164,49],secondMapping:[162,49],flags:8194,category:1,overrideValue:0};
    const preset={type:3,fileName:'editable',active:true,locked:false,category:1};
    const root='Game/Options/Controls/';
    const h={GetStoredData:()=>'',_globalDataLoader:{getData:path=>({value:store[path]})},
        Coherent:{translate:id=>id.endsWith('NAMEPLATES_TOGGLE')?name:id,call:async(method,path,raw)=>{
            assert.equal(method,'requestData');
            const req=raw?JSON.parse(raw):{};
            const data=path+'/'+raw;
            switch(path.slice(root.length)) {
            case 'FetchAllDevices': store[data]=[device];break;
            case 'FetchAllActions': store[data]=[{actions:[native]}];break;
            case 'FetchDeviceKeys':
                store[data]=rows(7,9,49,77,162,164);break;
            case 'FetchDevicePresets':
                store[root+'PresetsLoaded']={deviceID:device.deviceID,general:[preset],category:[],common:[]};break;
            case 'FetchActionDataFromDevice':
                assert.equal(req.DeviceID,device.deviceID);
                assert.equal(req.gameActionID,2467);
                store[data]=native;break;
            case 'UpdateAction':
                writes.push(req);
                assert.equal(req.CurrentPreset[1].fileName,preset.fileName);
                assert.equal(req.isSecondary,false);
                assert.equal(req.ControlFlag,native.flags);
                assert.equal(req.OverrideValue,native.overrideValue);
                assert.equal(req.gameActionID,native.info.gameActionID);
                assert.equal(req.gameContextID,native.info.gameContextID);
                assert.equal(req.DeviceID,device.deviceID);
                native.mapping=req.Mapping.slice();break;
            default:throw new Error('Unexpected control command '+path);
            }
            return true;
        }}};
    const c=new keys.Controls(h,{connect:async()=>{}});
    return {c,h,native,preset,writes};
}

// A cold MSFS flight starts with a keyboard-shaped placeholder. A successful
// FetchDevicePresets response alone does not populate it or return a preset.
function coldPresets(device=kb) {
    const example=gameControls(device);
    const {h,c,preset}=example,loader=h._globalDataLoader;
    const path='Game/Options/Controls/PresetsLoaded',name='OnGlobalStoreEvent';
    const empty={deviceID:0,general:[],category:[],common:[]};
    const data={...empty,deviceID:device.deviceID,general:[preset]};
    const get=loader.getData,call=h.Coherent.call;
    let callback,active=false;
    const state={requests:0,removed:0,fail:false};
    loader.getData=p=>p===path?{origin:'UNSET',value:empty}:get(p);
    loader.registerEvent=p=>{assert.equal(p,path);assert.ok(!active);active=true;return 0;};
    loader.unregisterEvent=(p,id)=>{
        assert.equal(p,path);assert.equal(id,0);assert.ok(active);
        active=false;state.removed++;
    };
    c.bridge.listener={
        on:(n,f)=>{assert.equal(n,name);callback=f;},
        off:(n,f)=>{assert.equal(n,name);assert.equal(f,callback);callback=null;}
    };
    h.Coherent.call=async(method,p,params)=>{
        if (!p.endsWith('/FetchDevicePresets')) return call(method,p,params);
        assert.ok(active && callback);
        assert.equal(JSON.parse(params).DeviceID,device.deviceID);
        state.requests++;
        if (state.fail) throw new Error('MSFS busy');
        return true;
    };
    return {...example,empty,data,state,send:(value=data,ids=[0])=>callback(ids,value),
        clean:()=>{assert.ok(!callback && !active);assert.equal(state.removed,state.requests);}};
}

test('cold keyboard waits for its own preset event and ignores placeholders and other devices',async()=>{
    const t=coldPresets();
    const pending=t.c.native(kb,true);
    await tick();
    assert.equal(t.state.requests,1);
    t.send(t.empty);
    t.send(t.data,[9]);
    t.send({...t.data,deviceID:stick.deviceID});
    await tick();
    assert.equal(t.state.removed,0);
    t.send();
    const profile=await pending;
    assert.equal(profile.preset,'editable');
    assert.equal(profile.presetMissing,false);
    assert.deepEqual(profile.action.primary,[164,49]);
    assert.equal(t.writes.length,0);
    t.clean();
});

test('failed preset read preserves the chord and retries without confusing locked and missing presets',async()=>{
    const t=coldPresets();
    t.state.fail=true;
    const initial=await t.c.native(kb,true);
    assert.equal(initial.presetMissing,true);
    assert.equal(initial.preset,null);
    assert.deepEqual(initial.action.primary,[164,49]);
    assert.equal(await t.c.setNameplates(kb,initial,[]),false);
    t.clean();
    t.state.fail=false;
    t.preset.locked=true;
    const retry=t.c.native(kb,true);
    await tick();
    t.send();
    const locked=await retry;
    assert.equal(locked.presetMissing,false);
    assert.equal(locked.preset,null);
    assert.equal(await t.c.setNameplates(kb,locked,[77]),false);
    assert.equal(t.writes.length,0);
    t.clean();
});

test('controller fallback stops waiting and releases the listener if only the keyboard replies',async()=>{
    const t=coldPresets(stick);
    t.native.mapping=[];t.native.secondMapping=[];
    const pending=t.c.native(stick,true);
    await tick();
    t.send({...t.data,deviceID:kb.deviceID});
    const result=await pending;
    assert.equal(result.presetMissing,true);
    assert.ok(keys.localPlates(stick,result));
    assert.equal(t.writes.length,0);
    t.clean();
});

test('MSFS primary writes and clears preserve secondary keys, flags, device and editable preset',async()=>{
    for (const device of [kb,stick]) {
        const {c,native,writes}=gameControls(device);
        const ids=device===kb?[162,77]:[7];
        const profile=await c.native(device,true);
        assert.deepEqual(profile.plates,[[164,49],[162,49]]);
        assert.ok(await c.setNameplates(device,profile,ids));
        assert.deepEqual(native.mapping,ids);
        assert.equal(await c.setNameplates(device,profile,[]),false);
        assert.ok(await c.setNameplates(device,await c.native(device,true),[]));
        assert.deepEqual(native.mapping,[]);
        assert.deepEqual(native.secondMapping,[162,49]);
        assert.equal(writes.length,2);
    }
});

test('never change a different command, a stale mapping, a read-only preset or an unknown button',async()=>{
    for(const change of [
        t=>{t.preset.fileName='changed';}, t=>{t.preset.type=1;}, t=>{t.preset.locked=true;},
        t=>{t.preset.active=false;}, t=>{t.native.info.gameActionID=2500;},
        t=>{t.native.info.displayName='Other';}, t=>{t.native.info.gameContextID=39;},
        t=>{t.native.category=2;}, t=>{t.native.mapping=[];}, t=>{t.native.secondMapping=[];}
    ]) {
        const example=gameControls();
        const profile=await example.c.native(kb,true);
        change(example);
        assert.equal(await example.c.setNameplates(kb,profile,[77]),false);
        assert.equal(example.writes.length,0);
    }
    const {c,writes}=gameControls();
    const profile=await c.native(kb,true);
    assert.equal(await c.setNameplates(kb,profile,[163,89]),false);
    assert.equal(await c.setNameplates(kb,profile,[162,49]),false);
    assert.equal(await c.setNameplates(kb,profile,[27]),false);
    assert.equal(writes.length,0);
});

test('one device uses a single watcher for both custom switches and skips MSFS-owned keys',async t=>{
    let saved='',feed,registrations=0;
    const host={GetStoredData:()=>saved,SetStoredData:(name,v)=>{saved=v;},
        document:{addEventListener(){},removeEventListener(){}},Coherent:{on:()=>({clear(){}})}};
    const seen=[];
    const bridge={options:{refresh:async()=>{}},read:()=>({current:q.ids[1],blocked:false,
        states:{[q.ids[0]]:{disabled:false}}}),refresh:async()=>{},
        select:async id=>{seen.push(id);},toggleSetting:async a=>{seen.push(a);}};
    const s=new Service(host,bridge,()=>{});
    t.after(()=>s.remove());
    keys.save(host,kb,[77],'online');
    keys.save(host,kb,[78],'players');
    s.controls.native=async()=>({reserved:[[78]]});
    s.controls.devices=async()=>[kb];
    s.controls.watch=(device,cb)=>{registrations++; feed=cb;cb([{keyID:77,axisID:-1,value:0}]);return ()=>{};};
    await s.reload();
    assert.equal(registrations,1);
    feed(rows(77));feed(rows(77));feed([{keyID:77,axisID:-1,value:0}]);await tick();
    assert.deepEqual(seen,['online']);
    s.last=0;
    feed(rows(78));feed([{keyID:78,axisID:-1,value:0}]);await tick();
    assert.deepEqual(seen,['online']);
});

test('short chords arrive on UI_GLOBAL_STORE without waiting for a global event or a poll',async()=>{
    let changed,detached=false,queries=0;
    const listener={
        on(name,cb){assert.equal(name,'OnGlobalValueChanged');changed=cb;},
        off(name,cb){assert.equal(cb,changed);detached=true;}
    };
    const host={
        Coherent:{on:()=>assert.fail('legacy channel'),call:async()=>{queries++;}},
        _globalDataLoader:{registerQueryOnChange:()=>15,unregisterQueryOnChange(){},
            getData:()=>({value:[{keyID:77,axisID:-1,value:0}]})}
    };
    const controls=new keys.Controls(host,{listener,connect:async()=>{}});
    const trigger=new keys.Trigger(kb,[162,164,77]);
    let changes=0;
    const stop=controls.watch(kb,data=>{if(trigger.feed(data))changes++;},()=>assert.fail('watch'));
    await tick();
    for(let run=0;run<5;run++) {
        for(const pressed of [[162],[162,164],[162,164,77],[162,164,77],[162,164],[162],[]])
            changed([15],{value:rows(...pressed)});
    }
    stop();
    assert.equal(queries,1);
    assert.equal(changes,5);
    assert.equal(detached,true);
});

test('a second distinct press during confirmation is applied exactly once, suspension drops queued work',async t=>{
    let release,count=0;
    const host={GetStoredData:()=>'',document:{addEventListener(){},removeEventListener(){}},
        Coherent:{on:()=>({clear(){}})}};
    const bridge={read:()=>({blocked:false}),toggleSetting:async()=>{
        count++;
        if(count===1 || count===3)await new Promise(resolve=>{release=resolve;});
    }};
    const service=new Service(host,bridge,()=>{});
    t.after(()=>service.remove());
    const first=service.toggle('online');
    await service.toggle('online');
    release();
    await first;
    await tick();
    assert.equal(count,2);
    const next=service.toggle('online');
    await service.toggle('online');
    service.edit(true);
    release();
    await next;
    await tick();
    assert.equal(count,3);
});

test('controller-only nameplate shortcuts are isolated from MSFS, never active over a native slot',async()=>{
    const {c,native,preset}=gameControls(stick);
    native.mapping=[];
    native.secondMapping=[];
    preset.locked=true;
    const profile=await c.native(stick,true);
    assert.equal(profile.preset,null);
    assert.equal(keys.localPlates(kb,profile),false);
    assert.equal(keys.localPlates(mouse,profile),false);
    assert.equal(keys.localPlates(stick,profile),true);
    assert.equal(keys.localPlates(stick,null),false);
    let saved='';
    const store={GetStoredData:()=>saved,SetStoredData:(name,v)=>{saved=v;}};
    assert.equal(keys.save(store,stick,[7],'plates'),true);
    assert.equal(keys.load(store)[0].pluginOnly,true);
    assert.equal(keys.save(store,stick,[7],'players'),false);
    native.secondMapping=[7];
    assert.equal(keys.localPlates(stick,await c.native(stick,true)),false);
    assert.equal(keys.save(store,stick,[],'plates'),true);
    assert.equal(saved,'[]');
});
