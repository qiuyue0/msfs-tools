/* Offline visual + interaction checks for the complete two-mode panel. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const pkg = process.env.QY_TEST_PACKAGE || path.resolve(__dirname, '../PackageSources');
const base = path.join(pkg,'html_ui/InGamePanels/QYMultiplayer');
const read = file => fs.readFileSync(path.join(base,file),'utf8');
const html = read('QYMultiplayer.html')
    .replace(/<link[^>]+>|<script[^>]*><\/script>/g,'')
    .replace('panelInvisible','fittedContent')
    .replace('<div id="qmp"','<div class="ingameUiContent"><div class="ingameUiWrapper"><div id="qmp"')
    .replace('</ingame-ui>','</div></div></ingame-ui>');
const shell = [
    '* {box-sizing:border-box;} html,body {margin:0;background:linear-gradient(140deg,#35312e,#21252b);color:white;overflow:hidden}',
    'ingame-ui {display:flex;flex-direction:column;width:100vw;padding:0;position:relative;}',
    'ingame-ui.panelInvisible {display:none;}'
].join('\n');

function stub(locale) {
    document.documentElement.lang=locale;
    window.viewportScreenHeight=1080;
    window.TemplateElement=class extends HTMLElement { connectedCallback(){} disconnectedCallback(){} };
    window.checkAutoload=()=>{};
    const f = document.querySelector('ingame-ui');
    f.insertAdjacentHTML('afterbegin','<header hidden><div></div></header>');
    f.closePanel=()=>f.classList.add('panelInvisible');
    f.sendRect=()=>{};
    f.active=true;
    f.visible=true;
    const root='Game/CurrentFlight/';
    const players = [
        {id:'MULTIPLAYERLIVE',selected:false,disabled:false},
        {id:'MULTIPLAYERALL',selected:true,disabled:false},
        {id:'MULTIPLAYEROFF',selected:false,disabled:false}
    ];
    const data=window.raw={
        [root+'FlightConditions']:{multiplayer:players},
        'Elements/FlightConditions/InteractionBlocked':false
    };
    const devices=[
        {deviceID:0,deviceType:2,displayName:locale==='zh-CN'?'键盘':'Keyboard',rawName:'Keyboard',active:true},
        {deviceID:7,deviceType:5,displayName:'MOZA AB9 FFB Base',rawName:'Unknown Device',active:true},
        {deviceID:8,deviceType:5,displayName:'WINCTRL 32 NWS L',rawName:'Unknown Device',active:true},
        {deviceID:9,deviceType:5,displayName:'WINCTRL URSA MINOR 32 Throttle Metal L',rawName:'Unknown Device',active:true},
        {deviceID:10,deviceType:5,displayName:'SN-2',rawName:'Unknown Device',active:true},
        {deviceID:1,deviceType:3,displayName:locale==='zh-CN'?'鼠标':'Mouse',rawName:'Mouse',active:true}
    ];
    const key = (id,title,value=0)=>({keyID:id,axisID:-1,value,hTML:"<device-button data-buttondesc='"+title+"'></device-button>"});
    const kb=[key(162,'Ctrl'),key(57,'9'),key(77,'m'),key(27,'Esc')];
    const hw=[key(0,'BUTTON 1',1),key(7,'BUTTON 8'),key(9,'BUTTON 10')];
    const events = new Map();
    let next=0;
    const watchers = new Map();
    function emit(name,...args) {
        for (const cb of Array.from(events.get(name)||[])) cb(...args);
    }
    window.dispatchButton=(device,ids)=>{
        const value=(device===0?kb:hw).map(k=>({...k,value:ids.includes(k.keyID)?1:0}));
        const active=Array.from(watchers.entries()).filter(e=>e[1]===device).map(e=>e[0]);
        emit('OnGlobalValueChanged',active,{value});
    };
    window.stored={};
    window.saveCalls=0;
    window.watchCount=()=>watchers.size;
    window.GetStoredData=k=>window.stored[k]||'';
    window.SetStoredData=(k,v)=>{window.saveCalls++;window.stored[k]=v;};
    window.writes=[];
    window.RegisterViewListener=(name,cb)=>{
        window._globalDataLoader={
            getData:key=>({value:data[key]}),
            registerQueryOnChange:(url,params)=>{watchers.set(++next,JSON.parse(params).DeviceID);return next;},
            unregisterQueryOnChange:(url,params,id)=>watchers.delete(id)
        };
        setTimeout(cb,1);
        return {unregister(){}};
    };
    const zh={
        'MENU.FLIGHTCONDITION.MULTIPLAYER':'多人游戏','MENU.FLIGHTCONDITION.OFF':'关闭',
        'MENU.FLIGHTCONDITION.ALL_PLAYERS':'所有玩家','GENERIC.SETTINGS':'设置',
        'GENERIC.BACK':'返回','GENERIC.CANCEL':'取消','GENERIC.REFRESH':'刷新',
        'GENERIC.NONE':'无','MENU.INPUTKEY_CLEAR':'清除','CONTROLS.FILTERS_ASSIGNED':'已分配',
        'INPUT.UNASSIGNED':'未分配','MENU.CONTROLS_CONFLICTS':'冲突','GAME.CHECKLIST_CLEARED':'已清空',
        'MENU.INPUTKEY_TITLE':'按下按键或组合键','GENERIC.CLOSE':'关闭'
    };
    window.Coherent={
        translate:id=>locale==='zh-CN'?zh[id.slice(3)]||id:id,
        trigger:(name,channel,topic,payload)=>emit(topic,JSON.parse(payload)),
        on:(name,cb)=>{
            if (!events.has(name)) events.set(name,new Set());
            events.get(name).add(cb);
            return {clear:()=>events.get(name).delete(cb)};
        },
        call:async function(method,path,input) {
            if (method!=='requestData') throw new Error('Unexpected method');
            if (path.indexOf('Game/Options/Controls/')===0) {
                const dest=path+'/'+input;
                if (path.endsWith('/FetchAllDevices')) data[dest]=devices;
                else if (path.endsWith('/FetchDeviceKeys')) data[dest]=JSON.parse(input).DeviceID===0?kb:hw;
                else if (path.endsWith('/FetchAllActions')) {
                    if (window.waitForConflict) await window.waitForConflict;
                    data[dest]=[{actions:[{
                        info:{displayName:locale==='zh-CN'?'自动定向机':'ADF'},mapping:[],secondMapping:[162,57]
                    }]}];
                }
                else throw new Error('Unexpected control command');
            } else if (path===root+'SetFlightConditionConfiguration') {
                window.writes.push(input);
                await new Promise(resolve=>setTimeout(resolve,35));
                players.forEach(p=>{p.selected=p.id===input;});
            } else if (path!==root+'UpdateFlightConditions') throw new Error('Unexpected simulator command');
            return true;
        }
    };
}
const sizes=[[1080,34],[2160,34],[1080,27],[720,34],[720,27],[1440,35],[1440,60],[1440,27]];
async function checkToolbarIcon(browser) {
    const page=await browser.newPage({viewport:{width:128,height:128}});
    const icon=fs.readFileSync(path.join(pkg,'html_ui/icons/toolbar/ICON_TOOLBAR_QY_MULTIPLAYER.svg'),'utf8');
    await page.setContent('<style>body{margin:0}svg{width:75px;height:75px}</style><div>'+icon+'</div>');
    for (const color of ['rgb(255, 255, 255)','rgb(30, 40, 54)','rgb(255, 255, 255)']) {
        const result=await page.evaluate(tint=>{
            const owner=document.querySelector('div');
            owner.style.color=tint;
            const mark=owner.querySelector('path');
            const r=mark.getBoundingClientRect();
            return [getComputedStyle(mark).fill,r.left,r.right,r.top,r.bottom];
        },color);
        assert.equal(result[0],color);
        assert.ok(result[1]>1 && result[2]<74 && result[3]>1 && result[4]<74);
    }
    await page.close();
    console.log('The toolbar SVG inherits all three simulated tints and fits the button.');
}
async function nativeLocales(browser,folder) {
    const page=await browser.newPage({viewport:{width:292,height:372}});
    page.setDefaultTimeout(4000);
    await page.setContent(html);
    await page.addStyleTag({content:shell+'\n'+read('panel.css')});
    await page.evaluate(stub,'en-US');
    const ids=Array.from(read('i18n.js').matchAll(/tr\('([^']+)'/g),x=>x[1]);
    const locales=fs.readdirSync(folder).filter(f=>/^[a-z]{2}-[A-Z]{2}\.locPak$/i.test(f));
    const issues=[];
    const checks=async (tag,where)=>{
        const report=await page.evaluate(()=>{
            const bad=[];
            for(const el of document.querySelectorAll('#qmp button,.qy-caption,.qmp-text strong,.qmp-detail')) {
                if(!el.clientWidth || !el.clientHeight) continue;
                const why=(el.scrollWidth>el.clientWidth+2?'x':'')+(el.scrollHeight>el.clientHeight+2?'y':'');
                if(why)bad.push([el.id||el.className||el.nodeName,why].join('-'));
            }
            return bad;
        });
        if(report.length)issues.push([tag,where,...report].join(' '));
    };
    for(const file of locales) {
        const strings=JSON.parse(fs.readFileSync(path.join(folder,file),'utf8').replace(/^\uFEFF/,'')).LocalisationPackage.Strings;
        const tag=file.split('.')[0];
        const dictionary={};
        for(const id of ids) if(strings[id]) dictionary[id]=strings[id];
        await page.evaluate(({tag,dictionary})=>{
            document.documentElement.lang=tag;
            window.Coherent.translate=id=>dictionary[id.slice(3)]||id;
        },{tag,dictionary});
        if(file===locales[0]) {
            for(const file of ['flight.js','i18n.js','keys.js','shortcuts.js','panel.js'])
                await page.addScriptTag({content:read(file)});
            await page.waitForSelector('#qmp[aria-busy=false]');
        }
        await page.evaluate(()=>document.querySelector('ingamepanel-qymultiplayer').localize());
        await checks(tag,'main');
        await page.evaluate(()=>document.querySelector('ingamepanel-qymultiplayer').keys.show());
        await checks(tag,'picker');
        await page.evaluate(()=>{
            const p=document.querySelector('ingamepanel-qymultiplayer').keys;
            p.scanning=true;p.captured=[];p.paint();
        });
        await checks(tag,'capture');
        await page.evaluate(()=>document.querySelector('ingamepanel-qymultiplayer').keys.hide());
    }
    await page.close();
    console.log('Checked '+locales.length+' native locales. Overflows '+issues.length);
    if (issues.length) console.log(issues.join('\n'));
    assert.ok(locales.length>0 && !issues.length);
}
(async()=>{
    const out=process.argv[2]?path.resolve(process.argv[2]):null;
    if(out) fs.mkdirSync(out,{recursive:true});
    const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||(fs.existsSync(edge)?edge:undefined)});
    const errors=[];
    try {
        await checkToolbarIcon(browser);
        if(process.argv[3]) {
            await nativeLocales(browser,process.argv[3]);
            if(process.argv.includes('--locales-only'))return;
        }
        for(const lang of ['zh-CN','en-US']) {
            const page=await browser.newPage({viewport:{width:367,height:300},deviceScaleFactor:2});
            page.on('pageerror',e=>errors.push(String(e)));
            page.setDefaultTimeout(3500);
            await page.setContent(html);
            await page.addStyleTag({content:shell+'\n'+read('panel.css')});
            await page.evaluate(stub,lang);
            for(const script of ['flight.js','i18n.js','keys.js','shortcuts.js','panel.js'])
                await page.addScriptTag({content:read(script)});
            await page.evaluate(()=>{
                const service=document.createElement('ingamepanel-qymultiplayer-keys');
                service.hidden=true;
                service.innerHTML='<ingame-ui id="PANEL_QY_MULTIPLAYER_KEYS"></ingame-ui>';
                document.body.appendChild(service);
            });
            await page.addScriptTag({content:read('service.js')});
            const pick=sel=>page.locator(sel);
            const selected=()=>pick('[aria-pressed=true]').getAttribute('data-mode');
            const wait=()=>page.waitForSelector('#qmp[aria-busy=false]');
            const openSettings=async()=>{
                await pick('#qmp-bind').click();
                await page.waitForFunction(()=>!document.querySelector('#qmp-scan').disabled);
            };
            const take=async name=>{
                if(out) await pick('#PANEL_QY_MULTIPLAYER').screenshot({path:path.join(out,name+'-'+lang.slice(0,2)+'.png')});
            };
            const size=async(h,pw)=>{
                await page.setViewportSize({width:Math.round(h*pw/100),height:Math.round(h*.34)});
                await page.evaluate(h=>{
                    window.viewportScreenHeight=h;
                    window.dispatchEvent(new Event('resize'));
                },h);
                await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
            };
            const inspect=async(h,w,kind)=>{
                const issues=await page.evaluate(()=>{
                    const bugs=[],frame=document.querySelector('ingame-ui').getBoundingClientRect();
                    const device=document.querySelector('#qmp-device').getBoundingClientRect();
                    const arrow=document.querySelector('.qmp-caret').getBoundingClientRect();
                    const symbol=document.querySelector('.qmp-caret svg').getBoundingClientRect();
                    if (device.height && (Math.abs(device.height-arrow.height)>1 ||
                        Math.abs(arrow.height-arrow.width)>1 || Math.abs(device.top-arrow.top)>1 ||
                        Math.abs(device.right-arrow.right)>1 ||
                        Math.abs(device.top+device.height/2-symbol.top-symbol.height/2)>1))
                        bugs.push(['caret alignment',device.height,arrow.height,arrow.width]);
                    for (const el of document.querySelectorAll('#qmp button,.qmp-text,.qmp-detail,.qy-caption,#qmp-settings')) {
                        const rect=el.getBoundingClientRect();
                        if (!rect.width || !rect.height) continue;
                        if (rect.left<frame.left-1 || rect.top<frame.top-1 || rect.bottom>frame.bottom+1 || rect.right>frame.right+1 ||
                            el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1)
                            bugs.push([el.id||el.className,el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]);
                        if (el.tagName==='BUTTON'&&!el.disabled) {
                            const hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
                            if (hit!==el && !el.contains(hit)) bugs.push([el.id||el.className,'input']);
                        }
                    }
                    return bugs;
                });
                if(issues.length) errors.push([lang,h,w,kind,issues]);
            };
            await wait();
            assert.equal(await selected(),'MULTIPLAYERALL');
            assert.equal(await pick('[data-mode]').count(),2);
            assert.equal(await pick('#qmp-time,#qmp-weather').count(),0);
            for(const [h,w] of sizes) {
                await size(h,w);
                await inspect(h,w,'main');
                if(h===1080&&w===34) await take('panel');
                await openSettings();
                await inspect(h,w,'bindings');
                if(h===1080&&w===34) await take('settings');
                await pick('#qmp-device').click();
                await inspect(h,w,'device list');
                assert.equal(await pick('[role=option][aria-selected=true]').count(),1);
                if(h===1080&&w===34) await take('devices');
                await pick('[role=option][aria-selected=true]').click();
                assert.equal(await pick('#qmp-devices').isVisible(),false);
                await pick('#qmp-back').click();
            }
            await size(1080,34);
            await pick('[data-mode=MULTIPLAYEROFF]').click();
            await wait();
            assert.equal(await selected(),'MULTIPLAYEROFF');
            await pick('[data-mode=MULTIPLAYERALL]').click();
            await wait();
            await pick('[data-mode=MULTIPLAYERALL]').click();
            await pick('.qy-fold').click();
            assert.ok(await pick('.qy-restore').isVisible());
            assert.ok(await page.evaluate(()=>!document.querySelector('ingamepanel-qymultiplayer').control.interval));
            await pick('.qy-restore').click();
            await wait();
            await openSettings();
            assert.equal(await pick('#qmp-scan').innerText(),lang==='zh-CN'?'绑定快捷键':'Bind shortcut');
            assert.equal(await pick('#qmp-save').count(),0);
            const saved=()=>page.evaluate(()=>QYKeys.load(window).map(r=>r.ids));
            const saves=()=>page.evaluate(()=>window.saveCalls);
            const waitKey=async()=>page.waitForFunction(()=>!document.querySelector('#qmp-key').disabled);
            const listen=async()=>{
                await pick('#qmp-key').click();
                await page.waitForSelector('#qmp-settings.scanning');
                assert.ok(await pick('#qmp-clear').isDisabled());
                assert.equal(await pick('#qmp-scan').innerText(),lang==='zh-CN'?'取消':'Cancel');
                assert.ok(await page.evaluate(()=>document.querySelector('ingamepanel-qymultiplayer-keys').service.suspended));
            };
            const cancelDone=async()=>{
                await page.waitForFunction(()=>!document.querySelector('#qmp-settings').classList.contains('scanning') &&
                    !document.querySelector('ingamepanel-qymultiplayer-keys').service.suspended);
            };
            await listen();
            await page.evaluate(()=>{dispatchButton(0,[162]);dispatchButton(0,[162,27]);dispatchButton(0,[]);});
            await cancelDone();
            assert.equal(await saves(),0);
            await page.evaluate(()=>{window.waitForConflict=new Promise(r=>{window.finishConflict=r;});});
            await pick('#qmp-scan').click();
            await page.evaluate(()=>{dispatchButton(0,[162]);dispatchButton(0,[162,57]);});
            assert.equal(await saves(),0);
            await page.evaluate(()=>dispatchButton(0,[]));
            assert.deepEqual(await saved(),[[162,57]]);
            assert.equal(await saves(),1);
            assert.equal(await pick('#qmp-key').innerText(),'Ctrl + 9');
            assert.ok(await pick('#qmp-key').isEnabled());
            assert.ok(await pick('#qmp-clear').isEnabled());
            await listen();
            await page.evaluate(()=>dispatchButton(0,[77]));
            await page.keyboard.press('Escape');
            await cancelDone();
            await page.evaluate(()=>dispatchButton(0,[]));
            assert.equal(await saves(),1);
            assert.equal(await pick('#qmp-key').innerText(),'Ctrl + 9');
            await pick('#qmp-back').click();
            await page.evaluate(()=>{window.finishConflict();delete window.waitForConflict;});
            await openSettings();
            await page.waitForSelector('#qmp-message.caution');
            assert.match(await pick('#qmp-message').innerText(),/自动定向机|ADF/);
            await take('conflict');
            await listen();
            await take('capture');
            await page.evaluate(()=>dispatchButton(0,[77]));
            await page.keyboard.press('Escape');
            await page.evaluate(()=>dispatchButton(0,[]));
            await cancelDone();
            assert.equal(await pick('#qmp-key').innerText(),'Ctrl + 9');
            assert.match(await pick('#qmp-message').innerText(),/自动定向机|ADF/);
            await listen();
            await page.evaluate(()=>dispatchButton(0,[77]));
            await pick('#qmp-scan').hover();
            await page.mouse.down();
            await page.evaluate(()=>dispatchButton(0,[]));
            await page.mouse.up();
            await cancelDone();
            assert.deepEqual(await saved(),[[162,57]]);
            assert.equal(await saves(),1);
            await pick('#qmp-clear').click();
            assert.deepEqual(await saved(),[]);
            assert.equal(await saves(),2);
            await pick('#qmp-device').click();
            await pick('[role=option][data-index="3"]').click();
            assert.match(await pick('#qmp-device-name').textContent(),/WINCTRL URSA/);
            await pick('#qmp-scan').click();
            await page.evaluate(()=>{dispatchButton(9,[0,7]);dispatchButton(9,[0]);});
            assert.equal(await pick('#qmp-key').innerText(),'BUTTON 8');
            assert.deepEqual(await saved(),[[7]]);
            assert.equal(await saves(),3);
            await waitKey();
            await take('bound');
            await pick('.qy-close').click();
            await page.waitForFunction(()=>document.querySelector('ingamepanel-qymultiplayer-keys').service.stops.length===1);
            await page.evaluate(()=>{dispatchButton(9,[0,7]);dispatchButton(9,[0,7]);dispatchButton(9,[0]);});
            await page.waitForFunction(()=>window.writes.length===3 &&
                !document.querySelector('ingamepanel-qymultiplayer-keys').service.busy);
            assert.equal(await pick('#qmp').isVisible(),false);
            await page.evaluate(()=>document.querySelector('#PANEL_QY_MULTIPLAYER').classList.remove('panelInvisible'));
            await wait();
            assert.equal(await selected(),'MULTIPLAYEROFF');
            await openSettings();
            assert.equal(await pick('#qmp-key').innerText(),'BUTTON 8');
            await listen();
            await page.evaluate(()=>{dispatchButton(9,[0,9]);dispatchButton(0,[27]);dispatchButton(0,[]);dispatchButton(9,[0]);});
            await cancelDone();
            assert.deepEqual(await saved(),[[7]]);
            assert.equal(await pick('#qmp-key').innerText(),'BUTTON 8');
            assert.equal(await page.evaluate(()=>window.watchCount()),1);
            await listen();
            await page.evaluate(()=>{dispatchButton(9,[0,7]);});
            await pick('#qmp-scan').click();
            await cancelDone();
            await page.evaluate(()=>dispatchButton(9,[0]));
            assert.equal(await page.evaluate(()=>window.writes.length),3);
            assert.equal(await pick('#qmp-key').innerText(),'BUTTON 8');
            for(const action of ['blur','timeout','back','nav','fold','close']) {
                if(action==='timeout') await page.evaluate(()=>{
                    const original=window.setTimeout;
                    window.setTimeout=(fn,ms,...args)=>{
                        if (ms===12000) {window.expireCapture=fn;window.setTimeout=original;}
                        return original(fn,ms,...args);
                    };
                });
                await listen();
                await page.evaluate(()=>dispatchButton(9,[0,9]));
                if(action==='blur') await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
                if(action==='timeout') await page.evaluate(()=>window.expireCapture());
                if(action==='back') await pick('#qmp-back').click();
                if(action==='nav') await pick('#qmp-bind').click();
                if(action==='fold') await pick('.qy-fold').click();
                if(action==='close') await pick('.qy-close').click();
                await cancelDone();
                await page.evaluate(()=>dispatchButton(9,[0]));
                if(action==='fold') await pick('.qy-restore').click();
                if(action==='close') await page.evaluate(()=>document.querySelector('#PANEL_QY_MULTIPLAYER').classList.remove('panelInvisible'));
                await wait();
                if(!await pick('#qmp-key').isVisible()) await openSettings();
                assert.deepEqual(await saved(),[[7]],action);
                assert.equal(await saves(),3,action);
                assert.equal(await pick('#qmp-key').innerText(),'BUTTON 8',action);
                assert.equal(await page.evaluate(()=>window.watchCount()),1,action);
            }
            await listen();
            await page.evaluate(()=>{window.expireCapture();dispatchButton(9,[0,9]);dispatchButton(9,[0]);});
            await waitKey();
            assert.deepEqual(await saved(),[[9]]);
            assert.equal(await saves(),4);
            await pick('#qmp-clear').click();
            assert.deepEqual(await saved(),[]);
            assert.equal(await saves(),5);
            // A late conflict must not replace the new result or undo Clear.
            await page.evaluate(()=>{
                const picker=document.querySelector('ingamepanel-qymultiplayer').keys;
                picker.controls.check=(d,ids)=>ids.includes(7)?
                    new Promise(done=>{window.oldConflict=()=>done(['Stale']);}):Promise.resolve([]);
            });
            await listen();
            await page.evaluate(()=>{dispatchButton(9,[0,7]);dispatchButton(9,[0]);});
            assert.ok(await pick('#qmp-key').isEnabled());
            await listen();
            await page.evaluate(()=>{dispatchButton(9,[0,9]);dispatchButton(9,[0]);});
            await page.evaluate(()=>window.oldConflict());
            assert.deepEqual(await saved(),[[9]]);
            assert.match(await pick('#qmp-message').innerText(),/无冲突|No conflicts/);
            await listen();
            await page.evaluate(()=>{dispatchButton(9,[0,7]);dispatchButton(9,[0]);});
            await pick('#qmp-clear').click();
            await page.evaluate(()=>window.oldConflict());
            assert.deepEqual(await saved(),[]);
            assert.match(await pick('#qmp-message').innerText(),/已清空|Cleared/);
            await page.waitForFunction(()=>document.querySelector('ingamepanel-qymultiplayer-keys').service.stops.length===0);
            await page.evaluate(()=>{dispatchButton(9,[0,7]);dispatchButton(9,[0]);});
            await pick('.qy-close').click();
            assert.equal(await pick('#qmp').isVisible(),false);
            assert.deepEqual(await page.evaluate(()=>window.writes),['MULTIPLAYEROFF','MULTIPLAYERALL','MULTIPLAYEROFF']);
            await page.close();
        }
        assert.deepEqual(errors,[]);
        console.log('Passed 48 layouts, direct edit, autosave before conflict check, controller & keyboard Escape, mouse-down cancellation, blur, timeout, return, fold, close, background toggle and immediate clear.');
    } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
