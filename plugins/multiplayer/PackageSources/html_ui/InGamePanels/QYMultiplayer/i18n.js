/* Read the locale set by MSFS, including when the Coherent browser reports en-US. */
(function (context, make) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = make;
    else context.QYText = make;
})(this, function (host, engine) {
    'use strict';
    const copy = {
        en: ['Group members only', 'All multiplayer pilots', 'Toggle multiplayer', 'Change not confirmed', 'Controls may also respond in flight', 'Could not check bindings', 'Could not save', 'Other mode active'],
        'zh-cn': ['仅显示小组成员', '显示所有开启多人游戏的玩家', '切换多人模式', '未能确认切换', '按键也会触发游戏操作', '未能核对游戏键位', '保存失败', '当前使用其他多人模式'],
        'zh-tw': ['僅顯示群組成員', '顯示所有開啟多人遊戲的玩家', '切換多人模式', '無法確認切換', '按鍵也會觸發遊戲操作', '無法檢查遊戲按鍵', '儲存失敗', '目前使用其他多人模式'],
        cs: ['Jen členové skupiny', 'Všichni v režimu více hráčů', 'Přepnout hru pro více hráčů', 'Změna nepotvrzena', 'Vstup může ovládat i letadlo', 'Přiřazení nelze ověřit', 'Uložení selhalo', 'Jiný režim je aktivní'],
        da: ['Kun gruppemedlemmer', 'Alle med multiplayer slået til', 'Skift multiplayer', 'Ændringen er ikke bekræftet', 'Input kan også påvirke flyvningen', 'Kan ikke tjekke taster', 'Kunne ikke gemme', 'En anden tilstand er aktiv'],
        de: ['Nur Gruppenmitglieder', 'Alle mit aktivem Multiplayer', 'Multiplayer umschalten', 'Änderung nicht bestätigt', 'Eingabe kann das Flugzeug steuern', 'Belegung nicht prüfbar', 'Speichern fehlgeschlagen', 'Anderer Modus aktiv'],
        el: ['Μόνο μέλη ομάδας', 'Παίκτες σε σύνδεση', 'Αλλαγή λειτουργίας παικτών', 'Η αλλαγή δεν επιβεβαιώθηκε', 'Το πλήκτρο μπορεί να επηρεάσει την πτήση', 'Αδυναμία ελέγχου πλήκτρων', 'Αποτυχία αποθήκευσης', 'Άλλη λειτουργία ενεργή'],
        es: ['Solo miembros del grupo', 'Todos con multijugador activo', 'Alternar multijugador', 'Cambio sin confirmar', 'La tecla también puede afectar al vuelo', 'No se pudo comprobar la asignación', 'No se pudo guardar', 'Otro modo activo'],
        fi: ['Vain ryhmän jäsenet', 'Kaikki moninpeliä käyttävät', 'Vaihda moninpelitilaa', 'Muutosta ei vahvistettu', 'Painike voi myös ohjata konetta', 'Sidoksia ei voi tarkistaa', 'Tallennus epäonnistui', 'Muu tila käytössä'],
        fr: ['Membres du groupe uniquement', 'Tous les joueurs en multijoueur', 'Basculer le multijoueur', 'Modification non confirmée', 'La touche peut aussi agir sur le vol', 'Vérification impossible', 'Échec de la sauvegarde', 'Autre mode actif'],
        hi: ['केवल समूह के सदस्य', 'मल्टीप्लेयर वाले सभी खिलाड़ी', 'मल्टीप्लेयर बदलें', 'बदलाव की पुष्टि नहीं हुई', 'इससे उड़ान भी प्रभावित हो सकती है', 'कुंजियों की जाँच नहीं हो सकी', 'सहेज नहीं सके', 'अन्य मोड सक्रिय है'],
        hu: ['Csak a csoport tagjai', 'Minden többjátékos résztvevő', 'Többjátékos mód váltása', 'A váltás nincs megerősítve', 'A gomb a repülést is befolyásolhatja', 'A kiosztás nem ellenőrizhető', 'Sikertelen mentés', 'Másik mód aktív'],
        id: ['Hanya anggota grup', 'Semua pemain multipemain', 'Alihkan mode multipemain', 'Perubahan belum dikonfirmasi', 'Tombol juga dapat memengaruhi penerbangan', 'Gagal memeriksa tombol', 'Gagal menyimpan', 'Mode lain aktif'],
        it: ['Solo membri del gruppo', 'Tutti con multigiocatore attivo', 'Cambia modalità multigiocatore', 'Modifica non confermata', 'Il tasto può influire anche sul volo', 'Verifica dei comandi non riuscita', 'Salvataggio non riuscito', 'Altra modalità attiva'],
        ja: ['グループのメンバーのみ表示', 'マルチプレイ中の全員を表示', 'マルチプレイヤー切替', '切替を確認できません', '飛行中の操作にも反応します', '割り当てを確認できません', '保存できません', '別のモードを使用中'],
        ko: ['그룹 구성원만 표시', '멀티플레이 중인 모두 표시', '멀티플레이어 전환', '전환을 확인하지 못했습니다', '비행 조작도 함께 실행될 수 있습니다', '키 설정을 확인할 수 없습니다', '저장하지 못했습니다', '다른 모드 사용 중'],
        ms: ['Ahli kumpulan sahaja', 'Semua pemain berbilang pemain', 'Tukar mod berbilang pemain', 'Perubahan tidak disahkan', 'Butang juga boleh menjejaskan penerbangan', 'Gagal menyemak butang', 'Gagal menyimpan', 'Mod lain aktif'],
        nb: ['Kun gruppemedlemmer', 'Alle med flerspiller aktivert', 'Bytt flerspillermodus', 'Endringen er ikke bekreftet', 'Tasten kan også påvirke flygingen', 'Kan ikke sjekke tilordninger', 'Kunne ikke lagre', 'En annen modus er aktiv'],
        nl: ['Alleen groepsleden', 'Iedereen met multiplayer aan', 'Multiplayer wisselen', 'Wijziging niet bevestigd', 'De toets kan ook de vlucht beïnvloeden', 'Toewijzing niet te controleren', 'Opslaan mislukt', 'Andere modus actief'],
        pl: ['Tylko członkowie grupy', 'Wszyscy gracze online', 'Przełącz tryb wieloosobowy', 'Nie potwierdzono zmiany', 'Klawisz może też sterować samolotem', 'Nie udało się sprawdzić przypisań', 'Nie zapisano', 'Inny tryb aktywny'],
        pt: ['Só membros do grupo', 'Todos com multijogador ativo', 'Alternar multijogador', 'Alteração não confirmada', 'A tecla também pode afetar o voo', 'Falha ao verificar os comandos', 'Falha ao guardar', 'Outro modo ativo'],
        'pt-br': ['Somente membros do grupo', 'Todos com multijogador ativo', 'Alternar multijogador', 'Alteração não confirmada', 'A tecla também pode afetar o voo', 'Erro ao verificar os comandos', 'Erro ao salvar', 'Outro modo ativo'],
        ru: ['Только участники группы', 'Все игроки в сетевом режиме', 'Переключить сетевой режим', 'Смена режима не подтверждена', 'Кнопка может повлиять на полёт', 'Не удалось проверить назначение', 'Ошибка сохранения', 'Активен другой режим'],
        sv: ['Endast gruppmedlemmar', 'Alla med flerspelarläge på', 'Växla flerspelarläge', 'Ändring ej bekräftad', 'Knappen kan även påverka flygningen', 'Kan inte kontrollera knappar', 'Kunde inte spara', 'Annat läge aktivt'],
        th: ['เฉพาะสมาชิกกลุ่ม', 'ทุกคนที่เปิดโหมดผู้เล่นหลายคน', 'สลับโหมดผู้เล่นหลายคน', 'ยังไม่ยืนยันการเปลี่ยน', 'ปุ่มนี้อาจส่งผลต่อการบินด้วย', 'ตรวจสอบปุ่มไม่ได้', 'บันทึกไม่สำเร็จ', 'กำลังใช้โหมดอื่น'],
        tr: ['Yalnızca grup üyeleri', 'Çevrimiçi oyuncular', 'Çok oyunculu modu değiştir', 'Değişiklik doğrulanmadı', 'Tuş uçuşu da etkileyebilir', 'Atamalar denetlenemedi', 'Kaydedilemedi', 'Başka mod etkin'],
        vi: ['Chỉ thành viên trong nhóm', 'Mọi người chơi trực tuyến', 'Chuyển chế độ nhiều người', 'Thay đổi chưa được xác nhận', 'Phím cũng có thể tác động đến chuyến bay', 'Không thể kiểm tra phím', 'Không thể lưu', 'Đang dùng chế độ khác']
    };
    function tr(id, fallback) {
        try {
            const value = engine.translate('TT:' + id);
            if (value && value.indexOf(id) === -1 && !value.startsWith('TT:')) return value;
        } catch (_) { /* Use the fallback until the data store connects. */ }
        return fallback;
    }
    const name = tr('MENU.FLIGHTCONDITION.MULTIPLAYER', 'Multiplayer');
    const vars = host.g_externalVariables || {};
    const language = vars.currentLanguage || (host.document && host.document.documentElement.lang) ||
        (name === '多人游戏' ? 'zh-CN' : name === '多人遊戲' ? 'zh-TW' : 'en-US');
    const tag = language.replace(/_/g, '-').toLowerCase();
    const code = tag.split('-')[0];
    const words = copy[tag] || (code === 'zh' ? copy[/tw|hant|hk/.test(tag) ? 'zh-tw' : 'zh-cn'] : copy[code]) || copy.en;
    const bind = {
        cs:'Přiřadit zkratku',da:'Tildel genvej',de:'Kürzel zuweisen',el:'Ορισμός συντόμευσης',
        en:'Bind shortcut',es:'Asignar atajo',fi:'Määritä pikanäppäin',fr:'Définir le raccourci',
        hi:'शॉर्टकट सेट करें',hu:'Gyorsbillentyű',id:'Atur pintasan',it:'Assegna scorciatoia',
        ja:'ショートカットを割り当て',ko:'단축키 지정',ms:'Tetapkan pintasan',nb:'Tilordne hurtigtast',
        nl:'Sneltoets instellen',pl:'Przypisz skrót',pt:'Atribuir atalho',ru:'Назначить клавишу',
        sv:'Ange kortkommando',th:'ตั้งค่าปุ่มลัด',tr:'Kısayol ata',vi:'Gán phím tắt',
        zh:/tw|hant|hk/.test(tag)?'綁定快捷鍵':'绑定快捷键'
    };
    const plateLabels = {
        cs:'Jmenovky hráčů',da:'Spillernavne',de:'Spielernamen',el:'Ονόματα παικτών',
        en:'Player nameplates',es:'Nombres de jugadores',fi:'Pelaajien nimet',fr:'Noms des joueurs',
        hi:'खिलाड़ियों के नाम',hu:'Játékosnevek',id:'Nama pemain',it:'Nomi giocatori',
        ja:'プレイヤーのネームタグ',ko:'플레이어 이름표',ms:'Nama pemain',nb:'Spillernavn',
        nl:'Spelersnamen',pl:'Nazwy graczy',pt:'Nomes dos jogadores',ru:'Имена игроков',
        sv:'Spelarnamn',th:'ป้ายชื่อผู้เล่น',tr:'Oyuncu adları',vi:'Tên người chơi',
        zh:/tw|hant|hk/.test(tag)?'玩家銘牌':'玩家铭牌'
    };
    const traditional=/tw|hant|hk/.test(tag);
    // Most shipped language packs use the same word for the global switch
    // and the flight mode. Give the connection a distinct, short label.
    const connections = {
        cs:'Hra online',da:'Online multiplayer',de:'Online-Multiplayer',el:'Σύνδεση παικτών',
        en:'Online multiplayer',es:'Multijugador en línea',fi:'Verkkomoninpeli',fr:'Multijoueur en ligne',
        hi:'ऑनलाइन मल्टीप्लेयर',hu:'Online többjátékos',id:'Multipemain daring',it:'Multigiocatore online',
        ja:'マルチプレイ接続',ko:'온라인 멀티플레이',ms:'Pemain dalam talian',nb:'Flerspiller på nett',
        nl:'Online multiplayer',pl:'Połączenie z graczami',pt:'Multijogador online',ru:'Игра с другими',
        sv:'Flerspelarläge online',th:'ผู้เล่นหลายคนออนไลน์',tr:'Çevrimiçi çok oyunculu',
        vi:'Chơi cùng người khác',zh:traditional?'多人連線':'多人联机'
    };
    const local = {
        cs:'Jen doplněk',da:'Kun tilføjelse',de:'Nur Add-on',el:'Μόνο πρόσθετο',
        en:'Add-on only',es:'Solo complemento',fi:'Vain lisäosa',fr:'Extension uniquement',
        hi:'केवल ऐड-ऑन',hu:'Csak kiegészítő',id:'Hanya add-on',it:'Solo estensione',
        ja:'アドオンのみ',ko:'추가 기능 전용',ms:'Tambahan sahaja',nb:'Bare tillegget',
        nl:'Alleen add-on',pl:'Tylko dodatek',pt:'Só no complemento',ru:'Только дополнение',
        sv:'Endast tillägg',th:'เฉพาะส่วนเสริม',tr:'Yalnızca eklenti',vi:'Chỉ tiện ích',
        zh:traditional?'僅外掛':'仅插件'
    };
    const actions = {
        online:connections[code] || tr('MENU.DATA_MULTIPLAYER','Online multiplayer'),
        players:code==='zh'?(traditional?'多人遊戲':'多人游戏'):name,
        plates:plateLabels[code] || plateLabels.en
    };
    const conflict = tr('MENU.CONTROLS_CONFLICTS','Conflicts');
    const none = tr('GENERIC.NONE','None');
    const noConflict = code==='zh' ? (/tw|hant|hk/.test(tag)?'無衝突':'无冲突') :
        code==='en' ? 'No conflicts' : conflict + ' · ' + none;
    return {
        language, title:name, actions, pluginOnly:local[code] || local.en,
        native:tr('INPUT.KEY_UI_DISPLAY_NAMEPLATES_TOGGLE',code==='zh'?'切换名牌显示':'Toggle nameplates'),
        readOnly:code==='zh'?(traditional?'請在遊戲中選擇可編輯的控制預設':'请在游戏中选择可编辑的控制预设'):
            code==='en'?'Select an editable preset in MSFS':tr('MARKETPLACE.NOT_AVAILABLE','Unavailable'),
        presetRetry:code==='zh'?(traditional?'未能讀取控制預設，將自動重試':'未能读取控制预设，将自动重试'):
            code==='en'?'Couldn’t load preset. Retrying…':tr('LanguageDll.63756','…'),
        modeRefresh:code==='zh'?(traditional?'重新整理中…':'正在刷新…'):
            code==='en'?'Refreshing…':tr('LanguageDll.63756','…'),
        verifying:code==='zh'?(traditional?'正在核對遊戲鍵位…':'正在核对游戏键位…'):tr('LanguageDll.63756','…'),
        live:tr('MENU.FLIGHTCONDITION.LIVE_PLAYERS',code==='zh'?'实时玩家':'Live players'),
        air:tr('MENU.AIR_TRAFFIC_SHOW_NAMEPLATES',code==='zh'?'显示空中交通铭牌':'Show air traffic nameplates'),
        on:tr('MENU.ON',code==='zh'?'开启':'On'), off:tr('MENU.OFF',code==='zh'?'关闭':'Off'),
        details:words.slice(0,2), toggle:words[2], unconfirmed:words[3],
        warning:words[4], checkFailed:words[5], saveFailed:words[6], other:words[7],
        modes:[tr('MENU.FLIGHTCONDITION.OFF',code==='zh'?'关闭':'Off'),
            tr('MENU.FLIGHTCONDITION.ALL_PLAYERS',code==='zh'?'所有玩家':'All players')],
        reading:tr('LanguageDll.63756','…'), writing:'{mode}…',
        unavailable:tr('MARKETPLACE.NOT_AVAILABLE','Unavailable'),
        locked:tr('MARKETPLACE.NOT_AVAILABLE','Unavailable'),
        blocked:tr('MARKETPLACE.NOT_AVAILABLE','Unavailable'),
        unknown:tr('MARKETPLACE.NOT_AVAILABLE','Unknown'),
        refresh:tr('GENERIC.RETRY','Retry'), back:tr('GENERIC.BACK','Back'),
        settings:tr('GENERIC.SETTINGS','Settings'),
        clear:tr('MENU.INPUTKEY_CLEAR','Clear'), cancel:tr('GENERIC.CANCEL','Cancel'),
        assigned:tr('CONTROLS.FILTERS_ASSIGNED','Assigned'),
        cleared:tr('GAME.CHECKLIST_CLEARED','Cleared'),
        noConflict, unassigned:tr('INPUT.UNASSIGNED','Unassigned'),
        conflict, scan:bind[code] || bind.en,
        press:code==='zh'?(/tw|hant|hk/.test(tag)?'請按下按鍵…':'请按下按键…'):tr('MENU.CONTROLS.SCANNING','Listening…'),
        close:tr('GENERIC.CLOSE','Close'),
        devices:tr('MENU.CONTROLS.MAINSCREEN.DEVICES_LIST_TITLE','Devices'),
        minimize:tr('GAME.PANEL_TOOLTIP_MINIMIZE','Minimize'), restore:tr('GAME.PANEL_TOOLTIP_MAXIMIZE','Restore')
    };
});
