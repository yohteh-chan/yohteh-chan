// Ctrl + ホイールによるズームを禁止
window.addEventListener('wheel', function(e) {
    if (e.ctrlKey) {
        e.preventDefault();
    }
}, { passive: false });

// Ctrl + プラス / マイナス キーでのズームを禁止
window.addEventListener('keydown', function(e) {
    if (e.ctrlKey && (
        e.key === '+' || 
        e.key === '-' || 
        e.key === '=' || 
        e.code === 'NumpadAdd' || 
        e.code === 'NumpadSubtract' || 
        e.key === '0'
    )) {
        e.preventDefault();
    }
});

const craneMaster = { // クレーンのクラスおよび機種一覧を保持するマスターデータオブジェクト
    "13t クラス": [{ id: "KRM-13H-F2H", name: "KRM-13H-F2H" }],
    "16t・20t クラス": [
        { id: "16t_G3", name: "16t (G3)" },
        { id: "16t_G4", name: "16t (G4)" },
        { id: "16t_G5", name: "16t (G5)" },
        { id: "20t_G4", name: "20t (G4)" }
    ],
    "25t クラス": [
        { id: "25t_MR", name: "25t MR" }
    ]
};


function initCraneSelector() {
    const container = document.getElementById("crane-selector"); // クレーン選択UIを描画するためのコンテナ要素
    if (!container) return;

    for (const [className, cranes] of Object.entries(craneMaster)) { // クレーンクラス名と該当機種リストのエントリごとに反復処理
       const section = document.createElement("div"); // クラスごとのアコーディオンセクション用div要素

        section.className = "crane-section";

        const header = document.createElement("div"); // セクションの開閉用ヘッダーdiv要素
        header.className = "crane-header";
        header.textContent = `▼ ${className}`;
        header.onclick = () => section.classList.toggle("open");


        const content = document.createElement("div"); // セクション内の機種ボタン一覧を格納するdiv要素
        content.className = "crane-content";


        cranes.forEach(crane => {
            const btn = document.createElement("button"); // 個別クレーン詳細ページ遷移用ボタン要素
            btn.className = "crane-btn";
            btn.textContent = crane.name;
            btn.onclick = () => window.location.href = `crane-detail.html?id=${crane.id}`;
            content.appendChild(btn);
        });

        section.appendChild(header);
        section.appendChild(content);
        container.appendChild(section);
    }
}


document.getElementById('clear-cache-btn')?.addEventListener('click', () => {
    localStorage.clear();
    alert('キャッシュをクリアしました。ページを再読み込みします。');
    location.reload();
});


// sketch.js
const BaseDataSheetUrls = { // クレーン機種IDと対応するスプレッドシートAPIエンドポイントのマップ定数
    "KRM-13H-F2H": "https://script.google.com/macros/s/AKfycbzDnWVNkIFI0BTX_BpJAZxKEfPn2EVjZxovyBSEY2zEb7-gD3AOejB01Cl6y0G91k_t/exec",
    "KRM13HF2H": "https://script.google.com/macros/s/AKfycbzDnWVNkIFI0BTX_BpJAZxKEfPn2EVjZxovyBSEY2zEb7-gD3AOejB01Cl6y0G91k_t/exec",
    "KRM-25H-F": "https://script.google.com/macros/s/AKfycbwearflOrdHxWo5mbj0oA1ZxxA9XGCrpiwnXNdq5fwnmfFx00Ayhs0jp7rBnXHLHZmEkQ/exec",
    "KRM25HF": "https://script.google.com/macros/s/AKfycbwearflOrdHxWo5mbj0oA1ZxxA9XGCrpiwnXNdq5fwnmfFx00Ayhs0jp7rBnXHLHZmEkQ/exec"
};


// メモリ用キャッシュ
const craneDataCache = {};

async function getCraneData(model) {
    if (craneDataCache[model]) return craneDataCache[model];

    const localData = localStorage.getItem(`crane_data_${model}`); // ローカルストレージから取得した機種別キャッシュデータ文字列
    if (localData) {
        try {
            const parsedData = JSON.parse(localData); // キャッシュ文字列を復元したクレーン仕様データオブジェクト
            craneDataCache[model] = parsedData;

            return parsedData;
        } catch (e) {
            console.warn("キャッシュのパースに失敗したため再取得します", e);
            localStorage.removeItem(`crane_data_${model}`);
        }
    }

    const url = BaseDataSheetUrls[model]; // 取得対象モデルに対応するGASエンドポイントURL
    if (!url) {
        console.error(`モデル ${model} のURLが設定されていません。`);
        return null;
    }

    try {
        console.log(`[Fetch API] GASから ${model} のデータを新規取得します...`);
        const response = await fetch(url); // GASスプレッドシートAPIから取得したHTTPレスポンス
        const data = await response.json(); // APIレスポンスからパースしたクレーンデータJSON

        craneDataCache[model] = data;
        localStorage.setItem(`crane_data_${model}`, JSON.stringify(data));
        return data;
    } catch (error) {
        console.error("データ取得エラー:", error);
        throw new Error(`[FETCH_ERROR] ${model} のデータ取得に失敗しました: ${error.message}`);
    }
}


async function fetchCraneDataPreset(model, MaxHolizon, MaxHight, XsizeHolizon) {
    const data = await getCraneData(model); // 指定モデルのクレーン諸元データ
    if (!data) return null;

    const xlabelsGroup = document.getElementById('axis-labels-x'); // X軸の目盛りテキストを保持するSVGグループ要素
    const xlinesGroup = document.getElementById('grid-lines-x'); // X軸グリッド線を保持するSVGグループ要素
    const ylabelsGroup = document.getElementById('axis-labels-y'); // Y軸の目盛りテキストを保持するSVGグループ要素
    const ylinesGroup = document.getElementById('grid-lines-y'); // Y軸グリッド線を保持するSVGグループ要素

    if (xlabelsGroup) xlabelsGroup.innerHTML = '';
    if (xlinesGroup) xlinesGroup.innerHTML = '';
    if (ylabelsGroup) ylabelsGroup.innerHTML = '';
    if (ylinesGroup) ylinesGroup.innerHTML = '';

    const scale = 10; // グリッド描画時の縮尺スケール比率

    let xlinesHTML = ''; // X軸グリッド線として挿入するSVGマークアップ文字列
    let xlabelsHTML = ''; // X軸目盛りラベルとして挿入するSVGマークアップ文字列
    const XmaxVal = MaxHolizon / 10; // X軸目盛りを描画する最大値（10単位）
    for (let i = 0; i <= XmaxVal; i += 1) { // X軸の各目盛り位置を走査するループカウンタ変数
        const isMultipleOfFive = (i % 5 === 0); // 5の倍数（主要目盛り）であるかを判定する真偽値
        const dashStyle = isMultipleOfFive ? '' : 'stroke-dasharray="2,2"'; // 補助目盛り線用の破線スタイル属性文字列
        const xPos = i * scale; // 描画領域内におけるX軸グリッド線のSVG X座標

        xlinesHTML += `<line x1="${xPos}" y1="0" x2="${xPos}" y2="${MaxHight}" stroke="#444" stroke-width="1" ${dashStyle} />`;
        if (isMultipleOfFive) {
            xlabelsHTML += `<text id="x-label-${i}" x="${xPos}" y="0">${i}</text>`;
        }
    }
    if (xlinesGroup) xlinesGroup.innerHTML = xlinesHTML;
    if (xlabelsGroup) {
        xlabelsGroup.innerHTML = xlabelsHTML;
        xlabelsGroup.setAttribute('transform', `translate(0, ${MaxHight})`);
    }

    let ylinesHTML = ''; // Y軸グリッド線として挿入するSVGマークアップ文字列
    let ylabelsHTML = ''; // Y軸目盛りラベルとして挿入するSVGマークアップ文字列
    const ymaxVal = MaxHight / 10; // Y軸目盛りを描画する最大値（10単位）
    for (let i = 0; i <= ymaxVal; i += 1) { // Y軸の各目盛り位置を走査するループカウンタ変数
        const isMultipleOfFive = (i % 5 === 0); // 5の倍数（主要目盛り）であるかを判定する真偽値
        const isMultipleLastFive = (i < 5); // アウトリガー干渉領域等で線の開始位置を切り替える下部5目盛りの判定フラグ

        const dashStyle = isMultipleOfFive ? '' : 'stroke-dasharray="2,2"'; // 補助目盛り線用の破線スタイル属性文字列
        const dashStyle2 = isMultipleLastFive ? 0 : XsizeHolizon; // Y軸グリッド線の開始X座標（下部5目盛り未満は原点から描画）
        const yPos = MaxHight - i * scale; // 描画領域内におけるY軸グリッド線のSVG Y座標（上下反転補正）

        ylinesHTML += `<line x1="${dashStyle2}" y1="${yPos}" x2="${MaxHolizon}" y2="${yPos}" stroke="#444" stroke-width="1" ${dashStyle} />`;
        if (isMultipleOfFive) {
            ylabelsHTML += `<text id="y-label-${i}" x="-30" y="${yPos}">${i}</text>`;
        }
    }
    if (ylinesGroup) ylinesGroup.innerHTML = ylinesHTML;
    if (ylabelsGroup) ylabelsGroup.innerHTML = ylabelsHTML;

    return data;
}


// グローバル状態管理
let BoomAngle = 0; // 現在のブーム起伏角度（度）
let BoomWidth = 0; // 現在のブーム伸長長さ（m）
let SB = 0; // 特殊ブーム（Special Boom）の使用状態フラグ
let hasCounterweight = 0;   // 製品情報 B7（BaseData[6][1]）
let selectedCW = '0';       // 現状は '0'（CWなし）のみ
let counterweightOptions = [{ value: '0', label: 'CWなし' }]; // 空データ相当
let hasSpecialBoom = 1;     // 製品情報 B8（BaseData[7][1]）
let jibB = 0; // ジブ装着フラグ（1: ジブ装着中、0: ジブ未装着）
let JibSteps=[]; // ジブの段数や伸長設定段階の配列
let minAngle; // ブームの最小起伏角度制限値
let maxAngle; // ブームの最大起伏角度制限値
let BN; // ブーム段数（Boom Number）識別子
let outriggerNumber; // アウトリガーの張出幅段階番号
let J0Data =[]; // J0シートから取得した定格荷重テーブルの基底配列
let DAData; // 危険角度（Danger Angle）計算用の参照データテーブル
let MaxWeight;//定格荷重
let DengerAngle;//危険角度
let cachedLimitIndex = -1;// 危険角度のインデックス保持用キャッシュ変数
let FrontMode;//前方吊りの有無
let SL; // スリング長さまたは作業半径（Sling Length）

let isInitializing = false;// 初期化中かどうかを判定するフラグ
let jibIsInitializing = false;// 初期化中かどうかを判定するフラグ

//定格荷重
let minFrontNumber=1; // 前方吊り時の最小アウトリガー張出幅段階値
let minRearNumber=1; // 後方吊り時の最小アウトリガー張出幅段階値
let minRightNumber=1; // 右側方吊り時の最小アウトリガー張出幅段階値
let minLeftNumber=1; // 左側方吊り時の最小アウトリガー張出幅段階値
let outriggerLength=[1,1,1,1];//仮
let FrontAngle; // 前方領域判定の境界角度
let RearAngle; // 後方領域判定の境界角度
let valForJadge=[];//J0 A3~
let WeightJadge;//前方・後方吊り判定
let cabinAngle = 0 ;//旋回角度
let colVal=0; // 定格荷重表参照時の列オフセットインデックス値
let colVal1=0;//J0 アウトリガー幅
let colVal2=0;//J0 ブーム長
let outriggerStates = { fl: 1, fr: 1, rl: 1, rr: 1 }; // 各アウトリガー（前左・前右・後左・後右）の現在の張出段階状態


let rawWidth; // クレーン車体の原寸全幅（mmまたは設計値）
let rawHeight; // クレーン車体の原寸全高（mmまたは設計値）
let rawFrontX; // クレーン車体前輪／前端の原寸X座標オフセット
let rawRearX; // クレーン車体後輪／後端の原寸X座標オフセット
let rawPosY; // クレーン車体設置基準面の原寸Y座標位置

let rawEngineRoomSideWidth; // エンジンルーム側面の原寸幅

// フック・掛け数グローバル状態
let hookWeightKg = 0;         // 選択中フックの重さ(kg)
let wireParts = 4;            // ジブ未装着時の掛け数
let savedWireParts = 4;       // ジブ装着前の掛け数を退避
let wirePartsOptions = [4];   // 製品情報 B34 から取得する掛け数候補
let hookMasterList = [];      // 製品情報 S〜U列 から取得するフック一覧
let selectedHookIndex = 0;    // 現在選択中のフックインデックス

let wireCalcData = []; // ワイヤーロープ強度や巻上げ計算用の諸元配列

let presetValues = [];//ブームの格段

let syncBoomPresetTicks = null; // ブーム長スライダーの目盛り更新用同期コールバック関数


function applyBoomPresetValues(sheetData) {
    if (!Array.isArray(sheetData)) return;
    const boomCount = Number(sheetData?.[1]?.[15]) || 6; // シートデータから取得したブーム段数（デフォルト6）
    const nextValues = sheetData // シート定義から抽出・換算したブーム長のプリセット値配列
        .slice(4, 4 + boomCount)
        .map(row => Number(row?.[15]) / 100)
        .filter(Number.isFinite);

    if (nextValues.length > 0) {
        presetValues = nextValues;
    }
    if (typeof syncBoomPresetTicks === 'function') {
        syncBoomPresetTicks(presetValues);
    }
}


// 製品情報 B34（0-indexed: row 33, col 1）から掛け数候補を取得（例: "4,8" -> [4, 8]）
function loadWirePartsFromBaseData(sheetData) {
    const raw = sheetData?.[33]?.[1]; // 製品情報シートの掛け数候補セル生値文字列
    const parsed = String(raw ?? '') // カンマ区切りの数値をパースして抽出した掛け数候補数値の配列
        .split(',')
        .map(v => Number(v.trim()))
        .filter(n => Number.isFinite(n) && n > 0);

    wirePartsOptions = parsed.length > 0 ? parsed : [4];
    if (!wirePartsOptions.includes(wireParts)) {
        wireParts = wirePartsOptions[0];
        savedWireParts = wireParts;
    }

   const selectEl = document.getElementById('wire-parts-select'); // ワイヤー掛け数切り替え用セレクトボックス要素
    if (selectEl) {
        selectEl.innerHTML = wirePartsOptions
            .map(n => `<option value="${n}">${n}</option>`)
            .join('');
    }
}


// 製品情報 S〜U列（col 18, 19, 20）からフック一覧を取得
function loadHooksFromBaseData(sheetData) {
    if (!Array.isArray(sheetData)) return;

    const list = []; // シートから読み出したフック設定一覧を一時格納する配列
    // 3行目（0-indexed: 2）以降を走査（"フック数" 行はスキップ）
    for (let r = 2; r < sheetData.length; r++) { // フック定義テーブル行を順次走査する行インデックスループ変数
        const labelS = String(sheetData[r]?.[18] ?? '').trim(); // S列（例: "子1  kg", "親1  kg"） // S列から取得したフック種別ラベル文字列
        const weightRaw = sheetData[r]?.[19];                   // T列（重さ kg） // T列から取得したフック重量の生データ値
        const nameU = String(sheetData[r]?.[20] ?? '').trim();  // U列（フック名: 例 "1.8", "13"） // U列から取得したフック名称文字列

        if (!labelS || labelS.includes('フック数')) continue;
        if (!labelS.includes('親') && !labelS.includes('子')) continue;

        const weightKg = Number(weightRaw); // 生データを数値型に変換したフック自重（kg）
        list.push({
            type: labelS.includes('子') ? 'child' : 'parent',
            rawLabel: labelS,
            name: nameU || labelS,
            weightKg: Number.isFinite(weightKg) ? weightKg : 0
        });
    }


    hookMasterList = list;

  // 初期選択は「親」があれば最初の親、なければ先頭
    const defaultParentIdx = hookMasterList.findIndex(h => h.type === 'parent'); // 初期選択とする親フックのインデックス番号
    selectedHookIndex = defaultParentIdx >= 0 ? defaultParentIdx : 0;

    if (hookMasterList[selectedHookIndex]) {
        hookWeightKg = hookMasterList[selectedHookIndex].weightKg;
    }

    renderHookSelectOptions();
}


  
function renderHookSelectOptions() {
    const hookSelectEl = document.getElementById('hook-type-select'); // フック種別を選択するドロップダウン要素
    if (!hookSelectEl) return;

    hookSelectEl.innerHTML = hookMasterList
        .map((h, idx) => `<option value="${idx}">${h.name}</option>`)
        .join('');
    hookSelectEl.value = String(selectedHookIndex);
}


function formatHookTonLabel(hook) {
    if (!hook?.name) return '';
    const raw = String(hook.name).trim(); // トン数表記整形前のフック名生文字列
    return /t$/i.test(raw) ? raw : `${raw}t`;
}


// 親フック（面取りブロック＋フック）：赤色＋中央にトン数表示
function createMainHookSvgIcon(tonLabel = '') {
    const headColor = '#d80606'; // 親フック本体および滑車ブロックの描画色コード
    // フックアイコン中央に描画する定格トン数表示のSVGテキストマークアップ
    const labelText = tonLabel ? `
        <text x="32" y="42"
              fill="#fff"
              font-size="13"
              font-weight="700"
              text-anchor="middle"
              dominant-baseline="central">${tonLabel}</text>
    ` : '';

    return `
        <svg viewBox="0 0 64 104" aria-hidden="true">
            <path d="M22 4 L42 4 L54 22 L54 46 L42 64 L37 64 L37 72 L27 72 L27 64 L22 64 L10 46 L10 22 Z"
                  fill="${headColor}" />
            <path d="M32 70
                     A 14 14 0 1 1 18 84
                     L 26 84
                     A 6.5 6.5 0 1 0 32 77.5
                     L 32 70 Z"
                  fill="${headColor}" />
            <path d="M18 84 L26 84 L15 79 L13 87 Z" fill="${headColor}" />
            ${labelText}
        </svg>
    `;
}



// ジブ装着時（ジブ設定モーダルと同系統のフックアイコン）
function createJibHookButtonSvgIcon() {
    const headColor = '#d80606'; // ジブフックアイコンの描画色コード
    return `
        <svg viewBox="0 0 28 54" aria-hidden="true">
            <rect x="5" y="2" width="18" height="27" rx="1"
                  fill="none" stroke="${headColor}" stroke-width="3" />
            <path d="M11 29 L11 33.5 L17 33.5 L17 29" fill="${headColor}" />
            <path d="M14 33.5 A 8.5 8.5 0 1 1 5.5 42 L 8.8 42 A 5.2 5.2 0 1 0 14 36.8 Z"
                  fill="${headColor}" />
        </svg>
    `;
}

function getEffectiveWireParts() {
    const currentHook = hookMasterList[selectedHookIndex]; // 現在選択されているフック情報オブジェクト
    if (jibB === 1 || currentHook?.type === 'child') {
        return 1;
    }
    return wireParts;
}



function getCurrentSelectedHook() {
    if (jibB === 1) {
        // ジブモード時は「子」フックを優先参照
        return hookMasterList.find(h => h.type === 'child') || hookMasterList[selectedHookIndex] || null;
    }
    return hookMasterList[selectedHookIndex] || null;
}


function syncBoomHookButton() {
    const iconEl = document.getElementById('boom-hook-icon'); // ブーム先端のフックアイコン表示領域要素
    const captionEl = document.getElementById('boom-hook-caption'); // フックの名称・トン数を表示するキャプション要素
    const selectEl = document.getElementById('wire-parts-select'); // 掛け数選択のセレクトボックス要素
    const hookSelectEl = document.getElementById('hook-type-select'); // フック種別選択のセレクトボックス要素
    const weightTextEl = document.getElementById('hook-weight-value'); // フック重量（kg）を表示するテキスト要素
    const noteEl = document.getElementById('hook-jib-lock-note'); // ジブ装着時のフック選択固定注記テキスト要素
    const subInfoEl = document.querySelector('.hook-sub-info'); // フック補足情報表示コンテナ要素

    const isJibAttached = jibB === 1; // ジブが装着されているかどうかの真偽値
    const currentHook = getCurrentSelectedHook(); // 現在のジブ状態等を考慮して確定した選択中フック情報

   const isChildHook = Boolean(currentHook && currentHook.type === 'child'); // 子フックが選択されているかどうかの判定フラグ
    const isSingleLineLocked = isJibAttached || isChildHook; // 掛け数を1本に固定する条件（ジブ装着中または子フック選択中）の真偽値
    const effectiveParts = getEffectiveWireParts(); // ジブ・フック状態を加味した実際に適用されるワイヤー掛け数


    const hookDialogEl = document.getElementById('hook-setting-dialog'); // フック設定モーダルのdialog要素
    if (hookDialogEl) {
        hookDialogEl.dataset.singleLineLocked = isSingleLineLocked ? '1' : '0';
        if (!isSingleLineLocked) {
            delete hookDialogEl.dataset.lockNoteVisible;
        }
    }
    if (noteEl && !isSingleLineLocked) {
        noteEl.style.display = 'none';
    }
    if (currentHook) {
        hookWeightKg = currentHook.weightKg;
    }

    const tonLabel = formatHookTonLabel(currentHook); // トン数表記（例: "13t"）に整形されたフック名文字列

    if (iconEl) {
        iconEl.innerHTML = (isJibAttached || isChildHook)
            ? createJibHookButtonSvgIcon()
            : createMainHookSvgIcon(tonLabel);
    }

    if (captionEl) {
        captionEl.textContent = `${effectiveParts}本`;
    }

    if (selectEl) {
        if (isSingleLineLocked) {
            if (!selectEl.querySelector('option[value="1"]')) {
                const opt1 = document.createElement('option'); // 1本掛け固定時に一時追加するoption要素
                opt1.value = '1';
                opt1.textContent = '1';
                opt1.dataset.tempJib = '1';
                selectEl.prepend(opt1);
            }
            if (!isJibAttached && wirePartsOptions.includes(Number(selectEl.value))) {
                savedWireParts = Number(selectEl.value);
            }
            selectEl.value = '1';
            selectEl.disabled = true;
        } else {
            if (!wirePartsOptions.includes(1)) {
                selectEl.querySelector('option[data-temp-jib="1"]')?.remove();
            }
            selectEl.disabled = false;
            const restoreVal = wirePartsOptions.includes(savedWireParts) ? savedWireParts : wireParts; // ロック解除時に復元する掛け数値
            selectEl.value = String(restoreVal);
        }
    }

    if (hookSelectEl && hookMasterList.length > 0) {
        const displayIdx = isJibAttached
            ? Math.max(0, hookMasterList.findIndex(h => h.type === 'child'))
            : selectedHookIndex; // フック選択ドロップダウンに表示するインデックス番号
        hookSelectEl.value = String(displayIdx);
        hookSelectEl.disabled = isJibAttached;
    }

    if (weightTextEl) {
        weightTextEl.textContent = `${hookWeightKg} kg`;
    }

    if (noteEl) {
        noteEl.style.display = isSingleLineLocked ? 'block' : 'none';
    }

    if (subInfoEl) {
        const hookLabel = currentHook ? `${tonLabel || currentHook.name}フック` : 'フック'; // 補足情報に表示するフック名称ラベル
        const weightLabel = hookWeightKg > 0 ? `${hookWeightKg}kg` : ''; // 補足情報に表示するフック重量ラベル
        subInfoEl.textContent = `${hookLabel} ${weightLabel}\u3000:\u3000${effectiveParts}本`;
    }
    const hookAnchor = getHookAnchorSpec(); // 現在のブーム・ジブ先端におけるフックアンカー座標情報
    updateHookDrawing();
}

document.addEventListener('DOMContentLoaded', () => {
    const triggerBtn = document.getElementById('boom-hook-trigger'); // フック設定モーダルを開くトリガーボタン要素
    const hookDialog = document.getElementById('hook-setting-dialog'); // フック設定モーダルのdialog要素
    const hookHeader = document.getElementById('hook-setting-dialog-header'); // モーダルのドラッグ移動用ヘッダー要素
    const closeBtn = document.getElementById('hook-setting-close-btn'); // モーダルを閉じる×ボタン要素
    const weightInput = document.getElementById('hook-weight-input'); // フック自重を手入力するinput要素
    const partsSelect = document.getElementById('wire-parts-select'); // 掛け数を選択するselect要素
    const noteEl = document.getElementById('hook-jib-lock-note'); // 1本掛け固定時の注記表示要素

    if (hookDialog && hookHeader && typeof makeElementDraggable === 'function' && !hookHeader.dataset.dragBound) {
        hookHeader.dataset.dragBound = '1';
        makeElementDraggable(hookDialog, hookHeader);
    }

    if (weightInput) {
        weightInput.value = String(hookWeightKg);
        weightInput.addEventListener('input', () => {
            const parsed = Number(weightInput.value); // 入力文字列を数値に変換したフック重量値
            hookWeightKg = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
            syncBoomHookButton();
        });
    }
    const lockNoteTargets = [ // ホバーまたはフォーカス時に固定注記を表示する対象要素配列
        document.getElementById('hook-type-select'),
        document.getElementById('wire-parts-select')
    ].filter(Boolean);

    const setLockNoteHover = (visible) => { // 固定注記テキストの表示・非表示を切り替えるコールバック関数
        if (!hookDialog) return;
        const isLocked = hookDialog.dataset.singleLineLocked === '1'; // 現在1本掛け固定状態であるかの真偽値
        if (visible && isLocked) {
            hookDialog.dataset.lockNoteVisible = '1';
            if (noteEl) noteEl.style.display = 'block';
        } else {
            delete hookDialog.dataset.lockNoteVisible;
            if (noteEl) noteEl.style.display = 'none';
        }
    };

    lockNoteTargets.forEach((el) => {
        el.addEventListener('pointerenter', () => setLockNoteHover(true));
        el.addEventListener('pointerleave', () => setLockNoteHover(false));
        el.addEventListener('focus', () => setLockNoteHover(true));
        el.addEventListener('blur', () => setLockNoteHover(false));
    });

    if (partsSelect) {
        partsSelect.addEventListener('change', () => {
            if (jibB === 1) {
                partsSelect.value = '1';
                return;
            }
            wireParts = Number(partsSelect.value) || 1;
            savedWireParts = wireParts;
            syncBoomHookButton();
            if (typeof MaxWeit === 'function') MaxWeit();
        });
    }





    closeBtn?.addEventListener('click', () => {
        hookDialog?.removeAttribute('open');
    });


    const hookSelect = document.getElementById('hook-type-select'); // フック種別ドロップダウンのselect要素
    if (hookSelect) {
        hookSelect.addEventListener('change', () => {
            if (jibB === 1) return;
            selectedHookIndex = Number(hookSelect.value) || 0;
            if (hookMasterList[selectedHookIndex]) {
                hookWeightKg = hookMasterList[selectedHookIndex].weightKg;
            }
            syncBoomHookButton();
            updateHookDrawing();
            if (typeof MaxWeit === 'function') MaxWeit();
        });
    }


    syncBoomHookButton();
});

function openBoomAngleDialogTab(tabId) {
  const dialog = document.getElementById("boom-angle-dialog"); // ブーム・ジブ設定モーダルのdialog要素
  if (!dialog) return;

  const tabs = dialog.querySelectorAll(".dialog-tabs .tab-btn"); // モーダル内のタブ切り替えボタン要素群
  const contents = dialog.querySelectorAll(".dialog-body .tab-content"); // タブに対応する各コンテンツパネル要素群

  tabs.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabId);
  });
  contents.forEach((panel) => {
    panel.classList.toggle("active", panel.id === tabId);
  });

if (!dialog.open && !dialog.hasAttribute("open")) {
    if (typeof dialog.show === "function") {
      dialog.show();
    }
    dialog.setAttribute("open", "");
    positionDialogCenteredIfFirstTime(dialog);
  }

  if (typeof disableScroll === "function") disableScroll();
  if (typeof bringToFront === "function") bringToFront(dialog);
  bringToFront();
}

function openOutriggerDialogPage(pageNum) {
  const dialog = document.getElementById("outrigger-dialog"); // アウトリガー・旋回設定モーダルのdialog要素
  if (!dialog) return;

  if (typeof initOutriggerPagedDialog === "function" && dialog.dataset.pagedInitialized !== "1") {
    initOutriggerPagedDialog();
  }

  const targetPage = pageNum === 2 ? 2 : 1; // 表示対象のページ番号（1:張出設定 / 2:旋回角度）
  const page1 = dialog.querySelector("#outrigger-page-1"); // 1ページ目（アウトリガー張出設定）コンテナ要素
  const page2 = dialog.querySelector("#outrigger-page-2"); // 2ページ目（旋回角度設定）コンテナ要素
  const pageTabs = dialog.querySelectorAll(".outrigger-page-tab-btn"); // ページ切り替えタブボタン要素群

  if (targetPage !== 1 && typeof clearOutriggerSelection === "function") {
    clearOutriggerSelection();
  }

  pageTabs.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === String(targetPage));
  });
  page1?.classList.toggle("active", targetPage === 1);
  page2?.classList.toggle("active", targetPage === 2);

  if (targetPage === 2) {
    if (typeof syncRotationOutriggerOverlay === "function") syncRotationOutriggerOverlay();
    if (typeof syncCabinRotationUI === "function") syncCabinRotationUI();
  } else if (typeof syncAllOutriggerVisuals === "function") {
    syncAllOutriggerVisuals();
  }

if (!dialog.open && !dialog.hasAttribute("open")) {
    if (typeof dialog.show === "function") {
      dialog.show();
    }
    dialog.setAttribute("open", "");
    positionDialogCenteredIfFirstTime(dialog);
  }

  if (typeof bringToFront === "function") bringToFront(dialog);
  bringToFront();
}

function openHookSettingDialog(triggerEl) {
  const hookDialog = document.getElementById("hook-setting-dialog"); // フック設定モーダルのdialog要素
  if (!hookDialog) return;

  if (typeof syncBoomHookButton === "function") {
    syncBoomHookButton();
  }

if (!hookDialog.open && !hookDialog.hasAttribute("open")) {
    if (typeof hookDialog.show === "function") {
      hookDialog.show();
    }
    hookDialog.setAttribute("open", "");
    positionDialogCenteredIfFirstTime(hookDialog);
  }

  if (typeof bringToFront === "function") bringToFront(hookDialog);
   bringToFront();
}

function bindSvgModalTriggers() {
  const bindTrigger = (selector, handler) => { // 指定セレクタの全要素に一度だけクリックイベントを登録するヘルパー関数
    document.querySelectorAll(selector).forEach((el) => {
      if (el.dataset.modalTriggerBound === "1") return;
      el.dataset.modalTriggerBound = "1";
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        handler(el);
      });
    });
  };

// ブーム -> ブーム設定タブ
  bindTrigger("#boom, #boom-trigger", () => openBoomAngleDialogTab("tab-boom"));

  // ジブ -> ジブ設定タブ
  bindTrigger("#jib, #jibHead, #jib-trigger", () => openBoomAngleDialogTab("tab-jib"));

  // キャビン -> 旋回角度タブ（2枚目）
  bindTrigger("#Cabin", () => openOutriggerDialogPage(2));

  // アウトリガー -> 張出設定タブ（1枚目）
  bindTrigger(
    "#outriggers-rear-left, #outriggers-rear-right, #outriggers-front-left, #outriggers-front-right, #outrigger-sidebar-trigger",
    () => openOutriggerDialogPage(1)
  );

  // フック -> フック設定モーダル
  bindTrigger("#hook, #boom-hook-trigger", (el) => openHookSettingDialog(el));
}

document.addEventListener("DOMContentLoaded", () => {
  bindSvgModalTriggers();

  const ratingCloseBtn = document.getElementById("rating-limit-close-btn"); // 定格荷重制限モーダルを閉じるボタン要素
  const ratingDialog = document.getElementById("rating-limit-dialog"); // 定格荷重制限モーダルのdialog要素
  ratingCloseBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    ratingDialog?.close();
  });
});


const CRANE_DEFAULT_COLOR = '#f7b95c'; // メーカー別の規定色

const CRANE_COLORS = { // クレーン各部の描画カラー設定オブジェクト
    primary: CRANE_DEFAULT_COLOR, // ブーム・キャビン・エンジンルーム・アウトリガー等の塗り色
    stroke: '#f7b95c',            // エンジンルーム枠線色
    opacity: 1                    // 塗りの不透明度（0.0〜1.0）
};

function applyCraneColors(colors = CRANE_COLORS) {
    const primary = colors.primary || CRANE_DEFAULT_COLOR; // 適用するメインカラーコード
    const stroke  = colors.stroke  || '#f7b95c'; // 適用する枠線カラーコード
    const opacity = colors.opacity ?? 1; // 適用する不透明度値

    const root = document.documentElement; // CSSカスタムプロパティを書き換えるルート要素
    root.style.setProperty('--crane-primary', primary);
    root.style.setProperty('--engine-room-stroke', stroke);
    root.style.setProperty('--crane-opacity', String(opacity));

    ['engine-room', 'engine-room-side'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.setAttribute('fill', primary);
        el.setAttribute('fill-opacity', String(opacity));
        el.setAttribute('stroke', stroke);
        el.setAttribute('stroke-opacity', '1');
    });

    const cabinEl = document.getElementById('Cabin');
    if (cabinEl) {
        cabinEl.setAttribute('fill', primary);
        cabinEl.setAttribute('fill-opacity', String(opacity));
    }
}

let jibSheetsData = {}; // ジブ用定格荷重シートデータ（J1 / J2 / J3）の保持オブジェクト

let outriggerInnerMode = 'X'; // 製品情報 D12 ('H' または 'X')

// 製品情報 D12 の値を正規化して取得
function resolveOutriggerInnerMode(sheetData) {
    const raw = sheetData?.[11]?.[3]; // 製品情報シート D12 の生値
    const normalized = String(raw ?? '').trim().toUpperCase(); // 空白除去・大文字化したアウトリガー格納方式文字列
    return normalized === 'H' ? 'H' : 'X';
}

let BaseData = []; // 製品情報シートの2次元配列データ
let DDData = []; // 描画情報シートの2次元配列データ

// 段数（level: 1..outriggerNumber）から 0..1 の張出比率を返す
function getOutriggerRatio(level) {
    const maxNum = Math.max(2, Number(outriggerNumber) || 3); // 最大張出段数（最低2）
    const num = Math.max(1, Math.min(maxNum, Number(level) || 1));
    if (maxNum <= 1) return 1;
     const t = (num - 1) / (maxNum - 1); // 0〜1に正規化した張出比率
    if (outriggerInnerMode === 'H') {
        return t;
    }
    return 0.35 + 0.65 * t;
}

let selectedOutriggerPositions = new Set(); // 現在選択中のアウトリガー位置（'fl','fr','rl','rr'）を保持するSet

// 1枚目（ボタンラベル＋転用SVG）と2枚目（旋回角度＋アウトリガーSVG）を一括同期
function syncAllOutriggerVisuals() {
    syncOutriggerOverviewSvg();
    syncRotationOutriggerOverlay();
    syncCabinRotationUI();
    syncSliderToSelectedOutriggers();
    syncOutriggerPairButtonsState();
    syncFrontRearZoneSectors();
    syncSidebarOutriggerOverview();
}

function setOutriggerSelectEnabled(enabled) {
     const sliderEl = document.getElementById('outrigger-slider'); // アウトリガー張出幅スライダー要素
    if (sliderEl) {
        sliderEl.disabled = !enabled;
    }
}

function getOutriggerSliderLabelText(level) {
    const maxNum = Number(outriggerNumber) || 3; // 最大張出段数
    const num = Math.max(1, Math.min(maxNum, Number(level) || 1)); // 正規化した段数
    const row = BaseData[11 + num]; // 製品情報シートの該当段数行データ
    if (row && row[3] != null && !Number.isNaN(Number(row[3]))) {
        return `${Number(row[3]) / 1000}m`;
    }
    return '';
}


function syncOutriggerMinLockUI() {
    const maxNum = Math.max(2, Number(outriggerNumber) || 3); // 最大張出段数
    const minAllowed = getMinAllowedOutriggerLevel(); // 最小許容段数
    const sliderEl = document.getElementById('outrigger-slider'); // 張出スライダー要素
    const ticksEl = document.getElementById('outrigger-slider-ticks'); // スライダー目盛りコンテナ要素
    const rowEl = sliderEl?.closest('.outrigger-slider-row'); // スライダー行の親要素

    if (rowEl) {
        rowEl.classList.toggle('is-jib-locked', minAllowed > 1);
    }

    if (sliderEl) {
        sliderEl.min = '1';
        sliderEl.max = String(maxNum);
        if (Number(sliderEl.value) < minAllowed) {
            sliderEl.value = String(minAllowed);
        }

        const curVal = Math.max(1, Math.min(maxNum, Number(sliderEl.value) || 1)); // 現在のスライダー値
        const lockPercent = ((minAllowed - 1) / (maxNum - 1)) * 100; // ロック下限のパーセント位置
        const valPercent = Math.max(lockPercent, ((curVal - 1) / (maxNum - 1)) * 100); // 現在値のパーセント位置

        sliderEl.style.setProperty('--outrigger-lock-pct', `${lockPercent}%`);
        sliderEl.style.setProperty('--outrigger-val-pct', `${valPercent}%`);
        sliderEl.classList.toggle('has-min-lock', minAllowed > 1);
    }

    if (ticksEl) {
        ticksEl.querySelectorAll('[data-level]').forEach(span => {
            const lvl = Number(span.dataset.level); // 目盛り要素が示す段数
            const locked = lvl < minAllowed || lvl > maxNum; // ロック対象かどうかの判定フラグ
            span.dataset.locked = locked ? '1' : '0';
            span.style.pointerEvents = locked ? 'none' : 'auto';
            span.style.opacity = locked ? '0.35' : '1';
        });
    }
}



function syncOutriggerSelectLockState() {
    const positions = ['fl', 'fr', 'rl', 'rr']; // 4本のアウトリガー識別子配列
    const selectedKeys = positions.filter(pos => selectedOutriggerPositions.has(pos)); // 選択中のアウトリガーキー配列
    const isAnySelected = selectedKeys.length > 0; // いずれかが選択されているかの真偽値
    setOutriggerSelectEnabled(true);

    const sliderEl = document.getElementById('outrigger-slider'); // 張出スライダー要素
    const labelEl = document.getElementById('outrigger-slider-label'); // 張出幅ラベル要素
    if (sliderEl && labelEl) {
        if (!isAnySelected) {
            labelEl.textContent = '未選択';
        } else {
            const firstLevel = Number(outriggerStates[selectedKeys[0]]) || 1; // 先頭選択要素の段数
            const allSame = selectedKeys.every(k => Number(outriggerStates[k]) === firstLevel); // 全選択要素が同段数か
            sliderEl.value = String(firstLevel);
            labelEl.textContent = allSame
                ? getOutriggerSliderLabelText(firstLevel)
                : '複数値あり';
        }
    }


    const levels = positions.map(pos => Number(outriggerStates[pos]) || 1); // 各アウトリガーの現在段数配列
    minFrontNumber = Math.min(levels[0], levels[1]);
    minRearNumber  = Math.min(levels[2], levels[3]);
    minRightNumber = Math.min(levels[1], levels[3]);
    minLeftNumber  = Math.min(levels[0], levels[2]);
    outriggerLength = levels;
}




function syncJibSheetsFromModelData(modelData) {
    if (!modelData || typeof modelData !== 'object') return;
    const next = {}; // 抽出後のジブシート保持用オブジェクト
    ['J1', 'J2', 'J3'].forEach(key => {
        if (Array.isArray(modelData[key])) {
            next[key] = modelData[key];
        }
    });
    jibSheetsData = next;
}


// 現在のジブ長（m換算）と SL フラグから参照シート名（'J1' / 'J2' / 'J3'）を返す
function resolveJibSheetName() {
    const jibLenEl = document.getElementById('jib-length-slider');
    const rawVal = Number(jibLenEl?.value) || 0;
    const steps = (Array.isArray(JibSteps) ? JibSteps : [])
        .map(Number)
        .filter(Number.isFinite);

    if (steps.length === 0) {
        return Array.isArray(jibSheetsData?.J1) ? 'J1' : '';
    }

    const maxStep = Math.max(...steps);
    const jibLenM = (maxStep > 0 && rawVal <= maxStep * 1.05) ? rawVal : rawVal / 10;

    let stageIndex = 0;
    if (SL === 1) {
        const hitIdx = steps.findIndex((step) => jibLenM <= step + 1e-6);
        stageIndex = hitIdx === -1 ? steps.length - 1 : hitIdx;
    } else {
        let bestIdx = 0;
        let bestDiff = Math.abs(steps[0] - jibLenM);
        for (let i = 1; i < steps.length; i++) {
            const diff = Math.abs(steps[i] - jibLenM);
            if (diff < bestDiff) {
                bestDiff = diff;
                bestIdx = i;
            }
        }
        stageIndex = bestIdx;
    }

    const preferredKeys = ['J1', 'J2', 'J3'];
    const clampedIdx = Math.min(stageIndex, preferredKeys.length - 1);

    // 該当段数（J1/J2/J3）を優先し、無ければ近い段数へフォールバック
    for (let offset = 0; offset < preferredKeys.length; offset++) {
        const candidates = [
            preferredKeys[clampedIdx - offset],
            preferredKeys[clampedIdx + offset]
        ].filter(Boolean);

        for (const key of candidates) {
            if (Array.isArray(jibSheetsData?.[key]) && jibSheetsData[key].length > 0) {
                return key;
            }
        }
    }

    return '';
}

// 全張り想定のアウトリガー幅（m）を取得
function getFullOutriggerWidthMeters() {
    const maxOutrigger = Math.max(1, Number(outriggerNumber) || 1);
    const row = BaseData?.[11 + maxOutrigger];
    const rawMm = row?.[3];
    if (rawMm !== undefined && rawMm !== null && rawMm !== '' && Number.isFinite(Number(rawMm))) {
        return Number(rawMm) / 1000;
    }

    const widths = (DAData?.[0] || [])
        .slice(1)
        .map(Number)
        .filter(Number.isFinite);
    return widths.length > 0 ? Math.max(...widths) : null;
}


// ジブ装着時の定格荷重（J1 / J2 / J3）を解決
function resolveJibMaxWeight() {

    
    const sheetName = resolveJibSheetName();
    const sheet = jibSheetsData?.[sheetName];
    if (!Array.isArray(sheet) || sheet.length < 4) return '';

    const boomLenRow   = sheet[0] || []; // 1行目: ブーム長
    const widthRow     = sheet[1] || []; // 2行目: アウトリガー幅
    const jibAngleRow  = sheet[2] || []; // 3行目: ジブ角度

    // 現在のブーム長（m換算：既存コードの resolveJibDangerAngle と合わせる）
    const boomLenEl = document.getElementById('boom-length-slider');
    const boomLenM = (Number(boomLenEl?.value) || 0) / 10;

    // 現在のジブ角度・ブーム角度
    const jibAngleEl = document.getElementById('jib-slider');
    const currentJibAngle = Number(jibAngleEl?.value);
    const currentBoomAngle = Number(BoomAngle);

    if (!Number.isFinite(currentJibAngle) || !Number.isFinite(currentBoomAngle)) return '';

    const maxCols = Math.max(boomLenRow.length, widthRow.length, jibAngleRow.length);
const isFrontOrRear = (WeightJadge === 1 || WeightJadge === 2);
const targetWidth = isFrontOrRear
    ? (getFullOutriggerWidthMeters() ?? getActiveOutriggerWidthMeters())
    : getActiveOutriggerWidthMeters();

    // 1. 全張り想定のアウトリガー幅に一致（または最も近い安全側）の列を絞る
    const validWidths = [];
    for (let col = 1; col < maxCols; col++) {
        const w = Number(widthRow[col]);
        if (Number.isFinite(w)) validWidths.push(w);
    }

    let candidateCols = [];
    if (validWidths.length === 0 || targetWidth === null) {
        for (let col = 1; col < maxCols; col++) candidateCols.push(col);
    } else {
        // まず完全一致を試す
        for (let col = 1; col < maxCols; col++) {
            const w = Number(widthRow[col]);
            if (Number.isFinite(w) && Math.abs(w - targetWidth) < 1e-6) {
                candidateCols.push(col);
            }
        }
        // 一致しなければ「targetWidth 以下で最大」→ なければ「シート内の最大幅」
        if (candidateCols.length === 0) {
            const leWidths = validWidths.filter(w => w <= targetWidth + 1e-6);
            const chosenWidth = leWidths.length > 0
                ? Math.max(...leWidths)
                : Math.max(...validWidths);

            for (let col = 1; col < maxCols; col++) {
                const w = Number(widthRow[col]);
                if (Number.isFinite(w) && Math.abs(w - chosenWidth) < 1e-6) {
                    candidateCols.push(col);
                }
            }
        }
    }

    

    // 2. ブーム長：現在値「以上」で最小の区分（なければ最大側へフォールバック）
    const boomLengths = candidateCols
        .map(col => Number(boomLenRow[col]))
        .filter(Number.isFinite);
    if (boomLengths.length > 0) {
        const geBooms = boomLengths.filter(v => v >= boomLenM - 1e-6).sort((a, b) => a - b);
        const targetBoomLen = geBooms.length > 0 ? geBooms[0] : Math.max(...boomLengths);
        candidateCols = candidateCols.filter(col => Math.abs(Number(boomLenRow[col]) - targetBoomLen) < 1e-6);
    }

    // 3. ジブ角度：現在値「以上」で最小の列（なければ candidateCols 内の最大値）
    const angles = candidateCols
        .map(col => Number(jibAngleRow[col]))
        .filter(Number.isFinite);
    if (angles.length === 0) return '';

    const geAngles = angles
        .filter(v => v >= currentJibAngle - 1e-6)
        .sort((a, b) => a - b);
    const targetJibAngle = geAngles.length > 0 ? geAngles[0] : Math.max(...angles);

    const finalCols = candidateCols.filter(
        col => Math.abs(Number(jibAngleRow[col]) - targetJibAngle) < 1e-6
    );
    if (finalCols.length === 0) return '';

    // 4. ブーム角度（A列・4行目以降）：現在値「以下」で最大の行（例: 77° -> 75°）
    let bestRowIdx = -1;
    let bestBoomAngle = -Infinity;
    for (let r = 3; r < sheet.length; r++) {
        const rowAngle = Number(sheet[r]?.[0]);
        if (!Number.isFinite(rowAngle)) continue;
        if (rowAngle <= currentBoomAngle + 1e-6 && rowAngle > bestBoomAngle) {
            bestBoomAngle = rowAngle;
            bestRowIdx = r;
        }
    }

    if (bestRowIdx === -1) return '';

    // 5. 該当セルの値を取得（空欄・非数値は非表示 ""）
    for (const col of finalCols) {
        const raw = sheet[bestRowIdx]?.[col];
        if (raw !== '' && raw !== null && raw !== undefined && Number.isFinite(Number(raw))) {
            return String(raw);
        }
    }


    return '';
}

function syncSliderToSelectedOutriggers() {
    const positions = ['fl', 'fr', 'rl', 'rr'];
    const selectedKeys = positions.filter(pos => selectedOutriggerPositions.has(pos));
    const isAnySelected = selectedKeys.length > 0;
    setOutriggerSelectEnabled(true);

    const sliderEl = document.getElementById('outrigger-slider');
    const labelEl = document.getElementById('outrigger-slider-label');

    const maxNum = Math.max(2, Number(outriggerNumber) || 3);
    const curVal = Math.max(1, Math.min(maxNum, Number(sliderEl.value) || 1));
    const valPercent = ((curVal - 1) / (maxNum - 1)) * 100;
    sliderEl.style.setProperty('--outrigger-val-pct', `${valPercent}%`);

    // 内部の最小段数（旋回角度・定格荷重判定で使用）を常に最新化
    const levels = positions.map(pos => Number(outriggerStates[pos]) || 1);
    minFrontNumber = Math.min(levels[0], levels[1]);
    minRearNumber  = Math.min(levels[2], levels[3]);
    minRightNumber = Math.min(levels[1], levels[3]);
    minLeftNumber  = Math.min(levels[0], levels[2]);
    outriggerLength = levels;

    if (!sliderEl || !labelEl) return;

    if (!isAnySelected) {
        labelEl.textContent = '未選択';
        return;
    }

    // 複数選択時は最小張出（または先頭選択）にスライダー長さを合わせる
    const targetLevel = Math.min(...selectedKeys.map(k => Number(outriggerStates[k]) || 1));
    const allSame = selectedKeys.every(k => (Number(outriggerStates[k]) || 1) === targetLevel);

    sliderEl.value = String(targetLevel);
    labelEl.textContent = getOutriggerSliderLabelText(targetLevel);
}

function toggleOutriggerSelection(pos) {
    if (!['fl', 'fr', 'rl', 'rr'].includes(pos)) return;
    if (selectedOutriggerPositions.has(pos)) {
        selectedOutriggerPositions.delete(pos);
    } else {
        selectedOutriggerPositions.add(pos);
    }
    if (typeof refreshAfterOutriggerChange === 'function') {
        refreshAfterOutriggerChange();
    } else {
        syncAllOutriggerVisuals();
        syncSliderToSelectedOutriggers();
    }
}

function toggleAllOutriggersSelection() {
    const positions = ['fl', 'fr', 'rl', 'rr'];
    const isAllSelected = positions.every(pos => selectedOutriggerPositions.has(pos));

    selectedOutriggerPositions.clear();
    if (!isAllSelected) {
        positions.forEach(pos => selectedOutriggerPositions.add(pos));
    }
    syncAllOutriggerVisuals();
    syncSliderToSelectedOutriggers();
}


// 指定した2本（例: ['fl', 'fr']）をまとめてトグル選択
// 【書換】対象：toggleOutriggerPairSelection 関数全体（syncOutriggerPairButtonsState の直前）
function toggleOutriggerPairSelection(pairKeys) {
    if (!Array.isArray(pairKeys) || pairKeys.length === 0) return;

    const allPositions = ['fl', 'fr', 'rl', 'rr'];
    const validKeys = pairKeys.filter(k => allPositions.includes(k));
    if (validKeys.length === 0) return;

    const isExactPairSelected =
        selectedOutriggerPositions.size === validKeys.length &&
        validKeys.every(k => selectedOutriggerPositions.has(k));

    selectedOutriggerPositions.clear();
    if (!isExactPairSelected) {
        validKeys.forEach(k => selectedOutriggerPositions.add(k));
    }

    document.querySelectorAll('.outrigger-btn:not(.btn-all)').forEach(btn => {
        const pos = btn.dataset.position;
        if (pos) {
            btn.classList.toggle('selected', selectedOutriggerPositions.has(pos));
        }
    });
    if (typeof updateAllBtnState === 'function') {
        updateAllBtnState();
    }

    syncAllOutriggerVisuals();
    syncSliderToSelectedOutriggers();
    syncOutriggerPairButtonsState();
}

// 上下左右ボタンの .is-selected 状態を現在の選択状態に同期
function syncOutriggerPairButtonsState() {
    const sidePairs = {
        top: ['fl', 'fr'],
        bottom: ['rl', 'rr'],
        left: ['fl', 'rl'],
        right: ['fr', 'rr']
    };

    document.querySelectorAll('.outrigger-side-btn[data-side]').forEach(btn => {
        const keys = sidePairs[btn.dataset.side] || [];
        const isSelected = keys.length > 0 && keys.every(k => selectedOutriggerPositions.has(k));
        btn.classList.toggle('is-selected', isSelected);
    });
}


// 1. アウトリガーを水平（y2 = startY）に描画する関数
function syncOutriggerOverviewSvg() {
    const svg = document.getElementById('outrigger-overview-svg');
    if (!svg) return;

    const positions = [
        { key: 'fl', dx: -1, yAnchor: 70, fallback: 'FL' },
        { key: 'fr', dx:  1, yAnchor: 70, fallback: 'FR' },
        { key: 'rl', dx: -1, yAnchor: 110, fallback: 'RL' },
        { key: 'rr', dx:  1, yAnchor: 110, fallback: 'RR' }
    ];

    const cx = 90;
    const isHMode = outriggerInnerMode === 'H';
    // Hモード時は車体中央寄り(±6)からスタートし、最小(ratio=0)で車体(74..106)内に収める
    const baseOffsetX = isHMode ? 6 : 14;
    const maxSpanX = isHMode ? 46 : 38;

    positions.forEach(p => {
        const level = outriggerStates && outriggerStates[p.key] != null ? outriggerStates[p.key] : 1;
        const ratio = getOutriggerRatio(level);
        const formatted = typeof formatOutriggerLevelLabel === 'function' ? formatOutriggerLevelLabel(level) : '';
        const label = formatted ? `${p.fallback}:${formatted}` : p.fallback;
        const isSelected = selectedOutriggerPositions.has(p.key);
        const isRetractedInside = isHMode && Number(level) <= 1;

        const startX = cx + p.dx * baseOffsetX;
        const startY = p.yAnchor;
        const endX = startX + p.dx * maxSpanX * ratio;
        const endY = startY;

        const armEl = svg.querySelector(`[data-overview-arm="${p.key}"]`);
        const padEl = svg.querySelector(`[data-overview-pad="${p.key}"]`);
        const txtEl = svg.querySelector(`[data-overview-label="${p.key}"]`);
        const grpEl = svg.querySelector(`[data-overview-group="${p.key}"]`);

        if (armEl) {
            armEl.setAttribute('x1', startX);
            armEl.setAttribute('y1', startY);
            armEl.setAttribute('x2', endX);
            armEl.setAttribute('y2', endY);
        }
        if (padEl) {
            padEl.setAttribute('x', endX - 6);
            padEl.setAttribute('y', endY - 6);
            padEl.setAttribute('stroke', isSelected ? '#ffff00' : 'none');
            padEl.setAttribute('stroke-width', isSelected ? '2.5' : '0');
        }
        if (txtEl) {
            txtEl.textContent = '';
        }
        if (grpEl) {
            grpEl.classList.toggle('is-selected', isSelected);
        }
    });

    const allSelected = positions.every(p => selectedOutriggerPositions.has(p.key));
    const bodyEl = svg.querySelector('#outrigger-overview-body');
    const allTxtEl = svg.querySelector('#outrigger-overview-all-label');
    if (bodyEl) {
        bodyEl.classList.toggle('is-all-selected', allSelected);
        bodyEl.setAttribute('stroke', allSelected ? '#ffff00' : '#8895a5');
        bodyEl.setAttribute('stroke-width', allSelected ? '2.5' : '1.5');
    }
    if (allTxtEl) {
        allTxtEl.setAttribute('fill', allSelected ? '#ffff00' : '#cfd6dd');
    }

    // 2枚目（旋回角度）側の透過アウトリガーも同期
    syncRotationOutriggerOverlay();
}

// 2枚目（旋回角度）上に半透明で重ねるアウトリガー4本を更新
function syncRotationOutriggerOverlay() {
    const ovSvg = document.getElementById('cabin-outrigger-layer') || document.getElementById('cabin-rotation-svg');
    if (!ovSvg) return;

    const cx = 90;
    const isHMode = outriggerInnerMode === 'H';
    const baseOffsetX = isHMode ? 6 : 14;
    const maxSpanX = isHMode ? 46 : 38;

    const items = [
        { key: 'fl', dx: -1, yAnchor: 70 },
        { key: 'fr', dx:  1, yAnchor: 70 },
        { key: 'rl', dx: -1, yAnchor: 110 },
        { key: 'rr', dx:  1, yAnchor: 110 }
    ];

    items.forEach(p => {
        const level = outriggerStates && outriggerStates[p.key] != null ? outriggerStates[p.key] : 1;
        const ratio = getOutriggerRatio(level);
        const x1 = cx + p.dx * baseOffsetX;
        const y1 = p.yAnchor;
        const x2 = x1 + p.dx * maxSpanX * ratio;
        const y2 = y1;

        const arm = ovSvg.querySelector(`[data-overlay-arm="${p.key}"]`);
        const pad = ovSvg.querySelector(`[data-overlay-pad="${p.key}"]`);
        if (arm) {
            arm.setAttribute('x1', x1);
            arm.setAttribute('y1', y1);
            arm.setAttribute('x2', x2);
            arm.setAttribute('y2', y2);
        }
        if (pad) {
            pad.setAttribute('x', x2 - 5);
            pad.setAttribute('y', y2 - 5);
        }
    });
    
}

function syncSidebarOutriggerOverview() {
    const svg = document.getElementById('sidebar-outrigger-overview-svg');
    if (!svg) return;

    const cx = 90;
    const isHMode = outriggerInnerMode === 'H';
    const baseOffsetX = isHMode ? 6 : 14;
    const maxSpanX = isHMode ? 46 : 38;

    const items = [
        { key: 'fl', dx: -1, yAnchor: 70 },
        { key: 'fr', dx:  1, yAnchor: 70 },
        { key: 'rl', dx: -1, yAnchor: 110 },
        { key: 'rr', dx:  1, yAnchor: 110 }
    ];

   items.forEach(p => {
        const level = outriggerStates && outriggerStates[p.key] != null ? outriggerStates[p.key] : 1;
        const ratio = getOutriggerRatio(level);
        const x1 = cx + p.dx * baseOffsetX;
        const y1 = p.yAnchor;
        const x2 = x1 + p.dx * maxSpanX * ratio;
        const y2 = y1;

        const arm = svg.querySelector(`[data-overview-arm="${p.key}"]`);
        const pad = svg.querySelector(`[data-overview-pad="${p.key}"]`);
        if (arm) {
            arm.setAttribute('x1', x1);
            arm.setAttribute('y1', y1);
            arm.setAttribute('x2', x2);
            arm.setAttribute('y2', y2);
        }
        if (pad) {
            pad.setAttribute('x', x2 - 6);
            pad.setAttribute('y', y2 - 6);
            pad.setAttribute('stroke', 'none');
            pad.setAttribute('stroke-width', '0');
            arm.style.display = '';
            pad.style.display = '';
        }
    });

    const angle = (((Number(cabinAngle) || 0) % 360) + 360) % 360;
    const rad = (angle * Math.PI) / 180;
    const tipX = cx + 64 * Math.sin(rad);
    const tipY = cx - 64 * Math.cos(rad);
    const tailX = cx - 18 * Math.sin(rad);
    const tailY = cx + 18 * Math.cos(rad);

    const ptr = document.getElementById('sidebar-overlay-cabin-boom-pointer');
    const tip = document.getElementById('sidebar-overlay-cabin-boom-tip');
    const degEl = document.getElementById('sidebar-outrigger-overlay-deg');
    if (ptr) {
        ptr.setAttribute('x1', tailX);
        ptr.setAttribute('y1', tailY);
        ptr.setAttribute('x2', tipX);
        ptr.setAttribute('y2', tipY);
    }
    if (tip) {
        tip.setAttribute('cx', tipX);
        tip.setAttribute('cy', tipY);
    }
    if (tip && tip.parentNode) {
        tip.parentNode.appendChild(tip);
    }
    if (degEl) {
        degEl.textContent = `${angle.toFixed(0)}°`;
    }
}

// 特殊伸縮ボタンの状態反映（B8=0 または CWなし時は灰色・無効化・SB=0）
function syncSpecialBoomButtonState() {
    const sbb = document.getElementById('specail-boom-button');
    if (!sbb) return;

    const isDisabled = Number(hasSpecialBoom) === 0 || Number(hasCounterweight) === 0;
    sbb.disabled = isDisabled;
    sbb.classList.toggle('is-disabled', isDisabled);

    if (isDisabled) {
        SB = 0;
        sbb.classList.remove('active');
    } else {
        sbb.classList.toggle('active', SB === 1);
    }
}

// CWボタン・セレクトの同期（B7=0は灰色・無効化、B7!==0はピンク色・有効化）
function syncCounterweightUI() {
    const cwBtn = document.getElementById('counterweight-button');
    const cwSelect = document.getElementById('counterweight-select');
    const isCwDisabled = Number(hasCounterweight) === 0;

    if (cwSelect) {
        cwSelect.innerHTML = counterweightOptions
            .map(opt => `<option value="${opt.value}">${opt.label}</option>`)
            .join('');
        cwSelect.value = selectedCW;
        cwSelect.disabled = isCwDisabled;
    }

    if (cwBtn) {
        const current = counterweightOptions.find(opt => opt.value === selectedCW);
        cwBtn.textContent = current ? current.label : 'CWなし';
        cwBtn.disabled = isCwDisabled;
        cwBtn.setAttribute('aria-disabled', String(isCwDisabled));
        cwBtn.classList.toggle('is-disabled', isCwDisabled);
        if (isCwDisabled && document.activeElement === cwBtn) {
            cwBtn.blur();
        }
    }
}

// ボタンイベント設定
const SBB = document.getElementById('specail-boom-button');
if (SBB) {
    SBB.addEventListener('click', () => {
        if (SBB.disabled || Number(hasSpecialBoom) === 0 || Number(hasCounterweight) === 0) {
            SBB.blur();
            return;
        }
        SB = SB === 0 ? 1 : 0;
        SBB.classList.toggle('active', SB === 1);
        const lengthSlider = document.getElementById('boom-length-slider');
        lengthSlider?.dispatchEvent(new Event('input', { bubbles: true }));
        SBB.blur();
    });
}

const jibBtn = document.getElementById('jib-Btn');
jibBtn?.addEventListener('click', () => {
    jibB = 1 - jibB;
    jibBtn.classList.toggle('active', jibB === 1);
    const lengthSlider = document.getElementById('boom-length-slider');
    lengthSlider?.dispatchEvent(new Event('input', { bubbles: true }));
    syncOutriggerMinLockUI();
});

let timeBtn = false;

// 製品情報シートの F列(index: 5) の F3〜F6(index: 2〜5) を前後入れ替え
function swapProductInfoF3toF6(sheetData) {
    if (!Array.isArray(sheetData)) return;
    const colF = 5; // F列 (A=0, B=1, C=2, D=3, E=4, F=5)
    const pairs = [
        [2, 5], // F3 ↔ F6
        [3, 4]  // F4 ↔ F5
    ];

    pairs.forEach(([r1, r2]) => {
        if (!sheetData[r1] || !sheetData[r2]) return;
        const v1 = sheetData[r1][colF];
        const v2 = sheetData[r2][colF];
        // F4・F5はどちらか一方でも値がある場合のみ入れ替える
        if (r1 === 3 && (v1 === undefined || v1 === '') && (v2 === undefined || v2 === '')) {
            return;
        }
        sheetData[r1][colF] = v2;
        sheetData[r2][colF] = v1;
    });
    
}
function requireFiniteNumber(value, label) {
    if (value === '' || value === null || value === undefined) {
        throw new Error(`[DATA_ERROR] ${label} が空欄です。`);
    }
    const num = Number(value);
    if (!Number.isFinite(num)) {
        throw new Error(`[DATA_ERROR] ${label} が数値ではありません: ${String(value)}`);
    }
    return num;
}

function getPowerTrainSpecMm() {
    const l2Mm = requireFiniteNumber(BaseData?.[1]?.[11], '製品情報 L2 (パワートレイン前側寸法)');
    const l3Mm = requireFiniteNumber(BaseData?.[2]?.[11], '製品情報 L3 (パワートレイン後側/追加長寸法)');
    const b2Mm = requireFiniteNumber(BaseData?.[1]?.[1],  '製品情報 B2 (0°/180°帯パワートレイン幅)');
    const e4Mm = requireFiniteNumber(DDData?.[3]?.[4], '描画情報 E4 (パワートレイン上端)');
    const e6Raw = DDData?.[5]?.[4];
    const e6Mm = (e6Raw === '' || e6Raw === null || e6Raw === undefined) ? 0 : Number(e6Raw);
    const heightMm = e4Mm - (Number.isFinite(e6Mm) ? e6Mm : 0);

    const longitudinalMm = l2Mm + l3Mm;
    if (longitudinalMm <= 0) {
        throw new Error(`[DATA_ERROR] L2 + L3 が 0 以下です: L2=${l2Mm}, L3=${l3Mm}`);
    }
    if (b2Mm <= 0) {
        throw new Error(`[DATA_ERROR] 製品情報 B2 が 0 以下です: ${b2Mm}`);
    }
    if (heightMm <= 0) {
        throw new Error(`[DATA_ERROR] 描画情報 K7 が 0 以下です: ${heightMm}`);
    }

    return {
        l2Mm,
        l3Mm,
        longitudinalMm,
        b2Mm,
        heightMm
    };
}



async function loadCraneBaseData(model) {

isInitializing = true;// 1. 初期化開始を記録（呼び出しをブロック）
jibIsInitializing = true;// 1. 初期化開始を記録（呼び出しをブロック）

if(timeBtn==false){ 
    DayOrNight();
}

try {
    const data = await getCraneData(model);
    syncJibSheetsFromModelData(data);
    if (!data) return;

    const $ = id => document.getElementById(id);
    const setAttrs = (el, attrs) => {
        if (!el) return;
        for (const key in attrs) el.setAttribute(key, attrs[key]);
    };

    const toRad = (deg) => (deg * Math.PI) / 180;

   BaseData = data["製品情報"];
   swapProductInfoF3toF6(BaseData);
   applyBoomPresetValues(BaseData);
   loadWirePartsFromBaseData(BaseData); // ★ B34から掛け数を読み込み
   loadHooksFromBaseData(BaseData);     // ★ S〜U列からフックを読み込み
   syncBoomHookButton();
   wireCalcData = Array.isArray(data["ワイヤー計算"]) ? data["ワイヤー計算"] : [];
   DDData = data["描画情報"];

   
   outriggerInnerMode = resolveOutriggerInnerMode(BaseData);

   if (typeof drawFixedOutrigger === "function") {
    drawFixedOutrigger({
        sheetData: DDData,
        scaleDivisor: 100,
        frontKey: 'fr',
        rearKey: 'rr',
        colorSide: 'green'
    });
}
if (typeof drawLeftOutrigger === "function") {
    drawLeftOutrigger({
        sheetData: DDData,
        scaleDivisor: 100,
        frontKey: 'fl',
        rearKey: 'rl',
        colorSide: 'orange'
    });
}
   updateEngineRoom(BaseData, DDData);
 
    
    J0Data = data["J0"];
    DAData = data["危険角度"];

    minAngle = 0;
    maxAngle = Number(BaseData[4][1]); // 最大角度セット

    let CW = BaseData[1][1],
        CD = BaseData[3][1],
        BoomMaxAngle = BaseData[4][1],
        SpecialBoom = BaseData[7][1];

    hasCounterweight = Number(BaseData?.[6]?.[1]) || 0; // 製品情報 B7
    hasSpecialBoom = Number(SpecialBoom) || 0;          // 製品情報 B8
    selectedCW = '0';
    syncCounterweightUI();
    syncSpecialBoomButtonState();

        SL = BaseData[22][1];
        SL = Number(BaseData[22][1]) === 1 ? 1 : 0;
const slJibDisplay = $('sl-jib-type-display');
if (slJibDisplay) {
    slJibDisplay.textContent = SL === 1 ? 'SLジブ' : '通常ジブ';
    slJibDisplay.classList.toggle('is-sl', SL === 1);
}

    let BoomShift = DDData[3][2] / 100;
    let BoomSet = BaseData[2][15];
        BN = BaseData[1][15];

    let BoomLength= BaseData.slice(4).map(row => row[15]);//ブーム格段の長さ
  

    let footpinX = BaseData[1][9],
        footpinY = BaseData[2][9] - BoomShift;

    let jibNumber = BaseData[1][17];
    const jibY = DDData.map(row => row[28]).filter(val => val !== null && val !== undefined && val !== '').map(Number);
    JibSteps = [];

    let jibMin = BaseData[20][1];
    let jibMax = BaseData[5][1];

    let BSet2 = [], Bset0 = [], BSsetA = [];



    //定格荷重用
    let WRval;//作業半径
    let RadiusORAngle = J0Data[1][0]=="作業半径"?1:0;
    FrontAngle=BaseData[31][2];
    RearAngle=BaseData[31][16];
    valForJadge= J0Data.slice(2).map(row => row[0]);//J0 A3~
    FrontMode = BaseData[29][1];//前方吊りモードがあるかどうか
    

    WeightJadge = 0 ;//前方・後方吊り判定



    
    
rawWidth = requireFiniteNumber(DDData?.[4]?.[10], '描画情報 K5');
rawHeight = requireFiniteNumber(DDData?.[3]?.[4], '描画情報 E4');
rawFrontX = requireFiniteNumber(BaseData?.[1]?.[11], '製品情報 L2');
rawRearX = requireFiniteNumber(BaseData?.[2]?.[11], '製品情報 L3');
rawPosY = requireFiniteNumber(DDData?.[1]?.[10], '描画情報 K2');
rawEngineRoomSideWidth = requireFiniteNumber(DDData?.[7]?.[10], '描画情報 K8');

   
    for (let i = 1; i <= BN; i++) {
        window[`Boom${i}th`] = BaseData[i + 3][15];
    }

    if (typeof BoomSet === 'string') {
        const matches = BoomSet.match(/\[[^\]]+\]/g);
        if (matches) {
            matches.forEach(jsonStr => {
                const bsetArr = JSON.parse(jsonStr);
                const groupMatrix = bsetArr.map(num =>
                    num.toString(3).padStart(BN, '0').split('').map(Number)
                );
                BSet2.push(groupMatrix);

                const lastZeroRowIndex = groupMatrix.findLastIndex(row => row.includes(0));
                if (lastZeroRowIndex !== -1) {
                    Bset0.push(lastZeroRowIndex + 1);
                }

                const rawCounts = groupMatrix.map(row => row.filter(val => val === 1).length);
                const filteredCounts = rawCounts
                    .filter(count => count > 0)
                    .filter((count, index, array) => index === 0 || count !== array[index - 1]);

                BSsetA.push(filteredCounts);
            });
        }
    }

    for (let i = 1; i <= jibNumber; i++) {
        window[`jib${i}th`] = BaseData[i + 1][17] / 100;
        JibSteps.push(BaseData[i + 1][17] / 100);
    }



// 共有画像（上部ブロック枠＋下部フック）を模したSVGアイコンを生成
function createHookSvgIcon() {
    return `
        <svg viewBox="0 0 28 54" aria-hidden="true">
            <!-- 上部：縦長のブロック枠（中抜き） -->
            <rect x="5" y="2" width="18" height="27" rx="1" class="hook-frame" />
            <!-- 首・ネック部分 -->
            <path d="M11 29 L11 33.5 L17 33.5 L17 29" class="hook-fill" />
            <!-- 下部：丸みのあるフック本体 -->
            <path d="M14 33.5
                     A 8.5 8.5 0 1 1 5.5 42
                     L 8.8 42
                     A 5.2 5.2 0 1 0 14 36.8
                     Z" class="hook-fill" />
            <!-- フック先端の切り欠き・返し表現 -->
            <path d="M5.5 42 L8.8 42 L7.5 39.5 Z" class="hook-cut" />
        </svg>
    `;
}


// ジブ規定位置（ジブ0, ジブ1, ジブ2...）の該当位置にフックボタンを配置
function renderJibHookButtons() {
    const wrapper = document.querySelector('.jib-range-wrapper');
    const jibLenSlider = document.getElementById('jib-length-slider');
    if (!wrapper || !jibLenSlider || !Array.isArray(JibSteps)) return;

    let layer = document.getElementById('jib-hook-track-layer');
    if (!layer) {
        layer = document.createElement('div');
        layer.id = 'jib-hook-track-layer';
        layer.className = 'jib-hook-track-layer';
        wrapper.appendChild(layer);
    }
    layer.innerHTML = '';

    // 0: ジブ0（長さ0）, 1以降: ジブ1（JibSteps[0]）, ジブ2（JibSteps[1]）...
    const hookItems = [
        { label: 'ジブ0', value: 0, isZero: true },
        ...JibSteps.map((stepVal, i) => ({
            label: `ジブ${i + 1}`,
            value: stepVal,
            isZero: false
        }))
    ];

    const total = hookItems.length;

    hookItems.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'jib-hook-btn';
        btn.dataset.stepValue = item.value;
        btn.dataset.isZero = item.isZero ? '1' : '0';

        // 既存描画（根元〜先端）のライン幅に合わせて均等配置
        const leftPercent = total === 1 ? 50 : (idx / (total - 1)) * 100;
        btn.style.left = `${leftPercent}%`;

        btn.innerHTML = `
            ${createHookSvgIcon()}
            <span></span>
        `;

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            jibLenSlider.value = item.value;
            jibLenSlider.dispatchEvent(new Event('input', { bubbles: true }));
        });

        layer.appendChild(btn);
    });

    syncJibHookButtonsState();
}

// 現在のジブ長に合わせてフックボタンの active 状態を更新
function syncJibHookButtonsState() {
    const layer = document.getElementById('jib-hook-track-layer');
    const jibLenSlider = document.getElementById('jib-length-slider');
    if (!layer || !jibLenSlider) return;

    const currentVal = parseFloat(jibLenSlider.value);
    const minStep = (Array.isArray(JibSteps) && JibSteps.length > 0) ? JibSteps[0] : 0;

    layer.querySelectorAll('.jib-hook-btn').forEach(btn => {
        const isZero = btn.dataset.isZero === '1';
        const stepVal = parseFloat(btn.dataset.stepValue);

        let isActive = false;
        if (isZero) {
            isActive = currentVal < minStep || currentVal <= 0;
        } else {
            isActive = currentVal >= minStep && Math.abs(currentVal - stepVal) < 0.05;
        }
        btn.classList.toggle('active', isActive);
    });
}

    const JS = $('jib-slider');
    if (JS) {
        JS.setAttribute('min', jibMin);
        JS.setAttribute('max', jibMax);
        JS.setAttribute('value', jibMin);
    }

    const JLS = $('jib-length-slider');
    const JLV = $('jib-length-val');
    if (JLS && JLV) {
        const dummyMin = window.jib1th*2-window[`jib${jibNumber}th`];

        JLS.setAttribute('min', dummyMin);
        JLS.setAttribute('max', window[`jib${jibNumber}th`]);
        JLV.setAttribute('value', 0);
        JLS.setAttribute('value', 0);
    }

    const DHCdata = DDData.map(row => row[32]);

    let MaxHight = Math.ceil(BaseData[10][1] / 5000) * 50 + 10;
    let MaxHolizon = Math.ceil(BaseData[12][1] / 5000) * 50 + 10;
    let XsizeHolizon = -1 * Math.ceil(BaseData[2][11] / 1000) * 8;

    await fetchCraneDataPreset(model, MaxHolizon, MaxHight, XsizeHolizon);

    BoomWidth = BaseData[18][1];
    let tireD = DDData[2][20] / 200;
    let tireY = DDData[8][20] / 100;
    let FootpinTransY = MaxHight - footpinY / 100 + BoomWidth / 100 / 2;

    outriggerNumber =BaseData[1][3];//アウトリガーの段数
    syncSidebarOutriggerOverview();
    updateOutriggerBtnLabels();
    
    

    const TireD = document.querySelectorAll('.Tire circle');
    TireD.forEach(circle => {
        circle.setAttribute('r', tireD);
        circle.setAttribute('cy', -tireY);
    });
    captureCarrierBase();

    updateEngineRoom(BaseData, DDData);

    $('crane-chart')?.setAttribute('viewBox', '0 0 ' + (MaxHolizon) + ' ' + (MaxHight+10));//ここ
    syncBodyGroundTransform(MaxHight);
    const checkLine = $('check-line');
    if (checkLine) {
        checkLine.setAttribute('x1', '-100');
        checkLine.setAttribute('y1',MaxHight-201.75/100);
        checkLine.setAttribute('x2', '460');
        checkLine.setAttribute('y2', MaxHight-201.75/100);
    }

    const SheetI = 8;
    const cabinHtml = $('Cabin');
    if (cabinHtml) {
        const toNumOrNull = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));

        const topVals = [toNumOrNull(DDData?.[2]?.[SheetI]), toNumOrNull(DDData?.[32]?.[SheetI])].filter(v => v !== null);
        const botVals = [toNumOrNull(DDData?.[17]?.[SheetI]), toNumOrNull(DDData?.[22]?.[SheetI])].filter(v => v !== null);
        const xRaw = toNumOrNull(DDData?.[40]?.[SheetI]);
        const wRaw = toNumOrNull(DDData?.[38]?.[8]);


        if (topVals.length > 0) {
            const topMax = Math.max(...topVals);
            const bottomMin = botVals.length > 0 ? Math.min(...botVals) : topMax;

            // すでに負値（例: -3606.12）ならそのまま、正値なら符号反転したい場合は -Math.abs(...) に変更してください
            const yVal = topMax / 100;
            const hVal = Math.abs(topMax - bottomMin) / 100;

            cabinHtml.setAttribute('x', String(xRaw / 100));
            cabinHtml.setAttribute('y', String(-yVal));
            cabinHtml.setAttribute('width', String(wRaw / 100));
            cabinHtml.setAttribute('height', String(hVal));
        }
    }



    const PTR = $('power-train-rear');
    if (PTR) {
        const toNumOrNull = (v) => (
            v === '' || v === null || v === undefined || !Number.isFinite(Number(v))
                ? null
                : Number(v)
        );

        const { isSide90Band, isSide270Band } = typeof getTurnBand === 'function'
            ? getTurnBand(cabinAngle)
            : { isSide90Band: false, isSide270Band: false };
        const baseWidthHalf = toNumOrNull(BaseData?.[1]?.[1]);
        const xRaw = (isSide90Band || isSide270Band) && baseWidthHalf !== null
            ? toNumOrNull(DDData?.[2]?.[4])
            : -baseWidthHalf / 2;
        const yRaw = toNumOrNull(DDData?.[3]?.[4]);

        const baseL2 = toNumOrNull(BaseData?.[1]?.[11]);
        const baseL3 = toNumOrNull(BaseData?.[2]?.[11]);
        const wRaw = (baseL2 !== null && baseL3 !== null) ? (baseL2 + baseL3) : null;

        const baseE4 = toNumOrNull(DDData?.[3]?.[4]);
        const baseE6 = toNumOrNull(DDData?.[5]?.[4]);
        const hVal = baseE4 - baseE6;

        PTR.setAttribute('x', String(xRaw / 100));
        PTR.setAttribute('y', String(-yRaw / 100));
        PTR.setAttribute('width', String(wRaw / 100));
        PTR.setAttribute('height', String(hVal/100));
    }

    $('boom-slider')?.setAttribute('max', BoomMaxAngle);
    

    const el = $('boom-length-slider');
    if (el) {
        const minVal = window.Boom1th / 100;
        el.min = minVal;
        el.max = window[`Boom${BN}th`] / 100;
        el.value = minVal;
    }

    // SVGパーツ生成
    const edge = $('edge'), boom =$('boom'), jib = $('jib'), jibHead =$('jibHead'),
        head = $('head'), TensionRod = $('TensionRod'), DHCF =$('DerrickHydraulicCylinderF'),
        DHCT = $('DerrickHydraulicCylinderT'), DHCbox =$('DerrickHydraulicCylinderBOX');

    let [jibHTML, edgeHTML, boomHTML, headHTML, jibHeadHTML, TensionRodHTML, DHCFHTML, DHCTHTML, DHCboxHTML] = Array(9).fill('');

    const BColor2 = '#f39c12', BColor3 = '#d80606';

    for (let i = BN; i >= 1; i--) {
        const BColor1 = i === 1 ? '#f39c12' : '#52504e';
        jibHTML += `<line id="jib-line-${i}" x1="0" y1="0" y2="0" stroke="${BColor2}"/>`;
        edgeHTML += `<line id="boom-Edge-${i}" x1="0" y1="0" y2="0" stroke="${BColor2}" stroke-width="${BoomWidth / 100 * (10 - i) / 10}" />`;
        boomHTML += `<line id="boom-line-${i}" x1="0" y1="0" y2="0" stroke="${BColor1}" stroke-width="${BoomWidth / 100 * (10 - i) / 10}" />`;
    }

    const createSVG = (tag, id, stroke) => `<${tag} id="${id}" x1="0" y1="0" y2="0" stroke="${stroke}"/>`;

    DHCFHTML += createSVG('circle', 'DHC-F-circle', BColor2);
    DHCTHTML += createSVG('circle', 'DHC-T-circle', BColor2);
    headHTML += createSVG('line', 'head-line', BColor3);
    jibHeadHTML += createSVG('line', 'jib-head-line', BColor2);
    TensionRodHTML += createSVG('line', 'TensionRod-line', BColor2);

    for (let i = 0; i <= 1; i++) {
        DHCboxHTML += `<line id="DHC-box-${i}" x1="0" y1="0" y2="0" stroke="${BColor2}"/>`;
    }

    if (edge) edge.innerHTML = edgeHTML;
    if (boom) boom.innerHTML = boomHTML;
    if (jib) jib.innerHTML = jibHTML;
    if (jibHead) jibHead.innerHTML = jibHeadHTML;
    if (head) head.innerHTML = headHTML;
    if (TensionRod) TensionRod.innerHTML = TensionRodHTML;
    if (DHCF) DHCF.innerHTML = DHCFHTML;
    if (DHCT) DHCT.innerHTML = DHCTHTML;
    if (DHCbox) DHCbox.innerHTML = DHCboxHTML;

    const boomEdges = [], boomLines = [], jibLines = [], DHCboxLines = [];
    for (let i = BN; i >= 1; i--) {
        boomEdges[i] = $(`boom-Edge-${i}`);
        boomLines[i] = $(`boom-line-${i}`);
        jibLines[i] = $(`jib-line-${i}`);
    }

    const headLine = $(`head-line`),
        jibHeadLine = $(`jib-head-line`),
        TensionRodLine = $(`TensionRod-line`),
        DHCFcircle = $(`DHC-F-circle`),
        DHCTcircle = $(`DHC-T-circle`);

    const boomEdgeLength = 0.4;//仮
    const boomVerticalLength = BoomWidth / 1000 / 5;//仮
    boomLines[1]?.setAttribute('x2', window.Boom1th / 100 - boomEdgeLength * (BN - 1));

    for (let i = 2; i <= BN; i++) {
        boomEdges[i]?.setAttribute('x2', window.Boom1th / 100 - boomEdgeLength * (BN - i));
    }
    jibLines[1]?.setAttribute('x2', window.jib1th - boomEdgeLength * (BN - 1));

    const slider = $('boom-slider'),
        angleVal = $('angle-val'),
        WorkingRadius = $('working-radius'),
        lengthSlider = $('boom-length-slider'),
        lengthVal = $('boom-length-val'),
        jibAngle = $('jib-slider'),
        jibAngleVal = $('jib-angle-val'),
        jibLength = $('jib-length-slider'),
        jibLengthVal = $('jib-length-val'),
        cabinangle =$('cabin-slider');

        MaxWeight=$('Max-weight');

    const jibShift = boomVerticalLength * (BN - 1) + BaseData[18][1]/100 / 4;

    for (let i = 1; i >= 0; i--) {
        DHCboxLines[i] = $(`DHC-box-${i}`);
    }



    jibAngle?.addEventListener('input', (e) => {
        if (jibAngleVal) jibAngleVal.textContent = Number(e.target.value).toFixed(0)+"°";
        lengthSlider?.dispatchEvent(new Event('input'));
        updateHookDrawing();
        
    });

    if (cabinangle) {
    cabinangle.oninput = (e) => {
            CabinAngle();
            syncCabinRotationUI();
            syncSidebarOutriggerOverview();
        }
    }

    const getNearest = (arr, val) => {
        let nearest = arr[0];
        let minDiff = Math.abs(arr[0] - val);
        for (let i = 1; i < arr.length; i++) {
            const diff = Math.abs(arr[i] - val);
            if (diff < minDiff) {
                minDiff = diff;
                nearest = arr[i];
            }
        }
        return nearest;
    };

jibLength?.addEventListener('input', (e) => {



    let val = parseFloat(e.target.value);
    const minStep = JibSteps[0]; // 最短ジブ長
    const dummyMin = window.jib1th*2-window[`jib${jibNumber}th`];


if (val <= 0 || (val > 0 && val < minStep)) {
        val = 0;
        e.target.value = val;
    }

    if(val<0){val=dummyMin};

    // ★ 0 と JibSteps[0] の間に入った瞬間のジャンプ処理
    if (0<val && val < minStep) {
            val = dummyMin;
    }
    e.target.value = val;

    if (SL === 0 && val > 0&&changeVal!=1) {
        
        val = getNearest(JibSteps, val);
        e.target.value = val;
    }

    if (e.target.value >= JibSteps[0]) { // ★ ちょうど JibSteps[0] に飛んだ時も表示されるよう >= に調整
        if (jibLengthVal) jibLengthVal.textContent = Number(val / 10).toFixed(2) + "m";
        jibB=1;
    } else {
        if (jibLengthVal) jibLengthVal.textContent = 0 + "m";
        jibB=0;
    }

     lengthSlider?.dispatchEvent(new Event('input'));
     updateJibAngleLockState();
     syncJibHookButtonsState();
     syncOutriggerMinLockUI();
     syncBoomHookButton();

});

    let isSliderTicking = false;
if (slider) {
    slider.oninput = (e) => {

        if (!isSliderTicking) {
        isSliderTicking = true;

        requestAnimationFrame(() => {

        const angle = e.target.value;
        const pivotX = DHCdata[19] / 100;
        const pivotY = MaxHight - DHCdata[18] / 100;
        const tfStr = `translate(${-footpinX / 100}, ${FootpinTransY}) rotate(${-angle},0,${-BoomWidth / 200})`;

        const hookAnchor = getHookAnchorSpec();
updateHookDrawing(hookAnchor.x, hookAnchor.transform, hookAnchor.y);

        boom?.setAttribute('transform', tfStr);
        edge?.setAttribute('transform', tfStr);
        jib?.setAttribute('transform', tfStr);
        head?.setAttribute('transform', tfStr);
        jibHead?.setAttribute('transform', tfStr);
        TensionRod?.setAttribute('transform', tfStr);
        updateHookDrawing();

        DHCT?.setAttribute('transform', `translate(${-footpinX / 100}, ${MaxHight - footpinY / 100}) rotate(${-angle},0,0)`);
        DHCF?.setAttribute('transform', `rotate(${-angle},${pivotX},${pivotY})`);

        if (angleVal) angleVal.textContent = Number(angle).toFixed(0)+"°";
        BoomAngle = Number(angle).toFixed(0);

        DHCFcircle?.setAttribute('r', DHCdata[3] / 100);
        DHCFcircle?.setAttribute('cx', pivotX);
        DHCFcircle?.setAttribute('cy', pivotY);

        DHCTcircle?.setAttribute('r', DHCdata[5] / 100);
        DHCTcircle?.setAttribute('fill', '#f39c12');

        const rad = -angle * Math.PI / 180;
        const radLocal = -rad;

        

        const localCX = DHCdata[14] / 100;
        const localCY = BaseData[18][1]/100 + BoomShift;

        const worldCX = (localCX * Math.cos(rad) - localCY * Math.sin(rad)) - footpinX / 100;
        const worldCY = (localCX * Math.sin(rad) + localCY * Math.cos(rad)) + MaxHight - footpinY / 100;

        const dx = worldCX - pivotX;
        const dy = worldCY - pivotY;

        let X2_1 = pivotX + (dx * Math.cos(radLocal) - dy * Math.sin(radLocal));
        let Y2_1 = pivotY + (dx * Math.sin(radLocal) + dy * Math.cos(radLocal));

        const theta = Math.atan2(Y2_1 - pivotY, X2_1 - pivotX);

        let X2_0 = pivotX + (DHCdata[10] / 100) * Math.cos(theta);
        let Y2_0 = pivotY + (DHCdata[10] / 100) * Math.sin(theta);

        DHCTcircle?.setAttribute('cx', localCX);
        DHCTcircle?.setAttribute('cy', localCY);

        DHCbox?.setAttribute('transform', `rotate(${-angle}, ${pivotX}, ${MaxHight - DHCdata[18] / 100})`);

        setAttrs(DHCboxLines[1], {
            'stroke-width': DHCdata[11] / 100,
            'stroke': '#a09d9a',
            'x1': pivotX + DHCdata[3] / 100,
            'y1': MaxHight - DHCdata[18] / 100,
            'x2': X2_1,
            'y2': Y2_1
        });

        if (DHCboxLines[0]?.parentElement) {
            DHCboxLines[0].parentElement.appendChild(DHCboxLines[0]);
        }

        setAttrs(DHCboxLines[0], {
            'stroke-width': DHCdata[9] / 100,
            'x1': pivotX + DHCdata[3] / 100,
            'y1': MaxHight - DHCdata[18] / 100,
            'x2': X2_0,
            'y2': Y2_0
        });

        // 連動させる関数の呼び出し（dispatchEvent の代わりに処理関数を直接呼び出すと軽量）
            if (typeof updateLength === 'function') {
                updateLength();
            } else {
                lengthSlider?.dispatchEvent(new Event('input'));
            }

         
        
        // フラグを解除して次のフレーム描画を許可
            isSliderTicking = false;

            });
        }
    };

}

if(lengthSlider){
    lengthSlider.oninput = (e) => {
        
        
        const length = parseFloat(e.target.value);

      
        resetAllBoomLength();

        const round1 = num => Math.floor(num * 10) / 10;

        // 計算式（定数除算を共通化して簡略化）
        const rad = toRad(BoomAngle);
        const value = (100 * length * Math.cos(rad) + BoomWidth * Math.sin(rad) - footpinX) / 1000;

        WRval = round1(value);

        
        //作業半径
        if (WorkingRadius) {
            WorkingRadius.textContent = String(WRval).padStart(4, ' ');

            if(RadiusORAngle==1&&jibB==0){
                MaxWeit(parseFloat(WorkingRadius.textContent));//定格荷重
            }
        }

        let baseValues;
        const BaseBoom = [];
        BaseBoom[1] = window.Boom1th / 100;

        Bset0.forEach((val, index) => {
            BaseBoom[index + 2] = window[`Boom${val}th`] / 100;
        });

        let targetB = length < BaseBoom[2 + SB] ? 0 : 1;

        const LtoB1 = length - BaseBoom[1];
        const LtoB2 = length - BaseBoom[2];
        const LtoB3 = length - BaseBoom[3];

        let BSetA = BSsetA[SB] || [1, 1];

        if (SB == 0) {
            const l1 = targetB === 0 ? LtoB1 / BSetA[0] : (LtoB1 - LtoB2) / BSetA[0];
            const l2 = LtoB2 / BSetA[1];

            baseValues = [];
            let step1 = 1, step2 = 1;

            for (let i = 0; i < BN; i++) {
                baseValues[i] = i < BSetA[0] ? BaseBoom[1] + l1 * step1++
                    : targetB === 0 ? length
                        : BaseBoom[2] + (i > 1 ? l2 * step2++ : 0);
            }
        } else {
            const l1 = (targetB === 0 ? LtoB1 : LtoB1 - LtoB3) / BSetA[0];
            const l2 = LtoB3 / BSetA[1];

            let s1 = 1, s2 = 1, s3 = 1;
            const th = Bset0[SB] - 2;

            baseValues = new Array(BN).fill(BaseBoom[1]).map((val, i) =>
                val + (i < th
                    ? (targetB === 0 ? 0 : l2 * s2++)
                    : (targetB === 0 ? l1 * s1++ : LtoB3 + l1 * s3++))
            );
        }

        for (let i = 2; i <= BN - 1; i++) {
            const base = baseValues[i - 2];
            const x2 = base - boomEdgeLength * (BN - i);
            const x3 = base - boomEdgeLength * (BN + 1 - i);

            boomLines[i]?.setAttribute('x2', x2);
            boomEdges[i]?.setAttribute('x1', x3);
            boomEdges[i]?.setAttribute('x2', x2);
        }

        for (let i = 2; i <= BN; i++) {
            boomLines[i]?.setAttribute('y1', boomVerticalLength * (i - 1));
            boomLines[i]?.setAttribute('y2', boomVerticalLength * (i - 1));
            boomEdges[i]?.setAttribute('y1', boomVerticalLength * (i - 1));
            boomEdges[i]?.setAttribute('y2', boomVerticalLength * (i - 1));
        }

        boomLines[BN]?.setAttribute('x2', length);
        boomEdges[BN]?.setAttribute('x1', length - boomEdgeLength);
        boomEdges[BN]?.setAttribute('x2', length);

        const boomHeadDim = getBoomHeadDimensions();
        const headStrokeW = boomHeadDim.widthM !== null
            ? Math.max(0.5, boomHeadDim.widthM * 10) // チャート単位換算（1m = 10単位想定）
            : 2.51;
        const headSpanY = boomHeadDim.heightM !== null
            ? Math.max(1, boomHeadDim.heightM * 10)
            : 8.6936;

        setAttrs(headLine, {
            'x1': length,
            'x2': length,
            'y1': -BaseData[18][1]/100 / 2,
            'y2': headSpanY - BaseData[18][1]/100 / 2,
            'stroke-width': headStrokeW
        });

        const hookAnchor = getHookAnchorSpec(length);
        updateHookDrawing(hookAnchor.x, hookAnchor.transform, hookAnchor.y);


        let JAangle = toRad(jibAngle ? jibAngle.value : 0);
        let jibHeadLineDist = 2;//仮
        let jibHeadY = 1.454;//仮
        let jibLine1thY = 1.454;//仮
        let jibLine2thY = 1.11;//仮
        let TenshionRodR = 2.72 / 10;//仮

        const setLine = (line, x1, x2, y1, y2) => {
            if (!line) return;
            line.setAttribute('x1', x1);
            line.setAttribute('x2', x2);
            line.setAttribute('y1', y1);
            line.setAttribute('y2', y2);
        };

        if (jibB == 1) {
            setAttrs(jibHeadLine, { 'stroke-width': jibHeadY });
            setAttrs(jibLines[1], { 'stroke-width': jibLine1thY });
            setAttrs(jibLines[2], { 'stroke-width': jibLine2thY, 'stroke': '#52504e' });

            const cosA = Math.cos(JAangle), sinA = Math.sin(JAangle);

            setAttrs(TensionRodLine, {
                'stroke-width': TenshionRodR,
                'x1': length,
                'x2': length + window.jib1th * cosA,
                'y1': -BaseData[18][1]/100 / 2,//仮
                'y2': jibShift + window.jib1th * sinA
            });

            const jibLen = Number(jibLength ? jibLength.value : 0);

            for (let i = 1; i <= jibNumber; i++) {
                const len = i === 1 ? window[`jib${i}th`] : jibLen;
                if (jibLines[i] && len) {
                    jibLines[i].style.display = ''; 
                    setLine(jibLines[i], length, length + len * cosA, jibShift, jibShift + len * sinA);
                }
            }

            if (jibHeadLine) {
                const xEnd = length + jibLen * cosA;
                const yEnd = jibShift + jibLen * sinA;
                setLine(jibHeadLine, xEnd - jibHeadLineDist * cosA, xEnd, yEnd - jibHeadLineDist * sinA, yEnd);
            }


        } else {
            const BaseBoom1 = window.Boom1th / 100;
            const jibTipX = BaseBoom1 - window.jib1th;
            const jibHeadTipX = jibTipX + jibHeadLineDist;
            const HeadHalf = BaseData[18][1]/100 / 2;
            const tensionY = HeadHalf - jibLine1thY * 0.5;

            // ★ 修正: 格納時は 1本目（メインジブ）のみを表示し、2本目以降は非表示または重ねる
            for (let i = 1; i <= jibNumber; i++) {
                if (!jibLines[i]) continue;
                if (i === 1) {
                    setAttrs(jibLines[i], {
                        'x1': BaseBoom1,
                        'x2': jibTipX,
                        'y1': HeadHalf,
                        'y2': HeadHalf,
                        'stroke-width': jibLine1thY
                    });
                    jibLines[i].style.display = '';
                } else {
                    // 2本目以降のジブ線（サブジブ）を格納時は隠す
                    jibLines[i].style.display = 'none';
                }
            }

            setAttrs(jibHeadLine, { 'stroke-width': jibHeadY });
            setLine(jibHeadLine, jibTipX, jibHeadTipX, HeadHalf, HeadHalf);

            setAttrs(TensionRodLine, { 'stroke-width': TenshionRodR });
            setLine(TensionRodLine, BaseBoom1, jibHeadTipX, tensionY, tensionY);
        }

        updateHookDrawing();

        if (lengthVal) lengthVal.textContent = Number(length / 10).toFixed(1) + "m";

        let jibHookPoint = Number(JibSteps[0]) >= Number(jibLength ? jibLength.value : 0) ? 0 : jibNumber - 1;
        let boom_jib = Number(BoomAngle) - Number(jibAngle ? jibAngle.value : 0);

        let jibD = (jibLength ? jibLength.value : 0) / 10 * Math.cos(toRad(boom_jib)) - jibY[jibHookPoint] / 1000 * Math.sin(toRad(boom_jib));
        let boomD = (length / 10) * Math.cos(toRad(BoomAngle)) + BoomWidth / 1000 * Math.sin(toRad(BoomAngle)) - footpinX / 1000;
        WRval =Math.floor((boomD + jibD * jibB) * 10) / 10;

        //作業半径
        if (WorkingRadius) {
            WorkingRadius.textContent = WRval.toFixed(1).padStart(4, ' ');

            if (RadiusORAngle == 1) {
                MaxWeit(WRval); // 定格荷重（ブーム・ジブ変更時に即座に更新）
            }
        }

        colVal2=BoomLength.findIndex(val => val >= length*100);


        initArcSlider();
        jibInitArcSlider();
        renderJibHookButtons();
       updateGroundAndLiftDisplay();
       
    };
}



// アウトリガー
try {
    const maxNum = Math.max(2, Number(outriggerNumber) || 3);
    const outriggerSliderEl = document.getElementById('outrigger-slider');
    const ticksEl = document.getElementById('outrigger-slider-ticks');

    if (outriggerSliderEl) {
        outriggerSliderEl.min = '1';
        outriggerSliderEl.max = String(maxNum);
        outriggerSliderEl.step = '1';
        outriggerSliderEl.value = '1';
    }

    if (ticksEl) {
    ticksEl.innerHTML = '';
    for (let i = 1; i <= maxNum; i++) {
        const span = document.createElement('span');
        span.dataset.level = String(i);
        span.style.cursor = 'pointer';
        if (i === 1) span.textContent = '最小';
        else if (i === maxNum) span.textContent = '最大';
        else span.textContent = `${i}`;

        span.addEventListener('click', (e) => {
            e.stopPropagation();
            applyOutriggerLevelToSelected(i);
        });

        ticksEl.appendChild(span);
    }
}

function applyOutriggerLevelToSelected(levelNum) {
    const maxNum = Math.max(2, Number(outriggerNumber) || 3);
    const minAllowed = getMinAllowedOutriggerLevel();
    const num = Math.max(minAllowed, Math.min(maxNum, Number(levelNum)));
    if (Number.isNaN(num)) return;

    ensureAllOutriggersSelectedIfEmpty();

    const sliderEl = document.getElementById('outrigger-slider');
    if (sliderEl) {
        sliderEl.value = String(num);
        sliderEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
}
function ensureAllOutriggersSelectedIfEmpty() {
    if (selectedOutriggerPositions.size > 0) return;
    ['fl', 'fr', 'rl', 'rr'].forEach(pos => selectedOutriggerPositions.add(pos));
    if (typeof syncOutriggerPairButtonsState === 'function') {
        syncOutriggerPairButtonsState();
    }
}

    syncOutriggerSelectLockState();
} catch (error) {
    console.error('アウトリガーデータの読み込みに失敗しました:', error);
}

const outriggerBtns = document.querySelectorAll('.outrigger-btn:not(.btn-all)');
const allBtn = document.querySelector('.outrigger-btn.btn-all');
const outriggerSelect = document.getElementById('outrigger-select');

// 各個ボタンのクリック（トグルON/OFF）
outriggerBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        const pos = e.currentTarget.dataset.position;
        if (!pos || pos === 'all') return;

        e.currentTarget.classList.toggle('selected');
        if (e.currentTarget.classList.contains('selected')) {
            selectedOutriggerPositions.add(pos);
        } else {
            selectedOutriggerPositions.delete(pos);
        }

        updateAllBtnState();
        logCurrentSelection('ボタン操作');
        syncAllOutriggerVisuals();
        syncSliderToSelectedOutriggers();
    });
});

if (allBtn) {
    allBtn.addEventListener('click', () => {
        const positions = ['fl', 'fr', 'rl', 'rr'];
        const allSelected = Array.from(outriggerBtns).every(btn => btn.classList.contains('selected'));

        selectedOutriggerPositions.clear();
        outriggerBtns.forEach(btn => {
            if (allSelected) {
                btn.classList.remove('selected');
            } else {
                btn.classList.add('selected');
                const pos = btn.dataset.position;
                if (positions.includes(pos)) {
                    selectedOutriggerPositions.add(pos);
                }
            }
        });

        updateAllBtnState();
        logCurrentSelection('ALLボタン操作');
        syncAllOutriggerVisuals();
        syncSliderToSelectedOutriggers();
    });
}

// ALLボタン自体の表示状態を自動更新
function updateAllBtnState() {
    if (!allBtn) return;
    const allSelected = Array.from(outriggerBtns).every(btn => btn.classList.contains('selected'));
    if (allSelected) {
        allBtn.classList.add('selected');
    } else {
        allBtn.classList.remove('selected');
    }
}

// ★ 2. セレクトボックスの値が変わったとき、選択中のアウトリガーの「保持する数字（値）」を更新
if (outriggerSelect) {
    outriggerSelect.addEventListener('change', () => {
        const rawVal = outriggerSelect.value;
        const selectedNum = Number(rawVal);
        const maxNum = Number(outriggerNumber) || 3;

        if (!Number.isNaN(selectedNum) && selectedNum >= 1 && selectedNum <= maxNum) {
            selectedOutriggerPositions.forEach(pos => {
                if (Object.prototype.hasOwnProperty.call(outriggerStates, pos)) {
                    outriggerStates[pos] = selectedNum;
                }
            });
            updateOutriggerBtnLabels();
            syncOutriggerSelectLockState();

            FrontAngle = BaseData[1 + minFrontNumber]?.[30 + minRearNumber];
            RearAngle = BaseData[15 + minFrontNumber]?.[30 + minRearNumber];
            slider?.dispatchEvent(new Event('input'));
            syncAllOutriggerVisuals();
            syncSidebarOutriggerOverview();
            MaxWeit();
        }
    });
}





// ★ 3. 選択状態(1/0)と、保持している各アウトリガーの数値を出力する関数
function logCurrentSelection(actionType) {
    const positions = ['fl', 'fr', 'rl', 'rr'];
    

    // ① 各位置の選択状態(1/0)と、保持している張り出し段階(値)を一緒に取得
    const detailList = positions.map(pos => {
        const btn = document.querySelector(`.outrigger-btn[data-position="${pos}"]`);
        const isSelected = btn && btn.classList.contains('selected') ? 1 : 0;
        
        // outriggerStates から値（例: "max", "mid", "min", 0, 1, 2 など）を取得
        const level = typeof outriggerStates !== 'undefined' ? outriggerStates[pos] : 'unknown';

        return {
            pos: pos.toUpperCase(),
            isSelected: isSelected,
            level: level
        };
    });

    // 1つでも1があれば true
    const isAnySelected = detailList.some(item => item.isSelected === 1);



    // 旋回角度用
    outriggerLength = detailList.map(item => Number(item.level));

    minFrontNumber= Math.min(outriggerLength[0], outriggerLength[1]);//前方　張り出し具合
    minRearNumber= Math.min(outriggerLength[2], outriggerLength[3]);//後方　張り出し具合

    minRightNumber = Math.min(outriggerLength[1], outriggerLength[3]);
    minLeftNumber = Math.min(outriggerLength[0], outriggerLength[2]);



}






    slider?.dispatchEvent(new Event('input'));
    lengthSlider?.dispatchEvent(new Event('input'));
    jibAngle?.dispatchEvent(new Event('input'));

    

    // データ読み込みがすべて完了してから円弧スライダーを初期化
    initArcSlider();
    jibInitArcSlider();

    

    } finally {
        isInitializing = false;
        jibIsInitializing = false;
    }

    CabinAngle();
    syncAllOutriggerVisuals();
    
}



let reRodeMaxWeit =0;

//定格荷重
function MaxWeit(judgeVal) {
    if (judgeVal == undefined) {
        judgeVal = Number(document.getElementById('working-radius').textContent);
    }

    const rowVal = valForJadge.findIndex(val => val >= judgeVal) + 2;
    let weight = "";
    if (WeightJadge == "undefined" || WeightJadge === undefined) {
        WeightJadge = 0;
    }

    if (reRodeMaxWeit === 0) {
        CabinAngle();
    }

    if (jibB == 0) {
        if (WeightJadge == 0) { // 側方（前方・後方吊りでない）
            colVal = 2 + (outriggerNumber - colVal1) * BN + colVal2;
            if (2 <= rowVal && rowVal <= valForJadge.length && 2 <= colVal && colVal <= (BN * outriggerNumber + 2)) {
                weight = J0Data[rowVal][colVal];
            } else {
                weight = "";
            }
        } else { // 前方・後方吊り（アウトリガー張り出し最大値を適用）
            const maxOutrigger = Number(outriggerNumber) || 1;
            const maxColVal = 2 + (maxOutrigger - maxOutrigger) * BN + colVal2;
            if (2 <= rowVal && rowVal <= valForJadge.length && 2 <= maxColVal && maxColVal <= (BN * maxOutrigger + 2)) {
                weight = J0Data[rowVal][maxColVal];
            } else {
                weight = "";
            }
        }
    } else { // ジブモード（jibB == 1）
        weight = resolveJibMaxWeight();
    }

    if (MaxWeight) {
        MaxWeight.textContent = weight;
    }
    reRodeMaxWeit = 0;
    const limited = getLimitedRatedLoad(weight);
  if (MaxWeight) {
    MaxWeight.textContent = limited.formattedText;
    MaxWeight.style.display = limited.formattedText ? "" : "none";

    // 「ton」単位も一緒に隠したい場合はこちらも有効化
    const unitEl = MaxWeight.nextElementSibling;
    if (unitEl && unitEl.classList.contains("info-unit")) {
      unitEl.style.display = limited.formattedText ? "" : "none";
    }
  }
  renderRatingLimitBadge();
}

function getActiveOutriggerWidthMeters() {
    const levelMap = {
        front: minFrontNumber,
        rear:  minRearNumber,
        right: minRightNumber,
        left:  minLeftNumber
    };
    const zone = typeof getCurrentCabinZone === 'function' ? getCurrentCabinZone() : 'side';
    const level = Math.max(1, Number(levelMap[zone] ?? colVal1) || 1);

    // 製品情報シートの段数行から m 単位の幅を取得（例: 3700 -> 3.7）
    const row = BaseData?.[11 + level];
    const rawMm = row?.[3];
    if (rawMm !== undefined && rawMm !== null && rawMm !== '' && !Number.isNaN(Number(rawMm))) {
        return Number(rawMm) / 1000;
    }

    // フォールバック: DAData[0] のユニーク値を降順（4.75, 4.3, 3.7, 2.7）で対応付け
    const widths = Array.from(new Set(
        (DAData?.[0] || []).slice(1).map(Number).filter(Number.isFinite)
    )).sort((a, b) => b - a);
    return widths[Math.min(widths.length - 1, Math.max(0, level - 1))] ?? null;
}

function getJibRowIndexForDA() {
    const jibLenEl = document.getElementById('jib-length-slider');
    const rawVal = Number(jibLenEl?.value) || 0;
    const maxStep = Math.max(...(JibSteps || []).map(Number).filter(Number.isFinite), 0);
    // スライダー値が m 単位（例: 5.6）か dm/cm系（例: 56）かを判定
    const jibLenM = (maxStep > 0 && rawVal <= maxStep * 1.05) ? rawVal : rawVal / 10;

    if (jibB !== 1 && jibLenM <= 0) return 4;

    if (SL === 1) {
        let stage = 1;
        for (let i = 0; i < JibSteps.length; i++) {
            if (jibLenM <= Number(JibSteps[i]) + 1e-6) {
                stage = i + 1;
                break;
            }
            stage = i + 2;
        }
        return Math.min(6, 4 + stage);
    }

    const minStep = Number(JibSteps?.[0]) || 0;
    if (jibLenM < minStep - 1e-6) return 5;

    let bestIdx = 0;
    let bestDiff = Math.abs(Number(JibSteps[0]) - jibLenM);
    for (let i = 1; i < JibSteps.length; i++) {
        const diff = Math.abs(Number(JibSteps[i]) - jibLenM);
        if (diff < bestDiff) {
            bestDiff = diff;
            bestIdx = i;
        }
    }
    return bestIdx === 0 ? 5 : 6;
}

function resolveJibDangerAngle() {
    const widthRow = DAData?.[0] || [];
    const jibBoomRow = DAData?.[2] || [];
    const jibAngleRow = DAData?.[3] || [];
    const daRow = DAData?.[getJibRowIndexForDA()] || [];

    const isFrontOrRear = (WeightJadge === 1 || WeightJadge === 2);
const targetWidth = isFrontOrRear
    ? (getFullOutriggerWidthMeters() ?? getActiveOutriggerWidthMeters())
    : getActiveOutriggerWidthMeters();
    const boomLenEl = document.getElementById('boom-length-slider');
    const boomLenM = (Number(boomLenEl?.value) || 0) / 10;
    const jibAngleEl = document.getElementById('jib-slider');
    const currentJibAngle = Number(jibAngleEl?.value) || 0;

    

    if (targetWidth === null || !Array.isArray(daRow)) return null;

    // 1. アウトリガー幅が一致する列を抽出
    const widthCols = [];
    for (let col = 1; col < widthRow.length; col++) {
        const w = Number(widthRow[col]);
        if (Number.isFinite(w) && Math.abs(w - targetWidth) < 1e-6) {
            widthCols.push(col);
        }
    }
    if (widthCols.length === 0) return null;

    // 2. 現在のブーム長以下となる最小のジブブーム長区分を選ぶ
    const candidateJibBooms = widthCols
        .map(col => Number(jibBoomRow[col]))
        .filter(Number.isFinite);
    const matchedBoomLen = candidateJibBooms
        .filter(v => boomLenM <= v + 1e-6)
        .sort((a, b) => a - b)[0]
        ?? candidateJibBooms.sort((a, b) => b - a)[0];

    const boomCols = widthCols.filter(col => Math.abs(Number(jibBoomRow[col]) - matchedBoomLen) < 1e-6);
    if (boomCols.length === 0) return null;

    // 3. 現ジブ角度「以上」で最小のジブ角度列を選ぶ（なければ最大値）
    const boomAngles = boomCols
        .map(col => ({ col, ang: Number(jibAngleRow[col]) }))
        .filter(item => Number.isFinite(item.ang));
    if (boomAngles.length === 0) return null;

    const geAngles = boomAngles
        .filter(item => item.ang >= currentJibAngle - 1e-6)
        .sort((a, b) => a.ang - b.ang);

    const targetAngle = geAngles.length > 0
        ? geAngles[0].ang
        : Math.max(...boomAngles.map(item => item.ang));

    const bestCol = boomAngles.find(item => Math.abs(item.ang - targetAngle) < 1e-6)?.col ?? -1;
    if (bestCol === -1) return null;


   const rawDA = daRow?.[bestCol];
    const parsedDA = Number(rawDA);
    return (rawDA !== '' && rawDA !== null && rawDA !== undefined && Number.isFinite(parsedDA))
        ? parsedDA
        : null;
}


let DA;

function enforceHModeMinSecondStage() {
    const minAllowed = getMinAllowedOutriggerLevel();
    if (minAllowed <= 1) return false;

    const keys = ['fl', 'fr', 'rl', 'rr'];
    const hasBelowMin = keys.some(k => (Number(outriggerStates?.[k]) || 1) < minAllowed);
    if (!hasBelowMin) return false;

    keys.forEach(k => {
        const cur = Number(outriggerStates[k]) || 1;
        if (cur < minAllowed) outriggerStates[k] = minAllowed;
    });
    
    return true;
}

function getMinAllowedOutriggerLevel() {
    // ジブ装着時（Hモード）は最小(1)不可・2段目以上。ジブ全般で禁止したい場合は outriggerInnerMode 条件を外す
    if (jibB === 1 && outriggerInnerMode === 'H') {
        return 2;
    }
    return 1;
}

function getBoomDangerAngleFromTable() {
    const maxOutrigger = Number(outriggerNumber) || 1;
    const effectiveOutrigger = (WeightJadge == 1 || WeightJadge == 2) ? maxOutrigger : colVal1;
    const safeBoomCol = Math.max(0, Number(colVal2) || 0);
    const colIndex = (maxOutrigger - effectiveOutrigger) * BN + safeBoomCol + 1;

    const rawDA = DAData?.[4]?.[colIndex];
    const parsedDA = Number(rawDA);
    return (rawDA !== '' && rawDA !== null && rawDA !== undefined && !Number.isNaN(parsedDA))
        ? parsedDA
        : (Number(minAngle) || 0);
}

// 危険角度
function dengerAngle() {
    if (isInitializing) return;

    if (jibB == 0) {
        DA = getBoomDangerAngleFromTable();
        return;
    }

    const changedByH = enforceHModeMinSecondStage();
    if (changedByH) {
        updateOutriggerBtnLabels();
        syncAllOutriggerVisuals();
    }

    const jibDA = resolveJibDangerAngle();
    // console.log('[JIB DA]', {
    //     width: getActiveOutriggerWidthMeters(),
    //     rowIdx: getJibRowIndexForDA(),
    //     boomLenM: (Number(document.getElementById('boom-length-slider')?.value) || 0) / 10,
    //     jibAngle: Number(document.getElementById('jib-slider')?.value) || 0,
    //     jibDA,
    //     DA,
    //     dad0: DAData?.[0],
    //     dad2: DAData?.[2],
    //     dad3: DAData?.[3],
    //     dad5: DAData?.[5],
    //     dad6: DAData?.[6]
    // });

    DA = (jibDA !== null) ? jibDA : (Number(minAngle) || 0);
}

// 製品情報 B31（0-indexed: 30行目, 1列目）が 0 かどうか
function isFrontAllWhenMaxEnabled() {
    if (!Array.isArray(BaseData)) return false;
    const raw = BaseData[30]?.[1];
    if (raw === '' || raw === null || raw === undefined) return false;
    return Number(raw) === 0;
}

// 4本すべてが最大張出段数に達しているか
function areAllOutriggersMax() {
    const maxNum = Math.max(1, Number(outriggerNumber) || 1);
    const keys = ['fl', 'fr', 'rl', 'rr'];
    return keys.every(k => (Number(outriggerStates?.[k]) || 1) >= maxNum);
}

// 全周を前方吊り扱いにする条件（B31 === 0 かつ アウトリガー全最大）
function isFullCircleFrontActive() {
    return isFrontAllWhenMaxEnabled() && areAllOutriggersMax();
}

// 前方領域・後方領域の「中心からの片側角度（°）」を取得
function getFrontRearAreaAngle(isRear, frontLevel, rearLevel) {
    if (isFullCircleFrontActive()) {
        return isRear ? 0 : 180;
    }
    if (!Array.isArray(BaseData) || BaseData.length === 0) return 0;

    const maxNum = Math.max(2, Number(outriggerNumber) || 3);
    const fLevel = Math.max(1, Math.min(maxNum, Number(frontLevel) || 1));
    const rLevel = Math.max(1, Math.min(maxNum, Number(rearLevel) || 1));

    const fOffset = Math.round(((fLevel - 1) / (maxNum - 1)) * 3);
    const rOffset = Math.round(((rLevel - 1) / (maxNum - 1)) * 3);

    const rowIdx = (isRear ? 16 : 2) + fOffset;
    const colIdx = 31 + rOffset;

    const val = Number(BaseData[rowIdx]?.[colIdx]);
    return Number.isNaN(val) ? 0 : Math.max(0, val);
}

// 旋回角度が「前方範囲」「後方範囲」「側方範囲」のどれに入るかを判定
function getZoneType(deg, frontDeg, rearDeg) {
    if (isFullCircleFrontActive()) {
        return 'front';
    }

    const angle = (((Number(deg) % 360) + 360) % 360);
    const f = (frontDeg !== undefined && frontDeg !== null && !Number.isNaN(Number(frontDeg)))
        ? Number(frontDeg)
        : 90;
    const r = (rearDeg !== undefined && rearDeg !== null && !Number.isNaN(Number(rearDeg)))
        ? Number(rearDeg)
        : 90;

    if (f >= 180) return 'front';

    // 前方範囲（0°中心 ±f°、デフォルト90°）
    const isFront = (angle <= f) || (angle >= 360 - f);
    if (isFront) return 'front';

    // 後方範囲（180°中心 ±r°、デフォルト90°）
    const isRear = (angle >= 180 - r) && (angle <= 180 + r);
    if (isRear) return 'rear';

    return 'side';
}

// 旋回図（中心 (cx, cy), 半径 r）の角度（0°=上/12時, 時計回り）から SVG 座標を返す
function getRotationSvgPoint(cx, cy, r, deg) {
    const rad = (Number(deg) * Math.PI) / 180;
    return {
        x: cx + r * Math.sin(rad),
        y: cy - r * Math.cos(rad)
    };
}

// 開始角〜終了角（時計回り）の「円弧のみ」の SVG path を生成（放射線を描かないことで境界線との重複を回避）
function describeArcOnly(cx, cy, r, startDeg, endDeg) {
    const start = (((Number(startDeg) % 360) + 360) % 360);
    const end = (((Number(endDeg) % 360) + 360) % 360);
    const span = (end - start + 360) % 360;
    if (span <= 0 || r <= 0) return '';
    if (span >= 359.99) {
        return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.001} ${cy - r} Z`;
    }

    const pStart = getRotationSvgPoint(cx, cy, r, start);
    const pEnd = getRotationSvgPoint(cx, cy, r, end);
    const largeArcFlag = span > 180 ? 1 : 0;

    return [
        `M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)}`,
        `A ${r} ${r} 0 ${largeArcFlag} 1 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`
    ].join(' ');
}

// 開始角〜終了角（時計回り）の塗りつぶし扇形 SVG path を生成
function describeSectorBetweenAngles(cx, cy, r, startDeg, endDeg) {
    const start = (((Number(startDeg) % 360) + 360) % 360);
    const end = (((Number(endDeg) % 360) + 360) % 360);
    const span = (end - start + 360) % 360;
    if (span <= 0 || r <= 0) return '';
    if (span >= 359.99) {
        return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.001} ${cy - r} Z`;
    }

    const pStart = getRotationSvgPoint(cx, cy, r, start);
    const pEnd = getRotationSvgPoint(cx, cy, r, end);
    const largeArcFlag = span > 180 ? 1 : 0;

    return [
        `M ${cx} ${cy}`,
        `L ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)}`,
        `A ${r} ${r} 0 ${largeArcFlag} 1 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`,
        'Z'
    ].join(' ');
}

// 危険角度（DA）を扇の半径（SVG座標系）へ変換
function convertDangerAngleToSectorRadius(daValue, maxRadius = 64) {
    const da = Number(daValue);
    if (!Number.isFinite(da)) return 0;

    const maxDeg = Math.max(1, Number(maxAngle) || 82);
    const clampedDa = Math.max(0, Math.min(maxDeg, da));
    const ratio = 1 - (clampedDa / maxDeg);
    return ratio > 0 ? maxRadius * ratio : 0;
}

// 左右それぞれの側方危険角度（DA）を取得（左右非対称時は isSymmetric=false を明示）
function getSideDangerAngleInfo(side) {
    const rightLevel = Math.max(1, Number(minRightNumber) || 1);
    const leftLevel = Math.max(1, Number(minLeftNumber) || 1);
    const isSymmetric = rightLevel === leftLevel;
    const level = side === 'right' ? rightLevel : leftLevel;

    const maxOutrigger = Math.max(1, Number(outriggerNumber) || 1);
    const safeBoomCol = Math.max(0, Number(colVal2) || 0);

    if (jibB === 1) {
        const widthMm = typeof getOutriggerWidthMmByLevel === 'function'
            ? getOutriggerWidthMmByLevel(level)
            : null;
        const widthRow = DAData?.[0] || [];
        const jibBoomRow = DAData?.[2] || [];
        const jibAngleRow = DAData?.[3] || [];
        const daRow = DAData?.[getJibRowIndexForDA()] || [];
        const boomLenM = (Number(document.getElementById('boom-length-slider')?.value) || 0) / 10;
        const currentJibAngle = Number(document.getElementById('jib-slider')?.value) || 0;

        if (widthMm !== null && Array.isArray(daRow)) {
            const targetWidth = widthMm / 1000;
            const widthCols = [];
            for (let col = 1; col < widthRow.length; col++) {
                const w = Number(widthRow[col]);
                if (Number.isFinite(w) && Math.abs(w - targetWidth) < 1e-6) {
                    widthCols.push(col);
                }
            }
            const booms = widthCols.map(col => Number(jibBoomRow[col])).filter(Number.isFinite);
            const matchedBoom = booms.filter(v => boomLenM <= v + 1e-6).sort((a, b) => a - b)[0]
                ?? booms.sort((a, b) => b - a)[0];
            const boomCols = widthCols.filter(col => Math.abs(Number(jibBoomRow[col]) - matchedBoom) < 1e-6);
            const angles = boomCols
                .map(col => ({ col, ang: Number(jibAngleRow[col]) }))
                .filter(item => Number.isFinite(item.ang));
            const geAngles = angles.filter(item => item.ang >= currentJibAngle - 1e-6).sort((a, b) => a.ang - b.ang);
            const targetAngle = geAngles.length > 0 ? geAngles[0].ang : Math.max(...angles.map(item => item.ang));
            const bestCol = angles.find(item => Math.abs(item.ang - targetAngle) < 1e-6)?.col ?? -1;
            const rawDA = bestCol >= 0 ? Number(daRow?.[bestCol]) : NaN;
            if (Number.isFinite(rawDA) && rawDA >= 0) {
                return { da: rawDA, level, isSymmetric, source: 'table' };
            }
        }
        return {
            da: Number.isFinite(Number(DA)) && Number(DA) >= 0 ? Number(DA) : 0,
            level,
            isSymmetric,
            source: 'fallback-jib'
        };
    }

    const colIndex = (maxOutrigger - level) * BN + safeBoomCol + 1;
    const rawCell = DAData?.[4]?.[colIndex];
    const parsedDA = Number(rawCell);

    // 空欄・非数値のときのみ同段数の先頭ブーム列（colVal2=0）を試し、それでも無ければ現在DAを使う
    if (rawCell === '' || rawCell === null || rawCell === undefined || !Number.isFinite(parsedDA)) {
        const sameLevelFirstBoomCol = (maxOutrigger - level) * BN + 1;
        const fallbackCell = DAData?.[4]?.[sameLevelFirstBoomCol];
        const fallbackDA = Number(fallbackCell);
        if (fallbackCell !== '' && fallbackCell !== null && fallbackCell !== undefined && Number.isFinite(fallbackDA)) {
            return { da: fallbackDA, level, isSymmetric, source: 'same-level-col0' };
        }
        return {
            da: Number.isFinite(Number(DA)) ? Number(DA) : 0,
            level,
            isSymmetric,
            source: 'current-DA'
        };
    }

    return { da: Math.max(0, parsedDA), level, isSymmetric, source: 'table' };
}

// 左右側方扇（前方・後方吊りの範囲外）を #outrigger-overview-svg / #cabin-rotation-svg に描画
function syncSideDangerSectors(frontHalf, rearHalf) {
    const cx = 90;
    const cy = 90;
    const maxR = 64;

    const fullFront = isFullCircleFrontActive();
    const rightInfo = getSideDangerAngleInfo('right');
    const leftInfo = getSideDangerAngleInfo('left');

    const rightStart = frontHalf;
    const rightEnd = 180 - rearHalf;
    const hasRightSpan = !fullFront && rightEnd > rightStart + 0.01;
    const rightRadius = (hasRightSpan && Number.isFinite(Number(rightInfo.da)))
        ? convertDangerAngleToSectorRadius(rightInfo.da, maxR)
        : 0;

    const leftStart = 180 + rearHalf;
    const leftEnd = 360 - frontHalf;
    const hasLeftSpan = !fullFront && leftEnd > leftStart + 0.01;
    const leftRadius = (hasLeftSpan && Number.isFinite(Number(leftInfo.da)))
        ? convertDangerAngleToSectorRadius(leftInfo.da, maxR)
        : 0;

    const rightFillD = (hasRightSpan && rightRadius > 0)
        ? describeSectorBetweenAngles(cx, cy, rightRadius, rightStart, rightEnd)
        : '';
    const rightArcD = (hasRightSpan && rightRadius > 0)
        ? describeArcOnly(cx, cy, rightRadius, rightStart, rightEnd)
        : '';

    const leftFillD = (hasLeftSpan && leftRadius > 0)
        ? describeSectorBetweenAngles(cx, cy, leftRadius, leftStart, leftEnd)
        : '';
    const leftArcD = (hasLeftSpan && leftRadius > 0)
        ? describeArcOnly(cx, cy, leftRadius, leftStart, leftEnd)
        : '';


        if (!fullFront && hasLeftSpan && leftRadius <= 0) {
        console.warn('[SIDE_DA_DEBUG] leftRadius <= 0', {
            leftInfo,
            minLeftNumber,
            colVal2,
            daRow4: DAData?.[4]
        });
    }

        let lastSideGroup = null;

    const svgTargets = [
        document.getElementById('outrigger-overview-svg'),
        document.getElementById('cabin-rotation-svg')
    ];

    svgTargets.forEach(svg => {
        if (!svg) return;

        let sideGroup = svg.querySelector('.side-danger-sector-layer');
        if (!sideGroup) {
            sideGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            sideGroup.setAttribute('class', 'side-danger-sector-layer');
            sideGroup.style.pointerEvents = 'none';

            const createPair = (prefix, fillColor, strokeColor) => {
                const fillPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                fillPath.setAttribute('class', `side-danger-fill-${prefix}`);
                fillPath.setAttribute('fill', fillColor);
                fillPath.setAttribute('stroke', 'none');

                const arcPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                arcPath.setAttribute('class', `side-danger-arc-${prefix}`);
                arcPath.setAttribute('fill', 'none');
                arcPath.setAttribute('stroke', strokeColor);
                arcPath.setAttribute('stroke-width', '1.5');

                sideGroup.appendChild(fillPath);
                sideGroup.appendChild(arcPath);
            };

            createPair('right', 'rgba(46, 204, 113, 0.22)', 'rgba(46, 204, 113, 0.9)');
            createPair('left', 'rgba(230, 126, 34, 0.22)', 'rgba(230, 126, 34, 0.9)');

            const zoneGroup = svg.querySelector('.front-rear-zone-layer');
            if (zoneGroup && zoneGroup.nextSibling) {
                svg.insertBefore(sideGroup, zoneGroup.nextSibling);
            } else {
                svg.appendChild(sideGroup);
            }
        }

        // 選択状態（.is-selected）に関わらず扇形レイヤーが前面に隠れないよう順序を維持
        const vehicleGroup = svg.querySelector('#outrigger-vehicle-all-trigger');
        if (vehicleGroup && sideGroup.parentNode === svg) {
            svg.insertBefore(sideGroup, vehicleGroup);
        }

        const rightFillEl = sideGroup.querySelector('.side-danger-fill-right');
        const rightArcEl = sideGroup.querySelector('.side-danger-arc-right');
        const leftFillEl = sideGroup.querySelector('.side-danger-fill-left');
        const leftArcEl = sideGroup.querySelector('.side-danger-arc-left');

        const applyPathState = (el, d) => {
            if (!el) return;
            el.setAttribute('d', d);
            el.style.display = d ? '' : 'none';
            if (d) {
                el.removeAttribute('visibility');
                el.style.opacity = '';
            }
        };

        applyPathState(rightFillEl, rightFillD);
        applyPathState(rightArcEl, rightArcD);
        applyPathState(leftFillEl, leftFillD);
        applyPathState(leftArcEl, leftArcD);

        if (svg.id === 'cabin-rotation-svg' && sideGroup.parentNode === svg) {
            const pointerEl = svg.querySelector('#cabin-boom-pointer');
            if (pointerEl) {
                svg.insertBefore(sideGroup, pointerEl);
            }
        }



        sideGroup.dataset.rightSymmetric = String(rightInfo.isSymmetric);
        sideGroup.dataset.leftSymmetric = String(leftInfo.isSymmetric);
        sideGroup.dataset.rightDa = String(rightInfo.da);
        sideGroup.dataset.leftDa = String(leftInfo.da);
        sideGroup.dataset.rightRadius = String(rightRadius.toFixed(2));
        sideGroup.dataset.leftRadius = String(leftRadius.toFixed(2));
        sideGroup.dataset.leftSideLevel = String(leftInfo.level);
        sideGroup.dataset.rightSideLevel = String(rightInfo.level);
        lastSideGroup = sideGroup;
    });

    if (lastSideGroup) {
        window.__lastSideDangerDataset = { ...lastSideGroup.dataset };
    }
}

// 中心角 centerDeg を中心に ±halfAngleDeg の扇形 SVG path を生成
function describeSectorFromCenter(cx, cy, r, centerDeg, halfAngleDeg) {
    const half = Math.max(0, Number(halfAngleDeg) || 0);
    if (half <= 0) return '';
    if (half >= 180) {
        return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.001} ${cy - r} Z`;
    }

    const startDeg = centerDeg - half;
    const endDeg = centerDeg + half;
    const pStart = getRotationSvgPoint(cx, cy, r, startDeg);
    const pEnd = getRotationSvgPoint(cx, cy, r, endDeg);
    const largeArcFlag = (half * 2) > 180 ? 1 : 0;

    return [
        `M ${cx} ${cy}`,
        `L ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)}`,
        `A ${r} ${r} 0 ${largeArcFlag} 1 ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`,
        'Z'
    ].join(' ');
}

// 前方吊り（0°基準）・後方吊り（180°基準）の扇形をモーダルSVGに反映（色は前方=赤系 / 後方=青系）
function syncFrontRearZoneSectors() {
    const cx = 90;
    const cy = 90;
    const r = 64;

    const fullFront = isFullCircleFrontActive();
    const frontHalf = fullFront ? 180 : Math.max(0, Number(FrontAngle) || 0);
    const rearHalf  = fullFront ? 0   : Math.max(0, Number(RearAngle) || 0);

    const frontPathD = describeSectorFromCenter(cx, cy, r, 0, frontHalf);
    const rearPathD  = describeSectorFromCenter(cx, cy, r, 180, rearHalf);

    const svgTargets = [
        document.getElementById('outrigger-overview-svg'),
        document.getElementById('cabin-rotation-svg')
    ];

    svgTargets.forEach(svg => {
        if (!svg) return;

        let zoneGroup = svg.querySelector('.front-rear-zone-layer');
        if (!zoneGroup) {
            zoneGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            zoneGroup.setAttribute('class', 'front-rear-zone-layer');
            zoneGroup.style.pointerEvents = 'none';

            // 前方（赤系）
            const frontPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            frontPath.setAttribute('class', 'zone-sector-front');
            frontPath.setAttribute('fill', 'rgba(255, 120, 120, 0.26)');
            frontPath.setAttribute('stroke', 'rgba(255, 120, 120, 0.55)');
            frontPath.setAttribute('stroke-width', '1');

            // 後方（青系）
            const rearPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            rearPath.setAttribute('class', 'zone-sector-rear');
            rearPath.setAttribute('fill', 'rgba(130, 155, 255, 0.28)');
            rearPath.setAttribute('stroke', 'rgba(130, 155, 255, 0.55)');
            rearPath.setAttribute('stroke-width', '1');

            zoneGroup.appendChild(frontPath);
            zoneGroup.appendChild(rearPath);

            const baseCircle = svg.querySelector('circle');
            if (baseCircle && baseCircle.nextSibling) {
                svg.insertBefore(zoneGroup, baseCircle.nextSibling);
            } else {
                svg.appendChild(zoneGroup);
            }
        }

        const frontEl = zoneGroup.querySelector('.zone-sector-front');
        const rearEl  = zoneGroup.querySelector('.zone-sector-rear');

        if (frontEl) {
            frontEl.setAttribute('d', frontPathD);
            frontEl.style.display = frontPathD ? '' : 'none';
        }
        if (rearEl) {
            rearEl.setAttribute('d', rearPathD);
            rearEl.style.display = rearPathD ? '' : 'none';
        }
    });

    const safeFrontHalf = Number.isFinite(frontHalf) ? frontHalf : 0;
    const safeRearHalf  = Number.isFinite(rearHalf)  ? rearHalf  : 0;
    syncSideDangerSectors(safeFrontHalf, safeRearHalf);
}

// モーダル下部の表示テキスト
function getCabinSectorLabel(deg) {
    const angle = Math.round(((Number(deg) % 360) + 360) % 360);
    const zone = getZoneType(angle, FrontAngle, RearAngle);

    if (zone === 'front') return '前方';
    if (zone === 'rear')  return '後方';
    return '側方';
}

// 旋回角度・ゾーン・張出段数から定格荷重と危険角度を同期
function CabinAngle() {
    cabinAngle = Number(document.getElementById('cabin-slider').value) || 0;
    const normAngle = ((cabinAngle % 360) + 360) % 360;


    FrontAngle = getFrontRearAreaAngle(false, minFrontNumber, minRearNumber);
    RearAngle  = getFrontRearAreaAngle(true,  minFrontNumber, minRearNumber);
    syncFrontRearZoneSectors();

    switch (true) {
        case normAngle <= 45 || 315 < normAngle:
            colVal1 = minFrontNumber;
            break;
        case 45 < normAngle && normAngle <= 135:
            colVal1 = minRightNumber;
            break;
        case 135 < normAngle && normAngle <= 225:
            colVal1 = minRearNumber;
            break;
        case 225 < normAngle && normAngle <= 315:
            colVal1 = minLeftNumber;
            break;
    }

const zone = getZoneType(normAngle, FrontAngle, RearAngle);

    if (FrontMode == 0) {
        if (zone === 'front') {
            WeightJadge = 1; // 前方吊り
            colVal1 = minFrontNumber;
        } else if (zone === 'rear') {
            WeightJadge = 2; // 後方吊り
            colVal1 = minRearNumber;
       } else {
            // 前方・後方以外は側方吊り
            WeightJadge = 0;

            if (normAngle > 0 && normAngle < 180) {
                // 右側領域（右前 fr と右後ろ rr の小さい方）
                colVal1 = minRightNumber;
            } else if (normAngle > 180 && normAngle < 360) {
                // 左側領域（左前 fl と左後ろ rl の小さい方）
                colVal1 = minLeftNumber;
            } else {
                // 0° / 180° ちょうどに該当した場合のフォールバック
                colVal1 = Math.min(minLeftNumber, minRightNumber);
            }
        }
    } else {
        alert("未設定"); // 消すな
    }

    dengerAngle();
    reRodeMaxWeit = 1;
    MaxWeit();
    if (typeof initArcSlider === 'function') {
        initArcSlider();
    }
    syncCabinRotationUI();
    updateCarrierTurnProjection(normAngle);
    updateEngineRoom(getEngineRoomZone(normAngle));
    updateEngineRoomSide90(normAngle);
    syncRightSideOrderByTurn(normAngle);

if (typeof drawFixedOutrigger === "function") {
    drawFixedOutrigger({
        sheetData: DDData,
        scaleDivisor: 100,
        frontKey: 'fr',
        rearKey: 'rr',
        colorSide: 'green'
    });
}
if (typeof drawLeftOutrigger === "function") {
    drawLeftOutrigger({
        sheetData: DDData,
        scaleDivisor: 100,
        frontKey: 'fl',
        rearKey: 'rl',
        colorSide: 'orange'
    });
}



}

function resetAllBoomLength() {
    document.querySelectorAll('[id^="boom-line-"]:not(#boom-line-1)').forEach(line => line.setAttribute('x2', 0));
    document.querySelectorAll('[id^="boom-Edge-"]').forEach(edge => {
        edge.setAttribute('x1', 0);
        edge.setAttribute('x2', 0);
    });
    document.querySelectorAll('[id^="jib-line-"]').forEach(jib => {
        jib.setAttribute('stroke', '#f39c12');
        jib.setAttribute('x1', 0);
        jib.setAttribute('x2', 0);
    });
    document.querySelectorAll('[id^="head-line-"]').forEach(head => {
        head.setAttribute('stroke', '#d80606');
        head.setAttribute('x1', 0);
        head.setAttribute('x2', 0);
    });
    document.querySelectorAll('[id^="jib-head-line"]').forEach(jibHead => {
        jibHead.setAttribute('stroke', '#f39c12');
        jibHead.setAttribute('x1', 0);
        jibHead.setAttribute('x2', 0);
    });
}




const keys = [// スクロールを発生させるキーコードのリスト
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', // 矢印キー
  'Space', 'PageUp', 'PageDown', 'Home', 'End'       // スペース、ページ移動など
];

// デフォルト動作（スクロール）を防止する関数
function preventDefault(e) {
  e.preventDefault();
}

// キーボードによるスクロールを防止する関数
function preventDefaultForScrollKeys(e) {
  if (keys.includes(e.code)) {
    e.preventDefault();
  }
}

// スクロール禁止を有効にする関数
function disableScroll() {
  // マウスホイール
  window.addEventListener('wheel', preventDefault, { passive: false });
  // タッチ操作（スマホ・タブレット用）
  window.addEventListener('touchmove', preventDefault, { passive: false });
  // キーボード操作
  window.addEventListener('keydown', preventDefaultForScrollKeys, { passive: false });
}

// スクロール禁止を解除する関数
function enableScroll() {
  window.removeEventListener('wheel', preventDefault);
  window.removeEventListener('touchmove', preventDefault);
  window.removeEventListener('keydown', preventDefaultForScrollKeys);
}


let isBoomDialogPinned = false;// モーダルのピン留め状態を管理するフラグ
const modalPinState = new WeakMap();

function isModalPinned(dialogEl) {
    if (!dialogEl) return false;
    return Boolean(modalPinState.get(dialogEl) ?? (dialogEl.dataset.pinned === '1'));
}

function setModalPinned(dialogEl, pinned) {
    if (!dialogEl) return;
    const next = Boolean(pinned);
    modalPinState.set(dialogEl, next);
    dialogEl.dataset.pinned = next ? '1' : '0';

    const pinBtn = dialogEl.querySelector('.pin-btn');
    if (pinBtn) {
        pinBtn.classList.toggle('pinned', next);
        pinBtn.setAttribute('aria-pressed', String(next));
    }

    const headerEl = dialogEl.querySelector('.popup-header, .dialog-tabs');
    if (headerEl) {
        headerEl.style.cursor = next ? 'default' : 'move';
    }
}

function clampDialogPosition(dialogEl, x, y, margin = 8) {
    const rect = dialogEl?.getBoundingClientRect?.();
    const width = rect && rect.width > 0 ? rect.width : 240;
    const height = rect && rect.height > 0 ? rect.height : 180;

    const maxX = Math.max(margin, window.innerWidth - width - margin);
    const maxY = Math.max(margin, window.innerHeight - height - margin);

    const clampedX = Math.min(maxX, Math.max(margin, Number.isFinite(x) ? x : margin));
    const clampedY = Math.min(maxY, Math.max(margin, Number.isFinite(y) ? y : margin));
    return { x: clampedX, y: clampedY };
}



function setDialogPosition(dialogEl, x, y) {
    if (!dialogEl) return;
    const { x: nx, y: ny } = clampDialogPosition(dialogEl, x, y);
    dialogEl.dataset.x = String(nx);
    dialogEl.dataset.y = String(ny);
    dialogEl.style.transform = `translate(${nx}px, ${ny}px)`;
}


function positionDialogCenteredIfFirstTime(dialogEl) {
    if (!dialogEl) return;
    if (dialogEl.dataset.userMoved === '1') {
        const pos = getDialogPosition(dialogEl);
        setDialogPosition(dialogEl, pos.x, pos.y);
        return;
    }

    // 寸法取得のため一時表示して中央座標を計算
    const prevDisplay = dialogEl.style.display;
    const prevVisibility = dialogEl.style.visibility;
    if (!dialogEl.open && !dialogEl.hasAttribute('open')) {
        dialogEl.style.visibility = 'hidden';
        dialogEl.style.display = 'block';
    }
    const rect = dialogEl.getBoundingClientRect();
    if (!dialogEl.open && !dialogEl.hasAttribute('open')) {
        dialogEl.style.display = prevDisplay;
        dialogEl.style.visibility = prevVisibility;
    }

    const width = rect.width > 0 ? rect.width : 320;
    const height = rect.height > 0 ? rect.height : 260;
    const centerX = Math.round((window.innerWidth - width) / 2);
    const centerY = Math.round((window.innerHeight - height) / 2);
    setDialogPosition(dialogEl, centerX, centerY);
}

function getDialogPosition(dialogEl) {
    if (!dialogEl) return { x: 0, y: 0 };
    const dx = Number(dialogEl.dataset.x);
    const dy = Number(dialogEl.dataset.y);
    if (Number.isFinite(dx) && Number.isFinite(dy)) {
        return { x: dx, y: dy };
    }
    const transform = window.getComputedStyle(dialogEl).transform;
    if (transform && transform !== 'none') {
        const m = new DOMMatrix(transform);
        return { x: m.e, y: m.f };
    }
    const r = dialogEl.getBoundingClientRect();
    return { x: r.left, y: r.top };
}

function makeElementDraggable(dialogEl, headerEl) {

    if (!dialogEl || !headerEl) return;

    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let currentX = 0;
    let currentY = 0;
    let pointerMoved = false;

    if (!modalPinState.has(dialogEl)) {
        setModalPinned(dialogEl, false);
    }

    const pinBtn = headerEl.querySelector('.pin-btn') || dialogEl.querySelector('.pin-btn');
    if (pinBtn && !pinBtn.dataset.pinBound) {
        pinBtn.dataset.pinBound = '1';
        pinBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            setModalPinned(dialogEl, !isModalPinned(dialogEl));
        });
    }

    dialogEl.addEventListener('pointerdown', () => {
        if (typeof bringToFront === 'function') bringToFront(dialogEl);
    });

headerEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button.close-btn, button.pin-btn, .close-btn, .pin-btn, select, input')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const clickedTab = e.target.closest('.tab-btn');
    const pos = getDialogPosition(dialogEl);

    isDragging = false; // ★最初はドラッグ確定しない
    pointerMoved = false;
    currentX = pos.x;
    currentY = pos.y;
    startX = e.clientX - currentX;
    startY = e.clientY - currentY;

    dialogEl._dragDownX = e.clientX;
    dialogEl._dragDownY = e.clientY;
    dialogEl._dragPointerId = e.pointerId;
    dialogEl._clickedTab = clickedTab;

    // タブ以外のヘッダーは即キャプチャしてOK、タブ上は移動してからキャプチャ
    if (!clickedTab) {
        e.preventDefault();
        isDragging = true;
        try { headerEl.setPointerCapture(e.pointerId); } catch (_) {}
        headerEl.style.cursor = 'grabbing';
    }
    if (typeof bringToFront === 'function') bringToFront(dialogEl);
});

headerEl.addEventListener('pointermove', (e) => {
    if (dialogEl._dragPointerId !== e.pointerId) return;

    const movedDist = Math.hypot(
        e.clientX - (dialogEl._dragDownX ?? e.clientX),
        e.clientY - (dialogEl._dragDownY ?? e.clientY)
    );

    if (!isDragging) {
        if (movedDist < 5) return; // ★5px未満はクリック扱い
        isDragging = true;
        pointerMoved = true;
        dialogEl.dataset.tabDrag = '1';
        headerEl.style.cursor = 'grabbing';
        try { headerEl.setPointerCapture(e.pointerId); } catch (_) {}
    }

    const nextX = e.clientX - startX;
    const nextY = e.clientY - startY;
    const clamped = clampDialogPosition(dialogEl, nextX, nextY);
    currentX = clamped.x;
    currentY = clamped.y;
    dialogEl.dataset.userMoved = '1';
    setDialogPosition(dialogEl, currentX, currentY);
});

const stopDrag = (e) => {
    if (dialogEl._dragPointerId !== e.pointerId) return;

    const wasDragging = isDragging;
    const wasMoved = pointerMoved;
    const clickedTab = dialogEl._clickedTab;

    isDragging = false;
    pointerMoved = false;
    dialogEl._dragPointerId = null;
    dialogEl._clickedTab = null;

    try { headerEl.releasePointerCapture(e.pointerId); } catch (_) {}
    headerEl.style.cursor = isModalPinned(dialogEl) ? 'default' : 'move';

    if (wasDragging && wasMoved) {
        setTimeout(() => { delete dialogEl.dataset.tabDrag; }, 0);
    } else if (clickedTab) {
        // ドラッグせずに離した場合はタブを切り替え
        clickedTab.click();
    }
};

    headerEl.addEventListener('pointerup', stopDrag);
    headerEl.addEventListener('pointercancel', stopDrag);
}
window.makeElementDraggable = makeElementDraggable;
// モーダル・ダイアログ制御
document.addEventListener('DOMContentLoaded', () => {
    initCraneSelector();

    const boomGroup = document.getElementById('boom');
    const dialog = document.getElementById('boom-angle-dialog');
    const dialogHeader = document.getElementById('boom-angle-dialog-header');
    const closeBtn = document.getElementById('close-boom-angle-dialog');
    const pinBtn = document.getElementById('pin-boom-angle-dialog');
    const BoomTrigger = document.getElementById('boom-trigger');
    const outriggerBtns = document.querySelectorAll('.outrigger-btn');
    const stateSelect = document.getElementById('outrigger-state-select');
    
    const tabs = document.querySelectorAll('.dialog-tabs .tab-btn');
    const contents = document.querySelectorAll('.dialog-body .tab-content');

    let activeBtn = null;


let highestZIndex = 1000;
    let tabDrag = false;

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            if (dialog?.dataset.tabDrag === '1' || tabDrag) {
                tabDrag = false;
                delete dialog.dataset.tabDrag;
                return;
            }

            const targetId = tab.getAttribute('data-tab');
            tabs.forEach(btn => btn.classList.remove('active'));
            tab.classList.add('active');

            contents.forEach(content => content.classList.remove('active'));
            const targetContent = document.getElementById(targetId);
            if (targetContent) {
                targetContent.classList.add('active');
            }
        });
    });

    function bringToFront(dialogEl) {
        if (!dialogEl) return;
        if (dialogEl.id === 'hook-setting-dialog') {
            dialogEl.style.zIndex = '99999';
            return;
        }
        highestZIndex++;
        if (highestZIndex >= 99990) highestZIndex = 1000;
        dialogEl.style.zIndex = String(highestZIndex);
    }

    // ダイアログを開く共通関数（setDialogPosition で初期位置も画面内に収める）
function openBoomDialog() {
        if (dialog && !dialog.open && !dialog.hasAttribute('open')) {
            if (typeof dialog.show === 'function') {
                dialog.show();
            }
            dialog.setAttribute('open', '');
            positionDialogCenteredIfFirstTime(dialog);
        }
        disableScroll();
        bringToFront(dialog);
    }

    if (boomGroup) boomGroup.addEventListener('click', openBoomDialog);
    if (BoomTrigger) BoomTrigger.addEventListener('click', openBoomDialog);

    if (closeBtn && dialog) {
        closeBtn.addEventListener('click', () => {
            setModalPinned(dialog, false);
            setDialogPinned('boom-angle-dialog', false);
            if (typeof enableScroll === 'function') enableScroll();
            if (dialog.open && typeof dialog.close === 'function') {
                dialog.close();
            }
            dialog.removeAttribute('open');
        });
    }

        // ★ピン留めボタンのイベント設定
    if (pinBtn) {
        pinBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            isBoomDialogPinned = !isBoomDialogPinned;
            pinBtn.classList.toggle('pinned', isBoomDialogPinned);
        });
        
    }
    
    if (boomGroup) boomGroup.addEventListener('click', openBoomDialog);
    if (BoomTrigger) BoomTrigger.addEventListener('click', openBoomDialog);

    if (closeBtn && dialog) {
        closeBtn.addEventListener('click', () => {
            setModalPinned(dialog, false);
            setDialogPinned('boom-angle-dialog', false);
            if (typeof enableScroll === 'function') enableScroll();
            dialog.close();
        });
    }


    // --- スライダー ＆ 目盛り生成制御 ---
    const lengthSlider = document.getElementById('boom-length-slider');
    const popupLengthVal = document.getElementById('popup-length-val');
    const mainLengthVal = document.getElementById('length-val');
    const trackBg = document.querySelector('.boom-track-bg');
    const jibsubmain = document.querySelector('.jib-submain');


    const boomCount = Number(BaseData?.[1]?.[15]) || 6;
    presetValues = Array.isArray(BaseData) && BaseData.length > 0
        ? BaseData.slice(4, 4 + boomCount).map(row => Number(row?.[15]) / 100).filter(Number.isFinite)
        : [];


function updateBoomFill() {

   
    if (!lengthSlider) return;

    const min = parseFloat(lengthSlider.min) || 53; //仮
    const max = parseFloat(lengthSlider.max) || 240;//仮
    const currentVal = parseFloat(lengthSlider.value);

    // つまみの現在位置をパーセント（0〜100%）で計算
    const percent = ((currentVal - min) / (max - min)) * 100;

    const COLOR_ACTIVE = '#444'; // 伸びた部分
    const COLOR_INACTIVE = 'rgba(0, 0, 0, 0.5)';   // 未到達部分

    // つまみ位置でピタッと色が変わるグラデーション文字列を生成
    const fillGradient = `linear-gradient(90deg, 
        ${COLOR_ACTIVE} 0%, 
        ${COLOR_ACTIVE} ${percent}%, 
        ${COLOR_INACTIVE} ${percent}%, 
        ${COLOR_INACTIVE} 100%)`;

    // CSS変数を更新
    trackBg.style.setProperty('--boom-fill', fillGradient);
     
}

// スライダー操作イベントに紐付け
lengthSlider?.addEventListener('input', updateBoomFill);
updateBoomFill();




let isUpdatingUI = false;


    // UI更新関数 (※dispatchEvent は削除)
   function updateLengthUI(value) {
      
    // 処理中の場合は処理を中断して無限ループを防ぐ
    if (isUpdatingUI) return;

    isUpdatingUI = true; // フラグをオンにする

    try {
        const valNum = parseFloat(value);
        
        if (lengthSlider) lengthSlider.value = value;
   
        const displayVal = (valNum / 10).toFixed(1);

        if (popupLengthVal) popupLengthVal.textContent = displayVal;
        if (mainLengthVal) mainLengthVal.textContent = displayVal;

        // イベントを発火させても、isUpdatingUI が true なのでループしない
        if (lengthSlider) {
            lengthSlider.dispatchEvent(new Event('input', { bubbles: true }));
       
        }
    } finally {
        isUpdatingUI = false; // 処理が終わったら必ずフラグをオフに戻す
    }
     
}
    // 点（目盛り）を生成する関数
    function generatePresetTicks(values) {
        
        const ticksContainer = document.getElementById('preset-ticks');
        if (!ticksContainer || !lengthSlider || values.length === 0) return;

        ticksContainer.innerHTML = '';
        lengthSlider.style.touchAction = 'none';

        const min = Math.min(...values);
        const max = Math.max(...values);
        lengthSlider.min = min;
        lengthSlider.max = max;


        
        values.forEach(val => {
            const span = document.createElement('span');
            span.className = 'tick-mark';
            span.setAttribute('data-value', val);

            const dotRadius = 8;

            const percent = ((val - min) / (max - min)) * 100;
    

            span.style.left = `calc(${percent}% + (${dotRadius}px - ${percent * (dotRadius * 2 / 100)}px))`;
            span.style.pointerEvents = 'auto';
            span.style.touchAction = 'manipulation';

            span.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
            });
            span.addEventListener('click', (e) => {
                e.stopPropagation();
                updateLengthUI(val);
            });
            
            ticksContainer.appendChild(span);
        });
    }

    // 目盛り生成と初期化
    generatePresetTicks(presetValues);

    syncBoomPresetTicks = (values) => {
        generatePresetTicks(values);
        updateBoomFill();
        if (lengthSlider) {
            updateLengthUI(lengthSlider.value);
        }
    };

    if (lengthSlider) {
    lengthSlider.addEventListener('input', (e) => {
        if (isUpdatingUI) return; // ★プログラムからの更新時は何もしない
        updateLengthUI(e.target.value);
    });
    
    // 初期値の反映
    updateLengthUI(lengthSlider.value);





    function updateJibFill() {

   
    if (!jiblengthSlider) return;

    let percent=0;
    const min = 0; //仮
    const max = parseFloat(jiblengthSlider.max) || 56;//仮
    const currentVal = parseFloat(jiblengthSlider.value);
    const jibMain = document.querySelector('.jib-main');
    
    const jibTention = document.querySelector('.jib-tention');
    const jibTrackBg = document.querySelector('.jib-track-bg');


    let jibLong = currentVal < JibSteps[0] ? -1 : JibSteps.reduce((bestIdx, curr, i) => 
    Math.abs(curr - currentVal) < Math.abs(JibSteps[bestIdx] - currentVal) ? i : bestIdx, 0
);

    let COLOR_ACTIVE;
    let COLOR_INACTIVE;
    let COLOR_INACTIVE_main;
    let COLOR_ACTIVE_main;
   


       
        

         

        if(SL==0){
                if(jibLong != 0){COLOR_ACTIVE = '#444';}
COLOR_INACTIVE = 'rgba(0, 0, 0, 0.5)';   // 未到達部分
        COLOR_INACTIVE_main = 'rgba(0, 0, 0, 0.5)';

        
    if (jibTrackBg) {
        jibTrackBg.style.zIndex = jibLong < 0 ? '6' : '1';
    }
            switch (true){
                    case jibLong <0:
                    percent =0;
                    COLOR_ACTIVE_main = 'transparent';
                    break;

                    case jibLong ==0:
                    percent =50;
                    COLOR_ACTIVE_main = '#f39c12';
                    break;

                    case jibLong >0:
                    percent =(50/JibSteps.length)*(jibLong+1)+50;
                    COLOR_ACTIVE_main = '#f39c12';
                    break;
            }
            }else{//ここ
                COLOR_INACTIVE = 'rgba(0, 0, 0, 0.5)';   // 未到達部分
        COLOR_INACTIVE_main = 'rgba(0, 0, 0, 0.5)';
                switch (true){
                    case jibLong <0:
                    COLOR_ACTIVE_main = 'transparent';
                    break;

                    case jibLong ==0:
                    COLOR_ACTIVE_main = 'transparent';
                    break;

                    case jibLong >0:
                    COLOR_ACTIVE_main = '#f39c12';
                    break;
            }
                percent = ((currentVal - min) / (max - min)) * 100;
            }




      const jibfillGradient = `linear-gradient(90deg, 
        ${COLOR_ACTIVE} 0%, 
        ${COLOR_ACTIVE} ${percent}%, 
        ${COLOR_INACTIVE} ${percent}%, 
        ${COLOR_INACTIVE} 100%)`;

        const jibfillMain = `linear-gradient(90deg, 
        ${COLOR_ACTIVE_main} 0%, 
        ${COLOR_ACTIVE_main} 100%, 
        ${COLOR_INACTIVE_main} 0%, 
        ${COLOR_INACTIVE_main} 100%)`;



    // CSS変数を更新
    jibsubmain.style.setProperty('--jib-fill', jibfillGradient);
     jibMain.style.setProperty('--jib-fill', jibfillMain);
     jibTention.style.setProperty('--jib-fill', jibfillMain);
}

jiblengthSlider.addEventListener('input', updateJibFill);
updateJibFill();

}


    function syncSharedPinButtons() {
    document.querySelectorAll('#pin-boom-angle-dialog, #hook-setting-dialog .pin-btn').forEach(btn => {
        btn.classList.toggle('pinned', isBoomDialogPinned);
        btn.setAttribute('aria-pressed', String(isBoomDialogPinned));
    });
}







function isDialogOpen(dialogEl) {
    if (!dialogEl) return false;
    return Boolean(dialogEl.open || dialogEl.hasAttribute('open'));
}

function openIndependentDialog(dialogEl, defaultX, defaultY) {
    if (!dialogEl) return;
    if (!isDialogOpen(dialogEl)) {
        const clampedX = Math.max(8, Math.min(window.innerWidth - 160, defaultX));
        const clampedY = Math.max(8, Math.min(window.innerHeight - 120, defaultY));
        setDialogPosition(dialogEl, clampedX, clampedY);
        if (typeof dialogEl.show === 'function') {
            dialogEl.show();
        }
        dialogEl.setAttribute('open', '');
    }
    if (typeof bringToFront === 'function') {
        bringToFront(dialogEl);
    }
}

function closeIndependentDialog(dialogEl, { resetPin = true } = {}) {
    if (!dialogEl) return;
    if (resetPin) {
        setModalPinned(dialogEl, false);
        setDialogPinSync(dialogEl, false);
    }
    if (typeof dialogEl.close === "function" && dialogEl.open) {
        dialogEl.close();
    }
    dialogEl.removeAttribute('open');
}



// 範囲外クリックで閉じる判定（各モーダルのピン留め状態を個別に参照）
document.addEventListener('pointerdown', (e) => {
    const boomDialogEl = document.getElementById('boom-angle-dialog');
    const hookDialogEl = document.getElementById('hook-setting-dialog');
    const outriggerDialogEl = document.getElementById('outrigger-dialog');

    if (isDialogOpen(hookDialogEl)) {
        const insideHook = hookDialogEl.contains(e.target);
        const onHookTrigger = Boolean(e.target.closest('#boom-hook-trigger'));
        if (!isModalPinned(hookDialogEl) && !insideHook && !onHookTrigger) {
            closeIndependentDialog(hookDialogEl);
        }
    }

    if (isDialogOpen(boomDialogEl)) {
        const insideBoom = boomDialogEl.contains(e.target);
        const insideHook = Boolean(hookDialogEl && hookDialogEl.contains(e.target));
        const onBoomTrigger = Boolean(e.target.closest('#boom, #boom-trigger'));
        if (!isModalPinned(boomDialogEl) && !insideBoom && !insideHook && !onBoomTrigger) {
            closeIndependentDialog(boomDialogEl);
            if (typeof enableScroll === 'function') enableScroll();
        }
    }

    if (isDialogOpen(outriggerDialogEl)) {
        const insideOutrigger = outriggerDialogEl.contains(e.target);
        const onOutriggerTrigger = Boolean(
  e.target.closest(
    "#power-train-rear, #Cabin, #outriggers-rear-left, #outriggers-rear-right, #outriggers-front-left, #outriggers-front-right"
  )
);
const onBoomOrJibTrigger = Boolean(
  e.target.closest("#boom, #boom-trigger, #jib, #jibHead")
);
        if (!isModalPinned(outriggerDialogEl) && !insideOutrigger && !onOutriggerTrigger) {
            if (typeof clearOutriggerSelection === 'function') clearOutriggerSelection();
            closeIndependentDialog(outriggerDialogEl);
        }
    }
});

    // ----------------------------------------------------
    // アウトリガーダイアログの初期化とイベント設定
    // ----------------------------------------------------
    const powerTrainEl = document.getElementById('power-train-rear');
    const outriggerDialog = document.getElementById('outrigger-dialog');
    const outriggerCloseBtn = document.getElementById('outrigger-close-btn');

    // ドラッグ機能の適用（アウトリガー用ダイアログ）
    if (outriggerDialog) {
        const outriggerHeader = outriggerDialog.querySelector('.popup-header');
        makeElementDraggable(outriggerDialog, outriggerHeader);
    }

    // 開く処理
    if (powerTrainEl && outriggerDialog) {
        powerTrainEl.addEventListener('click', (e) => {
            selectedOutriggerPositions.clear();
            syncAllOutriggerVisuals();
            if (typeof outriggerBtns !== 'undefined' && outriggerBtns) {
                outriggerBtns.forEach(btn => {
                    if (btn) btn.classList.remove('selected');
                });
            }
// 【追加】sketch.js（powerTrainEl の click イベント内、e.stopPropagation(); の直後）
            if (typeof openOutriggerDialogPage === 'function') {
                openOutriggerDialogPage(1);
            } else {
                if (typeof outriggerDialog.show === 'function' && !outriggerDialog.open) {
                    outriggerDialog.show();
                }
                outriggerDialog.setAttribute('open', '');
                if (typeof positionDialogCenteredIfFirstTime === 'function') {
                    positionDialogCenteredIfFirstTime(outriggerDialog);
                }
                if (typeof bringToFront === 'function') {
                    bringToFront(outriggerDialog);
                }
            }
        });
           
    }

    // 閉じる処理
  if (outriggerCloseBtn && outriggerDialog) {
    outriggerCloseBtn.addEventListener('click', () => {
        clearOutriggerSelection();
        setModalPinned(outriggerDialog, false);
        setDialogPinSync(outriggerDialog, false);
        outriggerDialog.removeAttribute('open');
    });
}


const boomDialog = document.getElementById('boom-angle-dialog');
    if (boomDialog) {
        makeElementDraggable(boomDialog, boomDialog.querySelector('.popup-header'));
    }




    outriggerBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const pos = e.currentTarget.dataset.position;

            if (pos === 'all') {
                // ALLボタンを押した場合：全てのアウトリガーに現在のセレクト値を一括適用
                const selectedState = stateSelect?.value;
                outriggerBtns.forEach(b => {
                    if (b.dataset.position !== 'all') {
                        applyStateToBtn(b, selectedState);
                    }
                });
            } else {
                // 各個別ボタンを押した場合：アクティブ表示にして状態を切り替え
                outriggerBtns.forEach(b => b.style.outline = 'none');
                e.currentTarget.style.outline = '2px solid #fff';
                activeBtn = e.currentTarget;
                
            }
        });

          
    });

    // 状態（セレクトボックス）が変更されたら選択中のボタンに反映
    if (stateSelect) {
        stateSelect.addEventListener('change', (e) => {
            if (activeBtn && activeBtn.dataset.position !== 'all') {
                applyStateToBtn(activeBtn, e.target.value);
                
            }
        });        
    }


    

    // ボタンに状態クラスを付与するヘルパー関数
    function applyStateToBtn(btnElement, stateValue) {
        btnElement.classList.remove('is-max', 'is-mid', 'is-min', 'is-block');
        btnElement.classList.add(`is-${stateValue}`);
    }

   



});

let highestModalZIndex = 2000;

function bringToFront(dialogEl) {
    if (!dialogEl) return;

    // 他の開いているモーダルより必ず大きくする
    document.querySelectorAll('dialog.popup-window, dialog.rating-limit-modal').forEach((el) => {
        if (el === dialogEl) return;
        const z = parseInt(window.getComputedStyle(el).zIndex, 10);
        if (Number.isFinite(z) && z >= highestModalZIndex) {
            highestModalZIndex = z;
        }
    });

    highestModalZIndex += 1;
    dialogEl.style.zIndex = String(highestModalZIndex);
}
window.bringToFront = bringToFront;


// 円弧(Arc)計算ヘルパー
function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
    const angleInRadians = (-angleInDegrees) * Math.PI / 180.0;
    return {
        x: centerX + (radius * Math.cos(angleInRadians)),
        y: centerY + (radius * Math.sin(angleInRadians))
    };
}

function describeArc(x, y, radius, startAngle, endAngle) {
    if (endAngle <= startAngle) return "";
    const start = polarToCartesian(x, y, radius, endAngle);
    const end = polarToCartesian(x, y, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

    return [
        "M", start.x, start.y,
        "A", radius, radius, 0, largeArcFlag, 1, end.x, end.y
    ].join(" ");
}

// 円弧スライダーの初期化関数
function initArcSlider() {

    if (isInitializing) {
        return;
    }
  

    const svg = document.getElementById('arc-slider-svg');
    const pathBg = document.getElementById('arc-bg');
    const pathAttention = document.getElementById('arc-attention');
    const pathDanger = document.getElementById('arc-danger');
    const pathDangerEdge = document.getElementById('arc-danger-edge');
    const pathActive = document.getElementById('arc-active');
    const pathActiveEdge = document.getElementById('arc-active-edge');
    const handle = document.getElementById('arc-handle');
    const textVal = document.getElementById('arc-angle-text');
    const mainSlider = document.getElementById('boom-slider');

    if (!svg || !pathBg || !pathActive || !handle) return;

    const cx = 100, cy = 100, r = 70;


    dengerAngle();

    
   

    const attentionStart = DA + 5;
    const dangerStart = DA + 3;


    pathBg.setAttribute('d', describeArc(cx, cy, r, dangerStart, maxAngle));
    if (pathAttention) {
        pathAttention.setAttribute('d', describeArc(cx, cy, r, dangerStart, attentionStart));
    }

    if (pathDanger) {
        pathDanger.setAttribute('d', describeArc(cx, cy, r, DA, dangerStart));
    }

    if (pathDangerEdge&&DA==0) {
        pathDangerEdge.style.opacity = '1';
        pathDangerEdge.setAttribute('d', describeArc(cx, cy, r, 0, 1));
      }else{
        pathDangerEdge.style.opacity = '0';
    }



    function updateSliderUI(angle) {
        const clampedAngle = Math.max(DA, Math.min(maxAngle, angle));

        const handlePos = polarToCartesian(cx, cy, r, clampedAngle);
        handle.setAttribute('cx', handlePos.x);
        handle.setAttribute('cy', handlePos.y);

        const shadowLine = document.getElementById('arc-shadow-line');
        if (shadowLine) {
            shadowLine.setAttribute('d', describeArc(cx, cy, r, 0, clampedAngle));
        }

        const shadowBox = document.getElementById('arc-shadow-box');
        if (shadowBox) {
            shadowBox.setAttribute('d', describeArc(cx, cy, r, 0, DA));
        }

        if (pathActiveEdge) {
            pathActiveEdge.setAttribute('d', describeArc(cx, cy, r, attentionStart, clampedAngle));
        }



     pathActive.setAttribute('d', describeArc(cx, cy, r, DA, clampedAngle));

        if (handle) {
            handle.classList.remove('is-attention', 'is-danger');
            if (clampedAngle <= dangerStart) {
                handle.classList.add('is-danger');
            } else if (clampedAngle <= attentionStart) {
                handle.classList.add('is-attention');
            }
        }

        if (pathBg) {
            pathBg.classList.remove('is-attention', 'is-danger');
            if (clampedAngle <= dangerStart) {
                pathBg.classList.add('is-danger');
            } else if (clampedAngle <= attentionStart) {
                pathBg.classList.add('is-attention');
            }
        }

        if (textVal) textVal.textContent = clampedAngle.toFixed(0);

        if (mainSlider && Math.abs(parseFloat(mainSlider.value) - clampedAngle) > 0.01) {
            mainSlider.value = clampedAngle;
            mainSlider.dispatchEvent(new Event('input'));
        }
    }

    if (!svg.dataset.arcSliderBound) {
        svg.dataset.arcSliderBound = '1';
        let isDragging = false;
        let rafId = null;
        let latestClientX = 0;
        let latestClientY = 0;

        const flushMove = () => {
            rafId = null;
            if (!isDragging) return;

            const pt = svg.createSVGPoint();
            pt.x = latestClientX;
            pt.y = latestClientY;

            const ctm = svg.getScreenCTM();
            if (!ctm) return;
            const svgPt = pt.matrixTransform(ctm.inverse());

            const dx = svgPt.x - cx;
            const dy = svgPt.y - cy;

            let rad = Math.atan2(-dy, dx);
            let deg = rad * (180 / Math.PI);
            if (deg < 0) deg += 360;

            const currentMaxAngle = Number(maxAngle) || 82;
            // 【追加】ドラッグ中も最新の危険角度（DA）を再取得して境界判定・ゾーン描画に反映
            if (typeof dengerAngle === 'function' && !isInitializing) {
                dengerAngle();
            }
            const currentDA = Number(DA) || 0;
            const nextAttentionStart = currentDA + 5;
            const nextDangerStart = currentDA + 3;

            if (pathBg) {
                pathBg.setAttribute('d', describeArc(cx, cy, r, nextDangerStart, currentMaxAngle));
            }
            if (pathAttention) {
                pathAttention.setAttribute('d', describeArc(cx, cy, r, nextDangerStart, nextAttentionStart));
            }
            if (pathDanger) {
                pathDanger.setAttribute('d', describeArc(cx, cy, r, currentDA, nextDangerStart));
            }

            if (deg > currentMaxAngle && deg < 360) {
                const midPoint = currentMaxAngle + (360 - currentMaxAngle) / 2;
                deg = (deg < midPoint) ? currentMaxAngle : currentDA;
            }

            const clampedDeg = Math.max(currentDA, Math.min(currentMaxAngle, deg));
            BoomAngle = Number(clampedDeg.toFixed(0));
            updateSliderUI(clampedDeg);
            if (typeof MaxWeit === 'function') {
                MaxWeit();
            }
        };

        svg.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            isDragging = true;
            latestClientX = e.touches ? e.touches[0].clientX : e.clientX;
            latestClientY = e.touches ? e.touches[0].clientY : e.clientY;
            flushMove();
        });

        window.addEventListener('pointermove', (e) => {
            if (!isDragging) return;
            latestClientX = e.touches ? e.touches[0].clientX : e.clientX;
            latestClientY = e.touches ? e.touches[0].clientY : e.clientY;
            if (!rafId) {
                rafId = requestAnimationFrame(flushMove);
            }
        }, { passive: true });

        window.addEventListener('pointerup', () => {
            isDragging = false;
        });
    }

    updateSliderUI(parseFloat(mainSlider ? mainSlider.value : DA));
}


function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const btn = document.getElementById('toggle-sidebar-btn');
  const body = document.body;
  const BoomTrigger = document.getElementById('boom-trigger');
  
  if (!sidebar || !btn) return;

  // collapsed クラスの有無を切り替え
  const isCollapsed = sidebar.classList.toggle('collapsed');

  if (isCollapsed) {
    // 閉じた状態
    body.classList.remove('sidebar-open');
    btn.textContent = '▶クレーン';
    BoomTrigger.classList.remove('selected');
  } else {
    // 開いた状態
    BoomTrigger.classList.add('selected');
    body.classList.add('sidebar-open');
    btn.textContent = '◀クレーン';
  }
}




function updateSidebarHeight() {
// 要素の取得
const mainWorkspace = document.querySelector('.main-workspace');
const sidebar = document.querySelector('#sidebar'); // #sidebar で取得

if (mainWorkspace && sidebar) {
  // パディングを含めた表示上の高さを取得（px単位の数値）
  const height = mainWorkspace.clientHeight;

  // スタイルプロパティを使って高さを設定
  sidebar.style.height = `calc(${height}px)`;
}

}

updateSidebarHeight();

// ウィンドウリサイズ時にも実行
window.addEventListener('resize', updateSidebarHeight);





function updateDangerousAngleCache() {
  if (!J0Data || J0Data.length <= 2) return;

  // A列（2行目以降）を抽出して検索
  const targetArray = J0Data.slice(2).map(row => row[0]);
  
  // 条件を満たす最初のインデックスを取得して保持
  cachedLimitIndex = targetArray.findIndex(val => val > valForJadge);
}


// 段数（level）からボタン表示用ラベル（min / 1, 2... / MAX）を返す
function formatOutriggerLevelLabel(level) {
    const num = Number(level);
    const maxNum = Number(outriggerNumber) || 1;
    if (Number.isNaN(num)) return '';
    if (num >= maxNum) return 'MAX';
    if (num <= 1) return 'min';
    return String(num - 1);
}

// fl / fr / rl / rr の各ボタンに現在の張出幅ラベルを表示
function updateOutriggerBtnLabels() {
    const positions = ['fl', 'fr', 'rl', 'rr'];
    positions.forEach(pos => {
        const btn = document.querySelector(`.outrigger-btn[data-position="${pos}"]`);
        if (!btn) return;
        const level = outriggerStates ? outriggerStates[pos] : outriggerNumber;
        btn.textContent = formatOutriggerLevelLabel(level);
    });
}

function refreshAfterOutriggerChange() {
    const positions = ['fl', 'fr', 'rl', 'rr'];
    const levels = positions.map(pos => Number(outriggerStates[pos]) || 1);
    outriggerLength = levels;
    minFrontNumber = Math.min(levels[0], levels[1]);
    minRearNumber  = Math.min(levels[2], levels[3]);
    minRightNumber = Math.min(levels[1], levels[3]);
    minLeftNumber  = Math.min(levels[0], levels[2]);

    syncOutriggerOverviewSvg();
    syncRotationOutriggerOverlay();
    syncCabinRotationUI();
    syncSidebarOutriggerOverview();
    updateOutriggerBtnLabels();
    syncSliderToSelectedOutriggers();
    syncOutriggerMinLockUI();

    if (!isInitializing) {
        if (typeof CabinAngle === 'function') {
            CabinAngle(); // 内部で dengerAngle() と MaxWeit() が呼ばれる
        } else {
            dengerAngle();
            MaxWeit();
        }
        // 円弧スライダーの危険角度（赤・黄ゾーン）表示も更新
        if (typeof initArcSlider === 'function') {
            initArcSlider();
        }
    }

// 【追加】対象：refreshAfterOutriggerChange 内の syncFrontRearZoneSectors() 呼び出し直後
    if (typeof syncSideDangerSectors === 'function') {
        const fullFront = typeof isFullCircleFrontActive === 'function' ? isFullCircleFrontActive() : false;
        const frontHalf = fullFront ? 180 : Math.max(0, Number(FrontAngle) || 0);
        const rearHalf  = fullFront ? 0   : Math.max(0, Number(RearAngle) || 0);
        syncSideDangerSectors(frontHalf, rearHalf);
    }

    
}

// outriggerList などの change イベントリスナー内で実行
const outriggerSlider = document.getElementById('outrigger-slider');
if (outriggerSlider && !outriggerSlider.dataset.boundSync) {
    outriggerSlider.dataset.boundSync = '1';

    outriggerSlider.addEventListener('change', () => {
        outriggerSlider.blur();
    });
    outriggerSlider.addEventListener('input', () => {

        const targetPositions = selectedOutriggerPositions.size > 0
          ? Array.from(selectedOutriggerPositions)
          : ['fl', 'fr', 'rl', 'rr'];

        const minAllowed = getMinAllowedOutriggerLevel();
let selectedNum = Number(outriggerSlider.value);
if (selectedNum < minAllowed) {
    selectedNum = minAllowed;
    outriggerSlider.value = String(minAllowed);
}


        const maxNum = Math.max(2, Number(outriggerNumber) || 3);
        if (Number.isNaN(selectedNum) || selectedNum < 1 || selectedNum > maxNum) return;

        targetPositions.forEach(pos => {
            if (Object.prototype.hasOwnProperty.call(outriggerStates, pos)) {
                outriggerStates[pos] = selectedNum;
            }
        });

        refreshAfterOutriggerChange();
    });
}


const boomSlider = document.getElementById('boom-slider');
const lengthSlider = document.getElementById('boom-length-slider');


// スライダー値を安全に更新して input イベントを発火する共通関数
function changeBoomSliderValue(delta) {
    if (!boomSlider) return;

    const min = parseFloat(boomSlider.min) || 0;//仮
    const max = parseFloat(boomSlider.max) || 82;//仮
    let currentVal = parseFloat(boomSlider.value) || 0;
    
    // 値を更新（最小値〜最大値の範囲内に収める）
    let newVal = currentVal + delta;
    newVal = Math.min(max, Math.max(min, newVal));

    if (newVal !== currentVal) {
        boomSlider.value = newVal;
        // 連動する描画処理・計算を動かすために input イベントを発火
        boomSlider.dispatchEvent(new Event('input'));
    }


}


// スライダー値を安全に更新する共通関数
function changeLengthSliderValue(delta) {
    if (!lengthSlider) return;
    

    const min = parseFloat(lengthSlider.min) || 53;//仮
    const max = parseFloat(lengthSlider.max) || 240;//仮
    let currentVal = parseFloat(lengthSlider.value) || 0;
    
    // 値を最小値〜最大値の範囲内に収める
    let newVal = currentVal + delta;

    
    newVal = Math.min(max, Math.max(min, newVal));


    if (newVal !== currentVal) {
        lengthSlider.value = newVal;

        // updateLength 関数が定義されていれば直接呼び出し、無ければ input イベントを発火
        
            lengthSlider.dispatchEvent(new Event('input'));
        
    }



}




if(window){

// 1. マウスホイールでの操作
window.onwheel=(e) => {

   
    let step = 1;


     if (e.shiftKey) {
        step *= 5;
    }


     if (e.code != 'Space' && !pressedKeys.has(' ') && !pressedKeys.has('space')) {
    // ホイール上スクロール（deltaY < 0）で増加、下スクロールで減少
    if (e.deltaY < 0) {
        changeBoomSliderValue(step);
    } else if (e.deltaY > 0) {
        changeBoomSliderValue(-step);
    }
    }

    if (e.code === 'Space' || pressedKeys.has(' ') || pressedKeys.has('space')) {

        
         if (e.deltaY < 0) {
        changeJibSliderValue(-step*5);
    } else if (e.deltaY > 0) {
        changeJibSliderValue(step*5);
    }
    }


}, { passive: true };


    // 2. キーボード操作（↑ / ↓ / W / S）
window.onkeydown= (e) => {
    // 入力フォーム（input, textarea）にフォーカスがある時はスキップ
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        // 操作対象のスライダー自体にフォーカスがある場合を除く
        if (document.activeElement !== lengthSlider) {
            return;
        }
    }

 let step = 0.5;
    if (e.shiftKey || pressedKeys.has('shift')) {
        step *= 5;
    }


    if (e.code != 'Space' && !pressedKeys.has(' ') && !pressedKeys.has('space')) {
    // --- 上下操作（ブーム角度） ---
    if (pressedKeys.has('arrowup') || pressedKeys.has('w')) {
        e.preventDefault();
        changeBoomSliderValue(step);
    } else if (pressedKeys.has('arrowdown') || pressedKeys.has('s')) {
        e.preventDefault();
        changeBoomSliderValue(-step);
    }

    // --- 左右操作（ブーム長さ） ---
    if (pressedKeys.has('arrowleft') || pressedKeys.has('a')) {
        e.preventDefault();
        changeLengthSliderValue(-step);
    } else if (pressedKeys.has('arrowright') || pressedKeys.has('d')) {
        e.preventDefault();
        changeLengthSliderValue(step);
    }

    // --- 斜め操作 ---
    if (pressedKeys.has('e')) {
        e.preventDefault();
        changeLengthSliderValue(step);
        changeBoomSliderValue(step);
    } else if (pressedKeys.has('q')) {
        e.preventDefault();
        changeLengthSliderValue(-step);
        changeBoomSliderValue(step);
    } else if (pressedKeys.has('c')) {
        e.preventDefault();
        changeLengthSliderValue(step);
        changeBoomSliderValue(-step);
    } else if (pressedKeys.has('z')) {
        e.preventDefault();
        changeLengthSliderValue(-step);
        changeBoomSliderValue(-step);
    }

}

if (pressedKeys.has('x')) {
    e.preventDefault();
        // キーの長押し連打（e.repeat）でなく、ボタンが有効な場合のみ実行
        if (!e.repeat && SBB && !SBB.disabled) {
            SBB.click();
            SBB.blur();
        }
    }


if (e.code === 'Space' || pressedKeys.has(' ') || pressedKeys.has('space')) {
       
    



     // --- 上下操作（ジブ角度） ---
    if (pressedKeys.has('arrowup') || pressedKeys.has('w')) {
        e.preventDefault();
        changeJibSliderValue(-step);
    } else if (pressedKeys.has('arrowdown') || pressedKeys.has('s')) {
        e.preventDefault();
        changeJibSliderValue(step);
    }

    // --- 左右操作（ジブ長さ） ---
    if (pressedKeys.has('arrowleft') || pressedKeys.has('a')) {
        e.preventDefault();
        changeJibLengthSliderValue(-step);
    } else if (pressedKeys.has('arrowright') || pressedKeys.has('d')) {
        e.preventDefault();
        changeJibLengthSliderValue(step);
    }

    // --- 斜め操作 ---
    if (pressedKeys.has('e')) {
        e.preventDefault();
        changeJibSliderValue(step);
        changeBoomSliderValue(step);
    } else if (pressedKeys.has('q')) {
        e.preventDefault();
        changeJibSliderValue(-step);
        changeBoomSliderValue(step);
    } else if (pressedKeys.has('c')) {
        e.preventDefault();
        changeJibSliderValue(step);
        changeBoomSliderValue(-step);
    } else if (pressedKeys.has('z')) {
        e.preventDefault();
        changeJibSliderValue(-step);
        changeBoomSliderValue(-step);
    }
}

};


window.onclick = (e) => {
  const sidebar = document.getElementById('sidebar');
  const btn = document.getElementById('toggle-sidebar-btn');
  const body = document.body;
  const BoomTrigger = document.getElementById('boom-trigger');

  if (!sidebar || !btn) return;

  // サイドバーが開いているか判定（collapsedクラスが付いていない状態）
  const isOpen = !sidebar.classList.contains('collapsed');

  if (isOpen) {
    // クリックされた要素が「サイドバー内部」でも「開閉ボタン内部」でもない場合
    if (!sidebar.contains(e.target) && !btn.contains(e.target)) {
      sidebar.classList.add('collapsed');
      body.classList.remove('sidebar-open');
      BoomTrigger.classList.remove('selected');
      btn.textContent = '▶クレーン';
    }
  }
};



}




let isCtrlPressed = false; // Ctrlキーが押されているかを管理するフラグ

// キーが押されたとき（keydown）
window.addEventListener('keydown', (e) => {
    if (e.key === 'Control' || e.ctrlKey) {
        isCtrlPressed = true;
    }
});

// キーが離されたとき（keyup）★重要
window.addEventListener('keyup', (e) => {
    if (e.key === 'Control' || !e.ctrlKey) {
        isCtrlPressed = false;
    }
});

// フォーカスが外れた場合も念のためフラグをリセット
window.addEventListener('blur', () => {
    isCtrlPressed = false;
});

// ページ離脱時の判定
window.addEventListener('beforeunload', (e) => {
    // ★ Ctrlキーが押されている時だけ警告ダイアログを発火させる

    if (isCtrlPressed) {
        e.preventDefault();
        isCtrlPressed = false;
        return '';
    }


});




const pressedKeys = new Set();  // 現在押されているキーを保持するセット

// キーが押されたとき
window.addEventListener('keydown', (e) => {
    // 入力フォームにフォーカスがある時はスキップ
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        if (document.activeElement !== lengthSlider && document.activeElement !== boomSlider) {
            return;
        }
    }

    const key = e.key.toLowerCase();
    pressedKeys.add(key);



});


   
   
// キーが離されたとき
window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    pressedKeys.delete(key);
});





//昼夜切り替えボタン
const now = new Date();
const month  = now.getMonth() + 1;
const hours  = now.getHours();

let isDaytime = false;

const DayOrNightBtn = document.getElementById("dayORnight");

function DayOrNight(){


    if(timeBtn==false){

    if (month >= 6 && month <= 8) {
  // 夏場（6〜8月）：5時〜19時未満を昼とする
  isDaytime = (hours >= 5 && hours < 19);
} else if (month === 11 || month === 12 || month === 1) {
  // 冬場（11〜1月）：7時〜17時未満を昼とする
  isDaytime = (hours >= 7 && hours < 17);
} else {
  // 春・秋（2〜5月、9〜10月）：6時〜18時未満を昼とする
  isDaytime = (hours >= 6 && hours < 18);
}

timeBtn=true;
}

if (isDaytime) {
  DayOrNightBtn.classList.add("day-style");
  DayOrNightBtn.classList.remove("night-style");
} else {
  DayOrNightBtn.classList.add("night-style");
  DayOrNightBtn.classList.remove("day-style");
}

}

DayOrNightBtn?.addEventListener('click', () => {
    isDaytime = !isDaytime;
    DayOrNight();
});



// ジブ角度の操作が可能か判定（ジブ長が最短ステップ以上、かつ jibB === 1 のとき有効）
function isJibAngleEnabled() {
    const jibLenEl = document.getElementById('jib-length-slider');
    const currentLen = jibLenEl ? parseFloat(jibLenEl.value) : 0;
    const minStep = (typeof JibSteps !== 'undefined' && JibSteps.length > 0) ? JibSteps[0] : 0;
    return jibB === 1 && currentLen >= minStep && currentLen > 0;
}

// ジブ角度スライダーの見た目・操作可否を更新
function updateJibAngleLockState() {
    const enabled = isJibAngleEnabled();
    const svg = document.getElementById('jib-arc-slider-svg');
    const mainSlider = document.getElementById('jib-slider');
    const container = document.querySelector('.jib-arc-slider-container');

    if (mainSlider) {
        mainSlider.disabled = !enabled;
    }
    if (svg) {
        svg.style.pointerEvents = enabled ? 'auto' : 'none';
        svg.style.opacity = enabled ? '1' : '0.4';
        svg.style.cursor = enabled ? 'pointer' : 'not-allowed';
    }
    if (container) {
        container.classList.toggle('is-disabled', !enabled);
    }
}


// 円弧スライダーの初期化関数
function jibInitArcSlider() {

    if (jibIsInitializing) {
        return;
    }
  
    const svg = document.getElementById('jib-arc-slider-svg');
    const pathBg = document.getElementById('jib-arc-bg');
    const pathActive = document.getElementById('jib-arc-active');
    const pathActiveEdge = document.getElementById('jib-arc-active-edge');
    const handle = document.getElementById('jib-arc-handle');
    const textVal = document.getElementById('jib-arc-angle-text');
    const mainSlider = document.getElementById('jib-slider');

    if (!svg || !pathBg || !pathActive || !handle) return;

    const cx = 100, cy = 100, r = 70;

    let minJibAngle = mainSlider && mainSlider.min !== '' ? parseFloat(mainSlider.min) : 5;
    let maxJibAngle = mainSlider && mainSlider.max !== '' ? parseFloat(mainSlider.max) : 60;

    // 表示用の角度を反転するヘルパー（minJibAngle ⇄ maxJibAngle で数字を入れ替え）
    const toDisplayAngle = (angle) => (minJibAngle + maxJibAngle) - angle;

    pathBg.setAttribute('d', describeArc(cx, cy, r, minJibAngle, maxJibAngle));

    function updateSliderUI(angle) {
        // ★修正1: maxAngle ではなく maxJibAngle を使用し、下限も minJibAngle に統一
        const clampedAngle = Math.max(minJibAngle, Math.min(maxJibAngle, angle));

        const handlePos = polarToCartesian(cx, cy, r, clampedAngle);
        handle.setAttribute('cx', handlePos.x);
        handle.setAttribute('cy', handlePos.y);

        const shadowLine = document.getElementById('jib-arc-shadow-line');
        if (shadowLine) {
            shadowLine.setAttribute('d', describeArc(cx, cy, r, minJibAngle, clampedAngle));
        }

        if (pathActiveEdge) {
            pathActiveEdge.setAttribute('d', describeArc(cx, cy, r, minJibAngle, clampedAngle));
        }

        pathActive.setAttribute('d', describeArc(cx, cy, r, minJibAngle, clampedAngle));

        // 表示用の数字だけを入れ替えて反映
        const displayAngle = toDisplayAngle(clampedAngle);
        if (textVal) textVal.textContent = displayAngle.toFixed(0);

        if (mainSlider && Math.abs(parseFloat(mainSlider.value) - displayAngle) > 0.01) {
            mainSlider.value = displayAngle;
            mainSlider.dispatchEvent(new Event('input'));
        }
    }

   if (!svg.dataset.jibArcSliderBound) {
        svg.dataset.jibArcSliderBound = '1';
        let isDragging = false;
        let rafId = null;
        let latestClientX = 0;
        let latestClientY = 0;

        const flushMove = () => {
            rafId = null;
            if (!isDragging || !isJibAngleEnabled()) return;

            const pt = svg.createSVGPoint();
            pt.x = latestClientX;
            pt.y = latestClientY;

            const ctm = svg.getScreenCTM();
            if (!ctm) return;

            const svgPt = pt.matrixTransform(ctm.inverse());
            const dx = svgPt.x - cx;
            const dy = svgPt.y - cy;

            let rad = Math.atan2(-dy, dx);
            let deg = rad * (180 / Math.PI);
            if (deg < 0) deg += 360;

            if (deg > maxJibAngle && deg < 360) {
                const midPoint = maxJibAngle + (360 - maxJibAngle) / 2;
                deg = (deg < midPoint) ? maxJibAngle : minJibAngle;
            }

            deg = Math.max(minJibAngle, Math.min(maxJibAngle, deg));
            updateSliderUI(deg);
        };

        svg.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            isDragging = true;
            latestClientX = e.touches ? e.touches[0].clientX : e.clientX;
            latestClientY = e.touches ? e.touches[0].clientY : e.clientY;
            flushMove();
        });

        window.addEventListener('pointermove', (e) => {
            if (!isDragging) return;
            latestClientX = e.touches ? e.touches[0].clientX : e.clientX;
            latestClientY = e.touches ? e.touches[0].clientY : e.clientY;
            if (!rafId) {
                rafId = requestAnimationFrame(flushMove);
            }
        }, { passive: true });

        window.addEventListener('pointerup', () => {
            isDragging = false;
        });
    }

    const initialValue = mainSlider ? parseFloat(mainSlider.value) : minJibAngle;
    updateSliderUI(toDisplayAngle(initialValue));
    updateJibAngleLockState();
}







const jibSlider = document.getElementById('jib-slider');
const jiblengthSlider = document.getElementById('jib-length-slider');


// スライダー値を安全に更新して input イベントを発火する共通関数
function changeJibSliderValue(delta) {
    if (!isJibAngleEnabled()) return; // ★ジブ長0の時は操作不可
    if (!jibSlider) return;

    const min = parseFloat(jibSlider.min) || 5;//仮
    const max = parseFloat(jibSlider.max) || 60;//仮
    let currentVal = parseFloat(jibSlider.value) || 0;
    
    // 値を更新（最小値〜最大値の範囲内に収める）
    let newVal = currentVal + delta;
    newVal = Math.min(max, Math.max(min, newVal));

    if (newVal !== currentVal) {
        jibSlider.value = newVal;
        // 連動する描画処理・計算を動かすために input イベントを発火
        jibSlider.dispatchEvent(new Event('input'));
    }




}

let changeVal=0;
let jibnewVal=0;

// スライダー値を安全に更新する共通関数
function changeJibLengthSliderValue(delta) {//ここ
    if (!jiblengthSlider) return;
    

   

    const min = parseFloat(jiblengthSlider.min) || 36;//仮
    const max = parseFloat(jiblengthSlider.max) || 56;//仮
    let currentVal = parseFloat(jiblengthSlider.value) || 0;
    
    // 値を最小値〜最大値の範囲内に収める
    jibnewVal = currentVal + delta;
    




    const nearestIdx = JibSteps.reduce((bestIdx, curr, i) => 
        Math.abs(curr - jiblengthSlider.value) < Math.abs(JibSteps[bestIdx] - jiblengthSlider.value) ? i : bestIdx, 0
    );




    if(SL==1){

        if(jiblengthSlider.value>=JibSteps[0]){
            jibnewVal = Math.min(max, Math.max(min, jibnewVal));

        }else if(delta>0){
            jibnewVal=JibSteps[0];

        }
    }else{
          

        if(jiblengthSlider.value<JibSteps[0]){
            if(delta>0){
                jibnewVal=JibSteps[0];
            }else{
                return;
            }
        }else{
            if(delta<0){
                if(jiblengthSlider.value>JibSteps[0]){
                jibnewVal=JibSteps[nearestIdx-1];

                }else{
                    changeVal=1;
                }
            }else if(nearestIdx+1<JibSteps.length){
                 jibnewVal=JibSteps[nearestIdx+1];

            }
        }

    }
    


    if (jibnewVal !== currentVal) {
        jiblengthSlider.value = jibnewVal;      
        jiblengthSlider.dispatchEvent(new Event('input'));
        changeVal=0;
    }



}





// 2枚目（旋回角度）のSVG・数値・スライダーを同期
function syncCabinRotationUI() {
    const cabinSliderEl = document.getElementById('cabin-slider');
    const rawAngle = cabinSliderEl ? parseFloat(cabinSliderEl.value) : Number(cabinAngle || 0);
    const angle = Number.isNaN(rawAngle) ? 0 : ((rawAngle % 360) + 360) % 360;

    const popupRange = document.getElementById('cabin-popup-range');
    const degText = document.getElementById('cabin-popup-deg');
    const sectorText = document.getElementById('cabin-popup-sector');
    const boomPointer = document.getElementById('cabin-boom-pointer');
    const tipDot = document.getElementById('cabin-boom-tip');

    if (popupRange && Math.abs(parseFloat(popupRange.value) - angle) > 0.01) {
        popupRange.value = angle;
    }

    const zone = getZoneType(angle, FrontAngle, RearAngle);

    if (degText) {
        degText.textContent = '';
        degText.style.display = 'none';
    }
    if (sectorText) {
        const sectorLabel = getCabinSectorLabel(angle);
        sectorText.textContent = `${sectorLabel}\u3000${angle.toFixed(0)}°`;
    }

    // 0°を上（12時方向）とし、時計回りに回転（SVG座標系：上=(0,-r), 右=(r,0)）
    const rad = (angle * Math.PI) / 180;
    const cx = 90, cy = 90, r = 64;
    const tipX = cx + r * Math.sin(rad);
    const tipY = cy - r * Math.cos(rad);
    const tailX = cx - 18 * Math.sin(rad);
    const tailY = cy + 18 * Math.cos(rad);

    if (boomPointer) {
        boomPointer.setAttribute('x1', tailX);
        boomPointer.setAttribute('y1', tailY);
        boomPointer.setAttribute('x2', tipX);
        boomPointer.setAttribute('y2', tipY);
    }
    if (tipDot) {
        tipDot.setAttribute('cx', tipX);
        tipDot.setAttribute('cy', tipY);
    }


    const rotSvgEl = document.getElementById('cabin-rotation-svg');
    if (rotSvgEl) {
        if (boomPointer && boomPointer.parentNode === rotSvgEl) {
            rotSvgEl.appendChild(boomPointer);
        }
        if (tipDot && tipDot.parentNode === rotSvgEl) {
            rotSvgEl.appendChild(tipDot);
        }
    }


    // 2枚目SVG内のアウトリガー4本を更新
    const rotSvg = document.getElementById('cabin-rotation-svg');
    if (rotSvg) {
        const corners = [
            { key: 'fl', dx: -1, dy: -1 },
            { key: 'fr', dx:  1, dy: -1 },
            { key: 'rl', dx: -1, dy:  1 },
            { key: 'rr', dx:  1, dy:  1 }
        ];
        const baseX = 15, baseY = 20;
        const spanX = 36, spanY = 30;

        corners.forEach(c => {
            const level = outriggerStates ? outriggerStates[c.key] : 1;
            const ratio = getOutriggerRatio(level);
            const x1 = cx + c.dx * baseX;
            const y1 = cy + c.dy * baseY;
            const x2 = x1 + c.dx * spanX * ratio;
            const y2 = y1 + c.dy * spanY * ratio;
            

            const beam = rotSvg.querySelector(`[data-cabin-outrigger="${c.key}"]`);
            const foot = rotSvg.querySelector(`[data-cabin-foot="${c.key}"]`);
            if (beam) {
                beam.setAttribute('x1', x1);
                beam.setAttribute('y1', y1);
                beam.setAttribute('x2', x2);
                beam.setAttribute('y2', y2);
            }
            if (foot) {
                foot.setAttribute('cx', x2);
                foot.setAttribute('cy', y2);
            }
        });
    }

    const overlayPointer = document.getElementById('overlay-cabin-boom-pointer');
    const overlayTip = document.getElementById('overlay-cabin-boom-tip');
    const overlayDeg = document.getElementById('outrigger-overlay-deg');

    if (overlayPointer) {
        overlayPointer.setAttribute('x1', tailX);
        overlayPointer.setAttribute('y1', tailY);
        overlayPointer.setAttribute('x2', tipX);
        overlayPointer.setAttribute('y2', tipY);
    }
    if (overlayTip) {
        overlayTip.setAttribute('cx', tipX);
        overlayTip.setAttribute('cy', tipY);
    }
    if (overlayDeg) {
        overlayDeg.textContent = `${angle.toFixed(0)}°`;
    }

    if (typeof syncRotationOutriggerOverlay === 'function') {
        syncRotationOutriggerOverlay();
    }
}

// 旋回角度を更新して既存処理（CabinAngle）へ反映
function setCabinAngleValue(nextDeg) {
    const clamped = ((Number(nextDeg) % 360) + 360) % 360;
    cabinAngle = clamped;

    const cabinSliderEl = document.getElementById('cabin-slider');
    if (cabinSliderEl) {
        cabinSliderEl.value = clamped;
        cabinSliderEl.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (typeof CabinAngle === 'function') {
        CabinAngle();
        syncCabinRotationUI();
        syncSidebarOutriggerOverview();
    }
}

// #outrigger-dialog 内に疑似2ページ（1: 張出設定 / 2: 旋回角度）を構築
function initOutriggerPagedDialog() {
    const dialog = document.getElementById('outrigger-dialog');
    if (!dialog || dialog.dataset.pagedInitialized === '1') return;

    const body = dialog.querySelector('.popup-body') || dialog;
    const existingChildren = Array.from(body.children);
    if (existingChildren.length === 0) return;

    // 1枚目コンテナを作成し、既存のアウトリガー設定要素を移動
    const page1 = document.createElement('div');
    page1.id = 'outrigger-page-1';
    page1.className = 'outrigger-page active';
    existingChildren.forEach(el => page1.appendChild(el));

    const overviewBox = document.createElement('div');
    overviewBox.className = 'outrigger-overview-wrap';
    overviewBox.innerHTML = `
        <div class="cabin-stage-wrap outrigger-overview-stage">
            <button type="button" class="outrigger-side-btn side-top" data-side="top" aria-label="前側2本を選択">前</button>
            <button type="button" class="outrigger-side-btn side-bottom" data-side="bottom" aria-label="後側2本を選択">後</button>
            <button type="button" class="outrigger-side-btn side-left" data-side="left" aria-label="左側2本を選択">左</button>
            <button type="button" class="outrigger-side-btn side-right" data-side="right" aria-label="右側2本を選択">右</button>

            <svg id="outrigger-overview-svg" class="cabin-rotation-svg" viewBox="0 0 180 180" aria-label="アウトリガー張出図">
                <circle cx="90" cy="90" r="64" fill="#181c20" stroke="#4a5562" stroke-width="2" />
                <line x1="90" y1="18" x2="90" y2="30" stroke="#8895a5" stroke-width="2" />
                <line x1="162" y1="90" x2="150" y2="90" stroke="#8895a5" stroke-width="2" />
                <line x1="90" y1="162" x2="90" y2="150" stroke="#8895a5" stroke-width="2" />
                <line x1="18" y1="90" x2="30" y2="90" stroke="#8895a5" stroke-width="2" />

                <!-- ★車体（ALL）を先に書くことで、最小時にアウトリガーが上側に表示され選択できる -->
                <g id="outrigger-vehicle-all-trigger" class="outrigger-vehicle-hit" aria-label="全アウトリガー選択">
                    <rect id="outrigger-overview-body" x="74" y="62" width="32" height="56" rx="6" fill="#2b3138" stroke="#8895a5" stroke-width="1.5" />
                    <text id="outrigger-overview-all-label" x="90" y="93" fill="#cfd6dd" font-size="9" font-weight="bold" text-anchor="middle">ALL</text>
                </g>

                <g class="outrigger-hit-target" data-overview-group="fl" data-pos="fl">
                    <line data-overview-arm="fl" x1="76" y1="70" x2="46" y2="70" stroke="#e67e22" stroke-width="4" stroke-linecap="round" />
                    <rect data-overview-pad="fl" x="40" y="64" width="12" height="12" rx="2" fill="#e67e22" />
                    <text data-overview-label="fl" x="34" y="73" fill="#fff" font-size="10" font-weight="bold" text-anchor="end">FL</text>
                </g>

                <g class="outrigger-hit-target" data-overview-group="fr" data-pos="fr">
                    <line data-overview-arm="fr" x1="104" y1="70" x2="134" y2="70" stroke="#2ecc71" stroke-width="4" stroke-linecap="round" />
                    <rect data-overview-pad="fr" x="128" y="64" width="12" height="12" rx="2" fill="#2ecc71" />
                    <text data-overview-label="fr" x="146" y="73" fill="#fff" font-size="10" font-weight="bold" text-anchor="start">FR</text>
                </g>

                <g class="outrigger-hit-target" data-overview-group="rl" data-pos="rl">
                    <line data-overview-arm="rl" x1="76" y1="110" x2="46" y2="110" stroke="#e67e22" stroke-width="4" stroke-linecap="round" />
                    <rect data-overview-pad="rl" x="40" y="104" width="12" height="12" rx="2" fill="#e67e22" />
                    <text data-overview-label="rl" x="34" y="113" fill="#fff" font-size="10" font-weight="bold" text-anchor="end">RL</text>
                </g>

                <g class="outrigger-hit-target" data-overview-group="rr" data-pos="rr">
                    <line data-overview-arm="rr" x1="104" y1="110" x2="134" y2="110" stroke="#2ecc71" stroke-width="4" stroke-linecap="round" />
                    <rect data-overview-pad="rr" x="128" y="104" width="12" height="12" rx="2" fill="#2ecc71" />
                    <text data-overview-label="rr" x="146" y="113" fill="#fff" font-size="10" font-weight="bold" text-anchor="start">RR</text>
                </g>
            </svg>

            <!-- 2枚目（旋回角度）を透過して重ねるレイヤー -->
            <div class="outrigger-rotation-overlay" aria-hidden="true">
                <svg class="cabin-rotation-svg" viewBox="0 0 180 180">
                    <line id="overlay-cabin-boom-pointer" x1="90" y1="108" x2="90" y2="26" stroke="#f39c12" stroke-width="4" stroke-linecap="round" />
                    <circle id="overlay-cabin-boom-tip" cx="90" cy="26" r="6" fill="#fff" stroke="#f39c12" stroke-width="2.5" />
                </svg>
                <span id="outrigger-overlay-deg" class="outrigger-overlay-badge">0°</span>
            </div>
        </div>
    `;

    page1.insertBefore(overviewBox, page1.firstChild);

    // 2枚目コンテナ（旋回角度の描画＆操作）を作成
    const page2 = document.createElement('div');
    page2.id = 'outrigger-page-2';
    page2.className = 'outrigger-page';
   page2.innerHTML = `
        <div class="cabin-rotation-view">
            <div class="cabin-stage-wrap">
                <svg id="cabin-rotation-svg" class="cabin-rotation-svg" viewBox="0 0 180 180" aria-label="旋回角度インジケータ">
                    <!-- 外周リング・方位目盛り（0°上, 90°右, 180°下, 270°左） -->
                    <circle cx="90" cy="90" r="64" fill="#181c20" stroke="#4a5562" stroke-width="2" />
                    <line x1="90" y1="18" x2="90" y2="30" stroke="#8895a5" stroke-width="2" />
                    <line x1="162" y1="90" x2="150" y2="90" stroke="#8895a5" stroke-width="2" />
                    <line x1="90" y1="162" x2="90" y2="150" stroke="#8895a5" stroke-width="2" />
                    <line x1="18" y1="90" x2="30" y2="90" stroke="#8895a5" stroke-width="2" />

                    <text x="90" y="13" fill="#cfd6dd" font-size="10" text-anchor="middle">0°</text>
                    <text x="174" y="93" fill="#9aa6b2" font-size="10" text-anchor="end">90°</text>
                    <text x="90" y="176" fill="#9aa6b2" font-size="10" text-anchor="middle">180°</text>
                    <text x="6" y="93" fill="#9aa6b2" font-size="10" text-anchor="start">270°</text>

                    <!-- 車体（旋回台座）イメージ -->
                    <rect x="76" y="64" width="28" height="52" rx="5" fill="#2b3138" stroke="#8895a5" stroke-width="1.5" />
                    <circle cx="90" cy="90" r="6" fill="#cfd6dd" />

                    <!-- アウトリガー（車体より前面・旋回針より背面） -->
                    <g id="cabin-outrigger-layer">
                        <line data-overlay-arm="fl" x1="76" y1="70" x2="46" y2="70" stroke="#e67e22" stroke-width="3.5" stroke-linecap="round" />
                        <rect data-overlay-pad="fl" x="41" y="65" width="10" height="10" rx="2" fill="#e67e22" />

                        <line data-overlay-arm="fr" x1="104" y1="70" x2="134" y2="70" stroke="#2ecc71" stroke-width="3.5" stroke-linecap="round" />
                        <rect data-overlay-pad="fr" x="129" y="65" width="10" height="10" rx="2" fill="#2ecc71" />

                        <line data-overlay-arm="rl" x1="76" y1="110" x2="46" y2="110" stroke="#e67e22" stroke-width="3.5" stroke-linecap="round" />
                        <rect data-overlay-pad="rl" x="41" y="105" width="10" height="10" rx="2" fill="#e67e22" />

                        <line data-overlay-arm="rr" x1="104" y1="110" x2="134" y2="110" stroke="#2ecc71" stroke-width="3.5" stroke-linecap="round" />
                        <rect data-overlay-pad="rr" x="129" y="105" width="10" height="10" rx="2" fill="#2ecc71" />
                    </g>

                    <!-- 旋回方向（ブーム/上部旋回体）ライン＆先端マーカー（最前面） -->
                    <line id="cabin-boom-pointer" x1="90" y1="108" x2="90" y2="26" stroke="#f39c12" stroke-width="4" stroke-linecap="round" />
                    <circle id="cabin-boom-tip" cx="90" cy="26" r="6" fill="#fff" stroke="#f39c12" stroke-width="2.5" />
                </svg>
            </div>

            <div class="cabin-angle-readout">
                <span id="cabin-popup-deg" class="cabin-angle-deg">0°</span>
                <span id="cabin-popup-sector" class="cabin-angle-sector">前方</span>
            </div>
        </div>
    `;

    // 疑似ページ切替タブバー（1枚目 / 2枚目）
    const tabBar = document.createElement('div');
    tabBar.className = 'outrigger-page-tabs';
    tabBar.innerHTML = `
        <button type="button" class="outrigger-page-tab-btn active" data-page="1">張出設定</button>
        <button type="button" class="outrigger-page-tab-btn" data-page="2">旋回角度</button>
    `;

    body.innerHTML = '';
    body.appendChild(tabBar);
    body.appendChild(page1);
    body.appendChild(page2);

    const switchPage = (pageNum) => {
        const prevPage = page1.classList.contains('active') ? 1 : 2;
        if (prevPage === 1 && pageNum !== 1) {
            clearOutriggerSelection();
        }

        tabBar.querySelectorAll('.outrigger-page-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.page === String(pageNum));
        });
        page1.classList.toggle('active', pageNum === 1);
        page2.classList.toggle('active', pageNum === 2);
        if (pageNum === 2) {
            syncRotationOutriggerOverlay();
            syncCabinRotationUI();
        }
    };

    tabBar.querySelectorAll('.outrigger-page-tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            switchPage(Number(btn.dataset.page));
        });
    });

    // 2枚目：レンジスライダー操作
    const popupRange = page2.querySelector('#cabin-popup-range');
    popupRange?.addEventListener('input', (e) => {
        setCabinAngleValue(parseFloat(e.target.value));
    });

    // 2枚目：円形SVGのクリック・ドラッグで旋回角度を指定（0°＝上、時計回り）
    const rotSvg = page2.querySelector('#cabin-rotation-svg');
    let isRotDragging = false;

    const updateAngleFromPointer = (ev) => {
        if (!rotSvg) return;
        const pt = rotSvg.createSVGPoint();
        pt.x = ev.clientX;
        pt.y = ev.clientY;
        const ctm = rotSvg.getScreenCTM();
        if (!ctm) return;
        const svgPt = pt.matrixTransform(ctm.inverse());

        const dx = svgPt.x - 90;
        const dy = svgPt.y - 90;
        // 上（0,-1）を0°とし、時計回りに0..360°へ変換
        let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
        if (deg < 0) deg += 360;
        setCabinAngleValue(Math.round(deg));
    };

    rotSvg?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        isRotDragging = true;
        rotSvg.setPointerCapture(e.pointerId);
        updateAngleFromPointer(e);
    });

    rotSvg?.addEventListener('pointermove', (e) => {
        if (!isRotDragging) return;
        updateAngleFromPointer(e);
    });

    const stopRotDrag = (e) => {
        if (!isRotDragging) return;
        isRotDragging = false;
        try {
            rotSvg?.releasePointerCapture(e.pointerId);
        } catch (_) {}
    };

    rotSvg?.addEventListener('pointerup', stopRotDrag);
    rotSvg?.addEventListener('pointercancel', stopRotDrag);

    dialog.dataset.pagedInitialized = '1';
    syncAllOutriggerVisuals();

    const overviewSvg = page1.querySelector('#outrigger-overview-svg');
    overviewSvg?.querySelectorAll('.outrigger-hit-target[data-pos]').forEach(grp => {
        grp.style.pointerEvents = 'all';
        grp.style.cursor = 'pointer';
        grp.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleOutriggerSelection(grp.dataset.pos);
        });
    });

    const allTrigger = page1.querySelector('#outrigger-vehicle-all-trigger');
    if (allTrigger) {
        allTrigger.style.pointerEvents = 'all';
        allTrigger.style.cursor = 'pointer';
        allTrigger.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleAllOutriggersSelection();
        });
    }

    const sidePairs = {
        top:    ['fl', 'fr'],
        bottom: ['rl', 'rr'],
        left:   ['fl', 'rl'],
        right:  ['fr', 'rr']
    };

    overviewBox.querySelectorAll('.outrigger-side-btn[data-side]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const keys = sidePairs[btn.dataset.side];
            if (keys) {
                toggleOutriggerPairSelection(keys);
            }
        });
    });

    syncOutriggerPairButtonsState();

   
}

// DOMContentLoaded 後に疑似2ページを初期化
document.addEventListener('DOMContentLoaded', () => {
    initOutriggerPagedDialog();
});

// 旋回時の車体幅スイッチング＆タイヤ背面描画の基準値を保持
let carrierBase = null;

function captureCarrierBase() {
    const ptEl = document.getElementById('power-train-rear');
    const tireGroup = document.querySelector('.Tire');
    const tireCircles = Array.from(document.querySelectorAll('.Tire circle'));
    const rearTireEl = document.getElementById('rear-tire');
    const frontTireEl = document.getElementById('front-tire');
    if (!ptEl) {
        throw new Error('[DOM_ERROR] #power-train-rear が見つかりません。');
    }

    const spec = getPowerTrainSpecMm();
    const scaleDivisor = 100; // mm -> チャート描画単位

    const lengthWidth = spec.longitudinalMm / scaleDivisor; // L2 + L3
    const shortWidth  = spec.b2Mm / scaleDivisor;           // 0°/180°帯: 製品情報 B2
    const height      = spec.heightMm / scaleDivisor;         // 90°帯等と共通の高さ

    const bbox = ptEl.getBBox();
    const firstTire = tireCircles[0];
    if (!firstTire) {
        throw new Error('[DOM_ERROR] .Tire circle が見つかりません。');
    }

    const tireR = requireFiniteNumber(firstTire.getAttribute('r'), 'タイヤ半径 r');
    const tireCyAttr = requireFiniteNumber(firstTire.getAttribute('cy'), 'タイヤ中心 cy');

    let axleY = tireCyAttr;
    if (tireGroup && typeof tireGroup.getBBox === 'function') {
        const tBox = tireGroup.getBBox();
        if (tBox && Number.isFinite(tBox.y) && Number.isFinite(tBox.height) && (tBox.width > 0 || tBox.height > 0)) {
            axleY = tBox.y + tBox.height / 2;
        }
    }

    // L2 が前側基準となるよう、90°帯の中心オフセットを算出
    const frontOffset = spec.l2Mm / scaleDivisor;
    const sideCenterX = (lengthWidth / 2) - frontOffset;

    const defaultCxList = [DDData[13][20]/100, DDData[7][20]/100];
    const baseTireCxList = tireCircles.map((circle, idx) => {
        if (circle === rearTireEl) return DDData[13][20]/100;
        if (circle === frontTireEl) return DDData[7][20]/100;
        if (defaultCxList[idx] !== undefined) return defaultCxList[idx];
        return requireFiniteNumber(circle.getAttribute('cx'), `タイヤ[${idx}] cx`);
    });

    carrierBase = {
        x: bbox.x,
        y: -height,
        lengthWidth,
        shortWidth,
        height,
        sideCenterX,
        reversedSideCenterX: -sideCenterX,
        frontRearCenterX: 0,
        centerY: -height / 2,
        axleY,
        tireR,
        tireCy: axleY,
        tireWidth: Math.max(3, tireR * 0.8),
        tireHeight: Math.max(4, tireR * 1.6),
        trackOffsetX: shortWidth * 0.45,
        baseTireCxList
    };
}



function updateCarrierTurnProjection(angleDeg) {
    if (!carrierBase) captureCarrierBase();
    if (!carrierBase) return;

    const ptEl = document.getElementById('power-train-rear');
    const tireGroup = document.querySelector('.Tire');
    if (!ptEl || !tireGroup) return;

    const normAngle = (((Number(angleDeg) || 0) % 360) + 360) % 360;
    const rad = (normAngle * Math.PI) / 180;
    const isFrontRearView = Math.abs(Math.sin(rad)) > 0.7; // 90° / 270° 付近
    const isReversed = normAngle >= 135 && normAngle <= 225;

    const isFront0Band  = normAngle < 45 || normAngle > 315;
    const isSide90Band  = normAngle >= 45  && normAngle <= 135;
    const isRear180Band = normAngle > 135 && normAngle < 225;
    const isSide270Band = normAngle >= 225 && normAngle <= 315;

    // 1. パワートレインのX位置・幅の設定
    const activeSideCenterX = isReversed
        ? carrierBase.reversedSideCenterX
        : carrierBase.sideCenterX;

    const targetWidth = isFrontRearView ? carrierBase.shortWidth : carrierBase.lengthWidth;


    const targetCenterX = isFrontRearView ? carrierBase.frontRearCenterX : activeSideCenterX;
    //const targetX = (isSide90Band||isSide270Band) ? targetCenterX - targetWidth / 2:isFront0Band?-rawRearX/100:-rawFrontX/100;

    const targetX = (isSide90Band || isSide270Band)
        ? targetCenterX - targetWidth / 2
        : (isFront0Band ? (DDData[2][4] / 100) : (-rawFrontX / 100));
        

    ptEl.setAttribute('x', targetX);
    ptEl.setAttribute('width', targetWidth);

    // 2. 側面タイヤ（.Tire circle）のX座標更新
    const sideCircles = Array.from(tireGroup.querySelectorAll('circle'));
    sideCircles.forEach((circle, idx) => {
        const origCx = carrierBase.baseTireCxList?.[idx] ?? (parseFloat(circle.getAttribute('cx')) || 0);
        const nextCx = isReversed ? -origCx : origCx;
        circle.setAttribute('cx', nextCx);
    });

    // 3. 90° / 270° 帯の背面タイヤ描画（車体幅 targetWidth 内に収める）
    const svgNS = 'http://www.w3.org/2000/svg';
    let backTiresGroup = document.getElementById('front-rear-back-tires');
    if (!backTiresGroup) {
        backTiresGroup = document.createElementNS(svgNS, 'g');
        backTiresGroup.setAttribute('id', 'front-rear-back-tires');

        ['left', 'right'].forEach(side => {
            const rect = document.createElementNS(svgNS, 'rect');
            rect.setAttribute('id', `back-tire-${side}`);
            rect.setAttribute('fill', '#111');
            backTiresGroup.appendChild(rect);
        });
    }

    if (ptEl.parentNode && backTiresGroup.nextSibling !== ptEl) {
        ptEl.parentNode.insertBefore(backTiresGroup, ptEl);
    }

    if (!isFrontRearView) {
        backTiresGroup.style.display = 'none';
        sideCircles.forEach(c => {
            c.style.display = '';
        });
        return;
    }

    sideCircles.forEach(c => {
        c.style.display = 'none';
    });
    backTiresGroup.style.display = '';

    const ptY = parseFloat(ptEl.getAttribute('y')) || carrierBase.y;
    const ptHeight = parseFloat(ptEl.getAttribute('height')) || carrierBase.height;
    const bodyBottomY = ptY + ptHeight;



    // 車体幅の左右端から内側へ収めるための最大タイヤ幅とオフセット
    const maxSingleTireW = Math.max(1.2, targetWidth * 0.28);
    const w = Math.min(carrierBase.tireWidth, maxSingleTireW);
    const maxOffset = Math.max(0, targetWidth / 2 - w / 2 - 0.15);
    const offsetX = Math.min(carrierBase.trackOffsetX, maxOffset);

    // 車体下端（bodyBottomY）を基準に高さを抑えて収める
    const h = carrierBase.tireHeight;
    const y = bodyBottomY - h * 0.55;
    const trackSign = isReversed ? -1 : 1;

    const leftRect = document.getElementById('back-tire-left');
    const rightRect = document.getElementById('back-tire-right');



    if (leftRect) {
        leftRect.setAttribute('x', targetCenterX - trackSign * offsetX - w / 2);
        leftRect.setAttribute('y', -DDData[2][20]/100);
        leftRect.setAttribute('width', w);
        leftRect.setAttribute('height', h);
    }
    if (rightRect) {
        rightRect.setAttribute('x', targetCenterX + trackSign * offsetX - w / 2);
        rightRect.setAttribute('y', -DDData[2][20]/100);
        rightRect.setAttribute('width', w);
        rightRect.setAttribute('height', h);
    }
}

function syncBodyGroundTransform(groundY) {
    const bodyEl = document.getElementById('body');
    if (!bodyEl || !Number.isFinite(groundY)) return;
    bodyEl.setAttribute('transform', `translate(0, ${groundY})`);
}

function syncRightSideOrderByTurn(angleDeg) {
    const body = document.getElementById('body');
    const rearRight = document.getElementById('outriggers-rear-right');
    const frontRight = document.getElementById('outriggers-front-right');
    const rearLeft = document.getElementById('outriggers-rear-left');
    const frontLeft = document.getElementById('outriggers-front-left');
    const tireGroup = document.querySelector('.Tire');
    const backTiresGroup = document.getElementById('front-rear-back-tires');
    const powerTrain = document.getElementById('power-train-rear');
    if (!body || !rearRight || !frontRight || !tireGroup || !powerTrain) return;

    const { normAngle, isSide90Band, isSide270Band, isFront0Band, isRear180Band } = getTurnBand(angleDeg);

    const moveBeforePowerTrain = (el) => {
        if (!el || el === powerTrain) return;
        const targetParent = powerTrain.parentNode;
        if (!targetParent) return;
        if (el.parentNode !== targetParent) {
            targetParent.appendChild(el);
        }
        targetParent.insertBefore(el, powerTrain);
    };

    const moveAfterEl = (el, anchor) => {
        if (!el || !anchor || el === anchor) return;
        const parent = anchor.parentNode;
        if (!parent) return;
        if (el.parentNode !== parent) parent.appendChild(el);
        parent.insertBefore(el, anchor.nextSibling);
    };

    const moveAllOutriggersBeforePowerTrain = () => {
        [rearRight, rearLeft, frontRight, frontLeft].forEach(moveBeforePowerTrain);
        if (tireGroup.parentNode === powerTrain.parentNode) {
            powerTrain.parentNode.insertBefore(tireGroup, powerTrain);
        }
        if (backTiresGroup && backTiresGroup.parentNode === powerTrain.parentNode) {
            powerTrain.parentNode.insertBefore(backTiresGroup, powerTrain);
        }
    };

    if (isSide270Band) {
        moveAllOutriggersBeforePowerTrain();
    } else if (isSide90Band) {
        moveAllOutriggersBeforePowerTrain();
    } else if (isFront0Band) {
        // 0°帯：オレンジ（左）を最背面、緑（右）を車体・キャビンより手前へ
        if (rearLeft)  body.insertBefore(rearLeft, body.firstChild);
        if (frontLeft) body.insertBefore(frontLeft, rearLeft ? rearLeft.nextSibling : body.firstChild);

        // ★ タイヤをパワートレインより上（#Cabin より下）へ移動
        moveAfterEl(tireGroup, powerTrain);
        if (backTiresGroup && backTiresGroup.parentNode === body) {
            body.insertBefore(backTiresGroup, powerTrain);
        }

        const cabinEl = document.getElementById('Cabin') || powerTrain;
        moveAfterEl(rearRight, cabinEl);
        moveAfterEl(frontRight, rearRight || cabinEl);
    } else if (isRear180Band) {
        // 180°帯：緑（右）を最背面、オレンジ（左）を車体・キャビンより手前へ
        if (rearRight)  body.insertBefore(rearRight, body.firstChild);
        if (frontRight) body.insertBefore(frontRight, rearRight ? rearRight.nextSibling : body.firstChild);

        // ★ タイヤをパワートレインより上（#Cabin より下）へ移動
        moveAfterEl(tireGroup, powerTrain);
        if (backTiresGroup && backTiresGroup.parentNode === body) {
            body.insertBefore(backTiresGroup, powerTrain);
        }

        const cabinEl = document.getElementById('Cabin') || powerTrain;
        moveAfterEl(rearLeft, cabinEl);
        moveAfterEl(frontLeft, rearLeft || cabinEl);
    }else {
        body.insertBefore(rearRight, powerTrain);
        body.insertBefore(tireGroup, powerTrain);
        if (backTiresGroup && backTiresGroup.parentNode === body) {
            body.insertBefore(backTiresGroup, powerTrain);
        }
        body.insertBefore(frontRight, powerTrain);
    }
}

function clearOutriggerSelection() {
    selectedOutriggerPositions.clear();

    document.querySelectorAll('.outrigger-btn').forEach(btn => {
        btn.classList.remove('selected');
        btn.style.outline = 'none';
    });

    if (typeof syncAllOutriggerVisuals === 'function') {
        syncAllOutriggerVisuals();
    }
    if (typeof syncSliderToSelectedOutriggers === 'function') {
        syncSliderToSelectedOutriggers();
    }
    if (typeof syncOutriggerPairButtonsState === 'function') {
        syncOutriggerPairButtonsState();
    }
}

function getCurrentCabinZone() {
    const normAngle = (((Number(cabinAngle) || 0) % 360) + 360) % 360;
    const fDeg = (typeof FrontAngle !== 'undefined' && FrontAngle !== null && FrontAngle !== '' && !Number.isNaN(Number(FrontAngle)))
        ? Number(FrontAngle)
        : 90;
    const rDeg = (typeof RearAngle !== 'undefined' && RearAngle !== null && RearAngle !== '' && !Number.isNaN(Number(RearAngle)))
        ? Number(RearAngle)
        : 90;
    return getZoneType(normAngle, fDeg, rDeg);
}

// エンジンルーム表示用のゾーン判定（0°±45°=前方, 180°±45°=後方, それ以外=非表示）
function getEngineRoomZone(deg) {
    const angle = (((Number(deg) || 0) % 360) + 360) % 360;

    // 0° 中心 ±45°（0..45 または 315..360）
    if (angle < 45 || angle > 315) {
        return 'front';
    }
    // 180° 中心 ±45°（135..225）
    if (angle > 135 && angle < 225) {
        return 'rear';
    }
    return 'side';
}




// エンジンルーム描画（パワートレインの後端基準＋前方/後方のみ表示）
function updateEngineRoom(zone = getEngineRoomZone(cabinAngle)) {
    const engineEl = document.getElementById('engine-room');
    if (!engineEl) return;

    const currentZone = zone || getEngineRoomZone(cabinAngle);

    if (currentZone !== 'front' && currentZone !== 'rear') {
        engineEl.style.display = 'none';
        return;
    }

    engineEl.style.display = '';

    const widthVal  = rawWidth / 100;  // 描画情報 K5
    const heightVal = DDData[6][10] / 100; // 描画情報 K7

    const ptEl = document.getElementById('power-train-rear');
    const ptAttrX = ptEl ? parseFloat(ptEl.getAttribute('x')) : NaN;
    const ptAttrW = ptEl ? parseFloat(ptEl.getAttribute('width')) : NaN;
    const ptAttrY = ptEl ? parseFloat(ptEl.getAttribute('y')) : NaN;

    const posY = Number.isFinite(ptAttrY)
        ? ptAttrY - heightVal
        : -rawPosY / 100;  // 描画情報 K2（フォールバック）

    let ptLeft;
    let ptRight;
    if (Number.isFinite(ptAttrX) && Number.isFinite(ptAttrW) && ptAttrW > 0) {
        ptLeft = ptAttrX;
        ptRight = ptAttrX + ptAttrW;
    } else {
        const frontX = -rawFrontX / 100; // 製品情報 L3
        const rearX  = rawRearX / 100;  // 製品情報 L2
        ptLeft = Math.min(frontX, rearX);
        ptRight = Math.max(frontX, rearX);
    }

    // 前方（右向き想定）はパワートレイン左端（後端）に揃え、後方（反転時）は右端（後端）に揃える
    const posX = currentZone === 'rear'
        ? ptRight - widthVal
        : ptLeft;

    engineEl.setAttribute('x', String(posX));
    engineEl.setAttribute('y', String(posY));
    engineEl.setAttribute('width', String(widthVal));
    engineEl.setAttribute('height', String(heightVal));
    engineEl.setAttribute('fill', CRANE_COLORS.primary);
    engineEl.setAttribute('fill-opacity', String(CRANE_COLORS.opacity));
    engineEl.setAttribute('stroke', CRANE_COLORS.stroke);
    engineEl.setAttribute('stroke-opacity', '1');

    engineEl.dataset.cabinZone = currentZone;
}


function debugFixedOutrigger() {
  const svg = document.getElementById("crane-chart");
  const container = document.getElementById("outriggers");
  const item = document.getElementById("fixed-outrigger-item");
  const wrapper = document.querySelector(".canvas-wrapper");

  const svgRect = svg ? svg.getBoundingClientRect() : null;
  const wrapperRect = wrapper ? wrapper.getBoundingClientRect() : null;
  const itemRect = item ? item.getBoundingClientRect() : null;
  const itemBBox = item && typeof item.getBBox === "function" ? item.getBBox() : null;

  const isInsideViewport = Boolean(
    itemRect &&
      itemRect.width > 0 &&
      itemRect.height > 0 &&
      itemRect.right > 0 &&
      itemRect.bottom > 0 &&
      itemRect.left < window.innerWidth &&
      itemRect.top < window.innerHeight
  );

  const isInsideSvgBox = Boolean(
    svgRect &&
      itemRect &&
      itemRect.right > svgRect.left &&
      itemRect.left < svgRect.right &&
      itemRect.bottom > svgRect.top &&
      itemRect.top < svgRect.bottom
  );


  const r = document.getElementById('fixed-outrigger-item').getBoundingClientRect();
const topEl = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);


const g = document.getElementById('fixed-outrigger-item');
const rects = g ? Array.from(g.querySelectorAll('rect')) : [];
const firstRect = rects[0] ?? null;
const lastRect = rects[rects.length - 1] ?? null;



setTimeout(() => {
  const g = document.getElementById('fixed-outrigger-item');
 
}, 2000);
}

function getOutriggerRatioBySide(side, options = {}) {
  if (side === 'front' && Number.isFinite(options.frontRatio)) {
    return Math.max(0, Math.min(1, options.frontRatio));
  }
  if (side === 'rear' && Number.isFinite(options.rearRatio)) {
    return Math.max(0, Math.min(1, options.rearRatio));
  }

  const states = typeof outriggerStates === 'object' && outriggerStates
    ? outriggerStates
    : { fl: 1, fr: 1, rl: 1, rr: 1 };

  // 右側描画時は fr / rr を個別に優先参照
  const preferredKey = options.sideKey;
  if (preferredKey && Object.prototype.hasOwnProperty.call(states, preferredKey)) {
    const level = Number(states[preferredKey]) || 1;
    return typeof getOutriggerRatio === 'function' ? getOutriggerRatio(level) : 0;
  }

  const pairKeys = side === 'front' ? ['fl', 'fr'] : ['rl', 'rr'];
  const level = Math.min(...pairKeys.map(k => Number(states[k]) || 1));

  
  return typeof getOutriggerRatio === 'function' ? getOutriggerRatio(level) : 0;
}

function getMinOutriggerBaseCx(options = {}) {
  if (Number.isFinite(options.centerX)) {
    return options.centerX;
  }

  const div = options.scaleDivisor ?? 100;
  const sheet = options.baseData ?? BaseData;

  // 製品情報シートの最小段数（1段目 = 11 + 1 = 12行目, D列[3]）を mm -> 描画スケールへ変換
  const rawMm = sheet?.[11 + 1]?.[3];
  const mm = Number(rawMm);
  if (rawMm !== '' && rawMm !== null && rawMm !== undefined && Number.isFinite(mm)) {
    // 描画座標系が m 基準（1000で割る）か、描画情報と同じ scaleDivisor 基準かに合わせて調整
    return options.unit === 'mmToM' ? mm / 1000 : mm / (div * 10);
  }


  throw new Error('[DATA_ERROR] 製品情報シートの最小段数アウトリガー幅 (13行目 D列) が取得できません。');
}

function getOutriggerWidthMmByLevel(level) {
    const maxNum = Math.max(1, Number(outriggerNumber) || 1);
    const num = Math.max(1, Math.min(maxNum, Number(level) || 1));
    const row = BaseData?.[11 + num];
    const mm = Number(row?.[3]);
    return Number.isFinite(mm) ? mm : null;
}

function getOutriggerCenterXBySide(side, options = {}) {
    const rawAngle = options.angleDeg ?? options.degree ?? cabinAngle;
    const normDeg = (((Number(rawAngle) || 0) % 360) + 360) % 360;

    const isSide90Band  = normDeg >= 45  && normDeg <= 135;
    const isSide270Band = normDeg >= 225 && normDeg <= 315;
    if (!isSide90Band && !isSide270Band) {
        return null;
    }

    const states = typeof outriggerStates === 'object' && outriggerStates
        ? outriggerStates
        : { fl: 1, fr: 1, rl: 1, rr: 1 };

    const sideKey = options.sideKey;
    const level = (sideKey && Object.prototype.hasOwnProperty.call(states, sideKey))
        ? (Number(states[sideKey]) || 1)
        : Math.min(...(side === 'front' ? ['fl', 'fr'] : ['rl', 'rr']).map(k => Number(states[k]) || 1));

    const widthMm = getOutriggerWidthMmByLevel(level);
    const dirSign = isSide90Band ? 1 : -1;

    if (widthMm !== null) {
        // 両側芯〜芯(mm) -> 片側芯位置(m)
        const halfSpanM = widthMm / 200;
        return dirSign * halfSpanM;
    }

   throw new Error(`[DATA_ERROR] アウトリガー幅が取得できません (side=${side}, level=${level})。`);
}

function getOutriggerTotalHeight(lengths) {
    if (!Array.isArray(lengths) || lengths.length < 3) {
        throw new Error('[DATA_ERROR] アウトリガー長配列 lengths が不足しています。');
    }
    const sum = lengths.slice(0, 3).reduce((acc, h, idx) => {
        return acc + requireFiniteNumber(h, `アウトリガー高さ lengths[${idx}]`);
    }, 0);
    if (sum <= 0) {
        throw new Error('[DATA_ERROR] アウトリガー合計高さが 0 以下です。');
    }
    return sum;
}

function getUnifiedOutriggerStartY(sheetData, scaleDivisor = 100, options = {}) {
    if (Number.isFinite(options.startY)) {
        return options.startY;
    }
    const sheet = sheetData ?? DDData;
    const colS = 18;
    const rawHeight = requireFiniteNumber(sheet?.[3]?.[colS], '描画情報 S4 (アウトリガー基準高)');
    const baseHeight = rawHeight / scaleDivisor;
    const legHeight = (options.totalHeight !== undefined)
        ? requireFiniteNumber(options.totalHeight, 'totalHeight')
        : baseHeight;

    const tireEl = document.getElementById('rear-tire') || document.getElementById('front-tire');
    const fallbackCircle = document.querySelector('.Tire circle');

    const rawTireCy =
        tireEl?.getAttribute('cy') ??
        fallbackCircle?.getAttribute('cy') ??
        (Number.isFinite(Number(sheet?.[8]?.[20])) ? String(-Number(sheet[8][20]) / scaleDivisor) : '');

    const rawTireR =
        tireEl?.getAttribute('r') ??
        fallbackCircle?.getAttribute('r') ??
        (Number.isFinite(Number(sheet?.[2]?.[20])) ? String(Number(sheet[2][20]) / (scaleDivisor * 2)) : '');

    const tireCy = requireFiniteNumber(rawTireCy, 'タイヤ cy (DOM / 描画情報 U9)');//軸の高さ
    const tireR = requireFiniteNumber(rawTireR, 'タイヤ r (DOM / 描画情報 U3)');//タイヤの半径

    return (tireCy + tireR) - legHeight;
}

function getTurnBand(angleDeg) {
    const normAngle = (((Number(angleDeg) || 0) % 360) + 360) % 360;
    const isSide90Band  = normAngle >= 45  && normAngle <= 135;
    const isSide270Band = normAngle >= 225 && normAngle <= 315;
    const isReversed    = normAngle >= 135 && normAngle <= 225;
    const isFront0Band  = normAngle < 45 || normAngle > 315;
    const isRear180Band = normAngle > 135 && normAngle < 225;
    return { normAngle, isSide90Band, isSide270Band, isReversed, isFront0Band, isRear180Band };
}

function drawFixedOutrigger(options = {}) {
    const svg = document.getElementById('crane-chart');
    const angleDeg = options.angleDeg ?? options.degree ?? cabinAngle;
    const { isSide90Band, isSide270Band, isReversed, isFront0Band, isRear180Band } = getTurnBand(angleDeg);
const isFrontRearBand = isFront0Band || isRear180Band;

const backContainer  = document.getElementById('outriggers-rear-right');
    const frontContainer = document.getElementById('outriggers-front-right');
    if (!svg || !backContainer || !frontContainer) return null;

    backContainer.innerHTML = '';
    frontContainer.innerHTML = '';

    if (!isSide90Band && !isSide270Band && !isFrontRearBand) {
        return { backContainer, frontContainer };
    }
    
    backContainer.innerHTML = '';
    frontContainer.innerHTML = '';


    const svgNs = 'http://www.w3.org/2000/svg';
    const sheet = options.sheetData ?? DDData;
    const colS = 18; // S列
    const div = options.scaleDivisor ?? 100;

    const val = (row1Based, fallback) => {
        const raw = sheet?.[row1Based - 1]?.[colS];
        const n = Number(raw);
        return (raw !== '' && raw !== null && raw !== undefined && Number.isFinite(n)) ? n / div : fallback;
    };

    const lengths = options.lengths ?? [val(17, 5), val(21, 3), val(4, 50)];
    const widths  = options.widths  ?? [val(16, 1.2), val(21, 2), val(3, 1.0)];

    const totalHeight = getOutriggerTotalHeight(lengths, lengths[2]);
    const startY  = getUnifiedOutriggerStartY(sheet, div, { ...options, totalHeight });

    const drawOrder = isSide90Band
        ? ['rear', 'front']
        : (isReversed ? ['front', 'rear'] : ['rear', 'front']);

    const sideKeyMap = {
        front: options.frontKey ?? 'fr',
        rear:  options.rearKey  ?? 'rr'
    };

    const dirSign = isSide90Band ? 1 : -1;


    // 車体側の根元X（power-train-rear の幅から算出、取れなければ 0）
    const ptEl = document.getElementById('power-train-rear');
    const ptBox = ptEl && typeof ptEl.getBBox === 'function' ? ptEl.getBBox() : null;
    const bodyHalfW = ptBox ? ptBox.width / 2 : 0;

    drawOrder.forEach((side, index) => {
        const isBack = index === 0;
        const targetContainer = isBack ? backContainer : frontContainer;
        const sideKey = sideKeyMap[side];
        const sideOptions = {
            ...options,
            angleDeg,
            sideKey,
            dirSign
        };

       let cx = getOutriggerCenterXBySide(side, sideOptions);
        if (isFrontRearBand) {
            cx = getFrontRearOutriggerX(sideKey, isRear180Band, div);
        }
        if (cx === null) return;

        const group = document.createElementNS(svgNs, 'g');
        group.setAttribute('id', `fixed-outrigger-item-${side}`);
        group.setAttribute('data-outrigger-side', side);
        const bandOpacity = getOutriggerBandOpacity(side, angleDeg, options);
        if (bandOpacity < 1) {
            group.setAttribute('opacity', String(bandOpacity));
        }

        // ★ 1. 車体側面〜アウトリガー中心を結ぶビーム（張り出し梁）
        const beamH = DDData[21][18]/100;
        //const beamY = -(DDData[3][18]+DDData[7][18]+DDData[21][18]+DDData[33][18])/100;
        const beamY = -(DDData[3][18]+DDData[7][18]+DDData[21][18]+DDData[33][18])/100;


        if (!isFrontRearBand) {
            const rootX = dirSign * Math.min(bodyHalfW, Math.abs(cx));
            const beamX = Math.min(rootX, cx);
            const beamW = Math.max(0.2, Math.abs(cx - rootX));

            const beamEl = document.createElementNS(svgNs, 'rect');
            beamEl.setAttribute('class', 'outrigger-beam');
            beamEl.setAttribute('x', String(beamX));
            beamEl.setAttribute('y', String(beamY));
            beamEl.setAttribute('width', String(beamW));
            beamEl.setAttribute('height', String(beamH));
            beamEl.setAttribute('rx', '0.3');
            beamEl.setAttribute('fill', '#f39c12');
            beamEl.setAttribute('stroke-width', '0');
            group.appendChild(beamEl);
        }

        // 2. 既存のアウトリガー本体矩形群
        let y = startY;
        const lengthsYa= val(4)+val(8)+val(34);
        const lengthsYb= lengthsYa+val(21);
        const lengthsYc= lengthsYb+val(17);

        const lengthsY = [-lengthsYc, -lengthsYb,-lengthsYa];



        lengths.forEach((h, i) => {


            const w = widths[i];
            const el = document.createElementNS(svgNs, 'rect');
            el.setAttribute('x', String(cx - w / 2));
            el.setAttribute('y', String(lengthsY[i]));
            el.setAttribute('width', String(w));
            el.setAttribute('height', String(h));
            el.setAttribute('fill',  i === 2 ? '#94a3b8' : '#f39c12');
            group.appendChild(el);
            y += h;
            
        });

         

        // 3. 上部バンド
        const topWidth = widths[0];
        const bandOffsetY = options.bandOffsetY ?? (lengths[0] * 0.14);
        const bandHeight = options.bandHeight ?? Math.max(0.4, lengths[0] * 0.2);
        const bandY = startY + bandOffsetY;
        const greenBand = document.createElementNS(svgNs, 'rect');
        greenBand.setAttribute('class', 'outrigger-top-band');
        greenBand.setAttribute('x', String(cx - topWidth / 2));
        greenBand.setAttribute('y', String(bandY));
        greenBand.setAttribute('width', String(topWidth));
        greenBand.setAttribute('height', String(bandHeight));
        greenBand.setAttribute('fill', '#16a34a');
        group.appendChild(greenBand);

        targetContainer.appendChild(group);

        const padOverhangM = Number.isFinite(options.padOverhangM) ? options.padOverhangM : (DDData[10][18])/100/2;
        const padOuterX = dirSign?cx - padOverhangM : cx + padOverhangM;
        const padX = Math.min(cx, padOuterX);
        const padW = Math.max((DDData[10][18])/100, Math.abs(padOuterX - cx));
        const padH = (DDData[33][18])/100;
        const padY = 0;
        const padEl = document.createElementNS(svgNs, 'rect');
        padEl.setAttribute('x', String(padX));
        padEl.setAttribute('y', String(-padY));
        padEl.setAttribute('width', String(padW));
        padEl.setAttribute('height', String(padH));
        padEl.setAttribute('fill', '#f39c12');
        group.appendChild(padEl);

        const padBoxW = DDData[6][18]/div;
        const padBoxX = dirSign?cx - DDData[2][18]/div/2 : cx + DDData[2][18]/div/2;
        const padBoxH = (DDData[7][18]+DDData[33][18]) / div;
        const padBoxY = -(DDData[7][18]+DDData[33][18])/div;
        

        const padBoxEl = document.createElementNS(svgNs, 'rect');
        padBoxEl.setAttribute('class', 'outrigger-pad-box');
        padBoxEl.setAttribute('x', String(padBoxX));
        padBoxEl.setAttribute('y', String(padBoxY));
        padBoxEl.setAttribute('width', String(padBoxW));
        padBoxEl.setAttribute('height', String(padBoxH));
        padBoxEl.setAttribute('fill', '#f39c12');
        group.appendChild(padBoxEl);

    });

    return { backContainer, frontContainer };
}


function drawLeftOutrigger(options = {}) {
    const svg = document.getElementById('crane-chart');
    const angleDeg = options.angleDeg ?? options.degree ?? cabinAngle;
    const { isSide90Band, isSide270Band, isReversed, isFront0Band, isRear180Band } = getTurnBand(angleDeg);
    const isFrontRearBand = isFront0Band || isRear180Band;



    const backContainer  = document.getElementById('outriggers-rear-left');
    const frontContainer = document.getElementById('outriggers-front-left');
    if (!svg || !backContainer || !frontContainer) return null;

    if (!isSide90Band && !isSide270Band && !isFrontRearBand) {
        return { backContainer, frontContainer };
    }

    backContainer.innerHTML = '';
    frontContainer.innerHTML = '';



    const svgNs = 'http://www.w3.org/2000/svg';
    const sheet = options.sheetData ?? DDData;
    const colS = 18;
    const div = options.scaleDivisor ?? 100;

    const val = (row1Based, fallback) => {
        const raw = sheet?.[row1Based - 1]?.[colS];
        const n = Number(raw);
        return (raw !== '' && raw !== null && raw !== undefined && Number.isFinite(n)) ? n / div : fallback;
    };

    const lengths = options.lengths ?? [val(17, 5), val(21, 3), val(4, 50)];
    const widths  = options.widths  ?? [val(16, 1.2), val(21, 2), val(3, 1.0)];
    
    const totalHeight = getOutriggerTotalHeight(lengths, lengths[2]);
    const startY  = getUnifiedOutriggerStartY(sheet, div, { ...options, totalHeight });
   

    // 緑（右）と反対の前後描画順
    const drawOrder = isSide270Band
        ? ['rear', 'front']
        : (isReversed ? ['rear', 'front'] : ['front', 'rear']);

    const sideKeyMap = {
        front: options.frontKey ?? 'fl',
        rear:  options.rearKey  ?? 'rl'
    };

    // 緑（右）と反対の張り出し方向（90°帯で-X、270°帯で+X）
    const dirSign = isSide90Band ? -1 : 1;

    const ptEl = document.getElementById('power-train-rear');
    const ptBox = ptEl && typeof ptEl.getBBox === 'function' ? ptEl.getBBox() : null;
    const bodyHalfW = ptBox ? ptBox.width / 2 : 0;

    drawOrder.forEach((side, index) => {
        const isBack = index === 0;
        const targetContainer = isBack ? backContainer : frontContainer;
        const sideKey = sideKeyMap[side];

        // getOutriggerCenterXBySide は 90°=+ / 270°=- 前提なので、反対符号で算出
        let cx;
        if (isFrontRearBand) {
            cx = getFrontRearOutriggerX(sideKey, isRear180Band, div);
        } else {
            const baseCx = getOutriggerCenterXBySide(side, {
                ...options,
                angleDeg: isSide90Band ? 270 : 90,
                sideKey
            });
            if (baseCx === null) return;
            cx = dirSign * Math.abs(baseCx);
        }
        if (cx === null) return;

        const group = document.createElementNS(svgNs, 'g');
        group.setAttribute('id', `fixed-outrigger-left-${side}`);
        group.setAttribute('data-outrigger-side', side);
        const bandOpacity = getOutriggerBandOpacity(side, angleDeg, options);
        if (bandOpacity < 1) {
            group.setAttribute('opacity', String(bandOpacity));
        }

       

        const beamH = DDData[21][18]/100;
        const beamY = -(DDData[3][18]+DDData[7][18]+DDData[21][18]+DDData[33][18])/100;

        if (!isFrontRearBand) {
            const rootX = dirSign * Math.min(bodyHalfW, Math.abs(cx));
            const beamX = Math.min(rootX, cx);
            const beamW = Math.max(0.2, Math.abs(cx - rootX));

            const beamEl = document.createElementNS(svgNs, 'rect');
            beamEl.setAttribute('class', 'outrigger-beam');
            beamEl.setAttribute('x', String(beamX));
            beamEl.setAttribute('y', String(beamY));
            beamEl.setAttribute('width', String(beamW));
            beamEl.setAttribute('height', String(beamH));
            beamEl.setAttribute('rx', '0.3');
            beamEl.setAttribute('fill', '#f39c12');
            beamEl.setAttribute('stroke-width', '0');
            group.appendChild(beamEl);

            let y = startY;
        const lengthsYa= val(4)+val(8)+val(34);
        const lengthsYb= lengthsYa+val(21);
        const lengthsYc= lengthsYb+val(17);

        const lengthsY = [-lengthsYc, -lengthsYb,-lengthsYa];



        lengths.forEach((h, i) => {


            const w = widths[i];
            const el = document.createElementNS(svgNs, 'rect');
            el.setAttribute('x', String(cx - w / 2));
            el.setAttribute('y', String(lengthsY[i]));
            el.setAttribute('width', String(w));
            el.setAttribute('height', String(h));
            el.setAttribute('fill',  i === 2 ? '#94a3b8' : '#f39c12');
            group.appendChild(el);
            y += h;
            
        });
            const topWidth = widths[0];
            const bandOffsetY = options.bandOffsetY ?? (lengths[0] * 0.14);
            const bandHeight = options.bandHeight ?? Math.max(0.4, lengths[0] * 0.2);
            const bandY = startY + bandOffsetY;

            const orangeBand = document.createElementNS(svgNs, 'rect');
            orangeBand.setAttribute('class', 'outrigger-top-band');
            orangeBand.setAttribute('x', String(cx - topWidth / 2));
            orangeBand.setAttribute('y', String(bandY));
            orangeBand.setAttribute('width', String(topWidth));
            orangeBand.setAttribute('height', String(bandHeight));
            orangeBand.setAttribute('fill', '#ea580c'); // オレンジ系バンド
            group.appendChild(orangeBand);
        }

        const padOverhangM = Number.isFinite(options.padOverhangM) ? options.padOverhangM : (DDData[10][18])/100/2;
        const padOuterX = dirSign?cx - padOverhangM : cx + padOverhangM;
        const padX = Math.min(cx, padOuterX);
        const padW = Math.max((DDData[10][18])/100, Math.abs(padOuterX - cx));
        const padH = (DDData[33][18])/100;

        const padEl = document.createElementNS(svgNs, 'rect');

        padEl.setAttribute('x', String(padX));
        padEl.setAttribute('width', String(padW));
        padEl.setAttribute('height', String(padH));
        padEl.setAttribute('fill', '#f39c12');
        group.appendChild(padEl);

        const padBoxW = DDData[6][18]/div;
        const padBoxX = dirSign?cx - DDData[2][18]/div/2 : cx + DDData[2][18]/div/2;
        const padBoxH = (DDData[7][18]+DDData[33][18]) / div;
        const padBoxY = -(DDData[7][18]+DDData[33][18])/div;
        

        const padBoxEl = document.createElementNS(svgNs, 'rect');
        padBoxEl.setAttribute('class', 'outrigger-pad-box');
        padBoxEl.setAttribute('x', String(padBoxX));
        padBoxEl.setAttribute('y', String(padBoxY));
        padBoxEl.setAttribute('width', String(padBoxW));
        padBoxEl.setAttribute('height', String(padBoxH));
        padBoxEl.setAttribute('fill', '#f39c12');
        group.appendChild(padBoxEl);

       
        targetContainer.appendChild(group);
    });

    return { backContainer, frontContainer };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", runOutriggerDebug);
} else {
  runOutriggerDebug();
}

function runOutriggerDebug() {
    const item = document.getElementById("fixed-outrigger-item"); if (!item) return;
    if (typeof drawFixedOutrigger === "function") {
    drawFixedOutrigger({
        sheetData: DDData,
        scaleDivisor: 100,
        frontKey: 'fr',
        rearKey: 'rr',
        colorSide: 'green'
    });
} else {
        console.warn('[OUTRIGGER_DEBUG] drawFixedOutrigger が未定義です');
    }

    if (typeof drawLeftOutrigger === "function") {
    drawLeftOutrigger({
        sheetData: DDData,
        scaleDivisor: 100,
        frontKey: 'fl',
        rearKey: 'rl',
        colorSide: 'orange'
    });
}
    debugFixedOutrigger();
}


function getOutriggerBandOpacity(side, angleDeg, options = {}) {
    const { isSide90Band, isSide270Band, isFront0Band, isRear180Band } = getTurnBand(angleDeg);
    const backOpacity = Number.isFinite(options.frontOpacity90) ? options.frontOpacity90 : 0.72;
    const defaultOpacity = Number.isFinite(options.defaultOpacity) ? options.defaultOpacity : 1;

    // 270°帯：後ろ側（rear）を薄くする
    if (isSide270Band) {
        return side === 'rear' ? backOpacity : 1;
    }

    // 90°帯：前側（front）を薄くする
    if (isSide90Band) {
        return side === 'front' ? backOpacity : 1;
    }

    // 0°帯・180°帯（必要応じて既存の左右/前後基準を維持）
    if (isFront0Band) {
        return options.colorSide === 'orange' ? backOpacity : 1;
    }
    if (isRear180Band) {
        return options.colorSide === 'green' ? backOpacity : 1;
    }

    return side === 'front' ? backOpacity : defaultOpacity;
}

function updateEngineRoomSide90(angleDeg = cabinAngle) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const bodyEl = document.getElementById('body');
    const ptEl = document.getElementById('power-train-rear');
    if (!bodyEl || !ptEl) return;

    let sideEngineEl = document.getElementById('engine-room-side');
    if (!sideEngineEl) {
        sideEngineEl = document.createElementNS(svgNS, 'rect');
        sideEngineEl.setAttribute('id', 'engine-room-side');
        sideEngineEl.setAttribute('fill', CRANE_COLORS.primary);
        sideEngineEl.setAttribute('fill-opacity', String(CRANE_COLORS.opacity));
        sideEngineEl.setAttribute('stroke', CRANE_COLORS.stroke);
        sideEngineEl.setAttribute('stroke-opacity', '1');
        sideEngineEl.setAttribute('stroke-width', '0.4');
    }

    
    // 常に #Cabin を含む #body 内の最前面（末尾）に配置
    bodyEl.appendChild(sideEngineEl);

    const { isSide90Band } = getTurnBand(angleDeg);
    const widthK8 = Number(rawEngineRoomSideWidth);
    if (!isSide90Band || !Number.isFinite(widthK8) || widthK8 <= 0) {
        sideEngineEl.style.display = 'none';
        return;
    }

    const widthVal = widthK8 / 100; // 描画情報 K8（他と同じ /100 スケール）
    const heightVal =  DDData[6][10] / 100; // 描画情報 K7

    const ptX = parseFloat(ptEl.getAttribute('x')) || 0;
    const ptW = parseFloat(ptEl.getAttribute('width')) || 0;
    const ptY = parseFloat(ptEl.getAttribute('y')) || 0;

    // 仮配置：パワートレイン上端基準・中央寄せ（必要に応じて調整）
    const posX = ptX + (ptW - widthVal) / 2;
    const posY = ptY - heightVal;

    sideEngineEl.style.display = '';
    sideEngineEl.setAttribute('x', String(posX));
    sideEngineEl.setAttribute('y', String(posY));
    sideEngineEl.setAttribute('width', String(widthVal));
    sideEngineEl.setAttribute('height', String(heightVal));


}




// 0°/180°帯の X 座標（mm -> 描画スケール変換、0基準）
function getFrontRearOutriggerX(sideKey, isRear180Band, scaleDivisor = 100) {
    const mmMap = {
        fl: Number(BaseData?.[2]?.[3]) || 2208, // D3
        rl: Number(BaseData?.[3]?.[3]) || 2676, // D4
        fr: Number(BaseData?.[4]?.[3]) || 2400, // D5
        rr: Number(BaseData?.[5]?.[3]) || 2484  // D6
    };
    const rawMm = mmMap[sideKey] ?? 0;

    // 前側（fl / fr）を +（右）、後側（rl / rr）を -（左）にする
    const isRear = (sideKey === 'rl' || sideKey === 'rr');
    const sign = isRear ? -1 : 1;
    const flip = isRear180Band ? -1 : 1;

    return sign * flip * (rawMm / scaleDivisor);
}

// 0°/180°帯の遠近感（奥側を薄くする）
function getFrontRearOpacity(isFrontSide, isRear180Band, options = {}) {
    const backOpacity = Number.isFinite(options.frontOpacity90) ? options.frontOpacity90 : 0.72;
    if (isRear180Band) {
        return isFrontSide ? backOpacity : 1; // 180°帯: 左(オレンジ)が手前、右(緑)が奥
    }
    return isFrontSide ? backOpacity : 1; // 0°帯: 右(緑)が手前、左(オレンジ)が奥（drawFixedOutrigger側で反転）
}

function getSideViewSpec(angleDeg) {
    const band = getTurnBand(angleDeg);
    if (band.isSide270Band) {
        return {
            view: 'left',
            frontColorSide: 'orange', // fl, rl が手前
            backColorSide: 'green',    // fr, rr が奥
            flipX: -1
        };
    }
    // 既定（90°および0°/180°帯の右側面基準）
    return {
        view: 'right',
        frontColorSide: 'green',   // fr, rr が手前
        backColorSide: 'orange',   // fl, rl が奥
        flipX: 1
    };
}

function closeHookDialog() {
  const hookDialog = document.getElementById("hook-setting-dialog");
  if (!hookDialog) return;

  setModalPinned(hookDialog, false);
  setDialogPinSync(hookDialog, false);
  if (typeof hookDialog.close === "function" && hookDialog.open) {
    hookDialog.close();
  }
  hookDialog.removeAttribute("open");
}

function closeBoomDialog() {
  const dialog = document.getElementById("boom-angle-dialog");
  if (!dialog) return;

  setModalPinned(dialog, false);
  setDialogPinSync(dialog, false);
  // closeHookDialog(); // ← フックモーダルを連動して閉じないよう削除

  if (typeof dialog.close === "function" && dialog.open) {
    dialog.close();
  }
  dialog.removeAttribute("open");
  if (typeof enableScroll === "function") {
    enableScroll();
  }
}

function setBoomDialogPinned(pinned) {
    if (typeof pinned === 'boolean') {
        isBoomDialogPinned = pinned;
    }
    syncSharedPinButtons();

    const boomHeader = document.getElementById('boom-angle-dialog-header');
    const hookHeader = document.getElementById('hook-setting-dialog-header');
    if (boomHeader) boomHeader.style.cursor = isBoomDialogPinned ? 'default' : 'move';
    if (hookHeader) hookHeader.style.cursor = isBoomDialogPinned ? 'default' : 'move';
}




const STANDARD_GRAVITY = 9.80665;

function parseHookCapacityTon(hook) {
    if (!hook) return Infinity;
    const raw = String(hook.name ?? hook.rawLabel ?? '');
    const match = raw.match(/(\d+(?:\.\d+)?)/);
    if (!match) return Infinity;
    const val = Number(match[1]);
    return Number.isFinite(val) && val > 0 ? val : Infinity;
}

function convertWireStrengthToTon(value, unitRaw, parts) {
    const num = Number(value);
    const n = Math.max(1, Number(parts) || 1);
    if (!Number.isFinite(num) || num <= 0) return Infinity;

    const unit = String(unitRaw ?? '').trim().toLowerCase();
    if (unit === 'kn') {
        return (num * n) / STANDARD_GRAVITY;
    }
    if (unit === 'kg') {
        return (num * n) / 1000;
    }
    return num * n; // 't' / 'ton' 想定
}

function getWireCalcBaseParts(widthM, boomLenM) {
    if (!Array.isArray(wireCalcData) || wireCalcData.length < 3) return null;

    const widthRow = wireCalcData[0] || [];
    const boomRow  = wireCalcData[1] || [];
    const partsRow = wireCalcData[2] || [];
    const cols = Math.max(widthRow.length, boomRow.length, partsRow.length);

    if (!Number.isFinite(widthM) || !Number.isFinite(boomLenM)) return null;

    // 1. アウトリガー幅が一致（または最も近い）列を抽出
    let matchedCols = [];
    let bestWidthDiff = Infinity;
    for (let c = 1; c < cols; c++) {
        const w = Number(widthRow[c]);
        if (!Number.isFinite(w)) continue;
        const diff = Math.abs(w - widthM);
        if (diff < bestWidthDiff - 1e-6) {
            bestWidthDiff = diff;
            matchedCols = [c];
        } else if (Math.abs(diff - bestWidthDiff) <= 1e-6) {
            matchedCols.push(c);
        }
    }
    if (matchedCols.length === 0) return null;

    // 2. ブーム長が現在値以上で最小（なければ最大）の列を選択
    const boomCandidates = matchedCols
        .map(c => ({ col: c, len: Number(boomRow[c]) }))
        .filter(item => Number.isFinite(item.len));
    if (boomCandidates.length === 0) return null;

    const geList = boomCandidates.filter(item => item.len >= boomLenM - 1e-6).sort((a, b) => a.len - b.len);
    const chosenLen = geList.length > 0
        ? geList[0].len
        : boomCandidates.sort((a, b) => b.len - a.len)[0].len;

    const targetCol = boomCandidates.find(item => Math.abs(item.len - chosenLen) < 1e-6)?.col;
    if (targetCol === undefined) return null;

    const baseParts = Number(partsRow[targetCol]);
    return Number.isFinite(baseParts) && baseParts > 0 ? baseParts : null;
}

function applyRatingCaps(rawWeight) {
    let numeric = Number(rawWeight);
    if (rawWeight === '' || rawWeight === null || rawWeight === undefined || !Number.isFinite(numeric)) {
        updateGroundAndLiftDisplay();
        return '';
    }

    const currentHook = getCurrentSelectedHook();
    const isChildHook = Boolean(currentHook && currentHook.type === 'child');

    // ジブなし、かつ「子フック以外」の時のみワイヤー計算シートの基準掛け数と比較
    if (jibB === 0 && !isChildHook) {
        const effectiveParts = getEffectiveWireParts();
        const widthM = (WeightJadge === 1 || WeightJadge === 2)
            ? (getFullOutriggerWidthMeters() ?? getActiveOutriggerWidthMeters())
            : getActiveOutriggerWidthMeters();
        const boomLenEl = document.getElementById('boom-length-slider');
        const boomLenM = (Number(boomLenEl?.value) || 0) / 10;

        const baseParts = getWireCalcBaseParts(widthM, boomLenM);
        if (baseParts !== null && effectiveParts !== baseParts) {
            const strengthVal = BaseData?.[23]?.[1]; // 製品情報 B24
            const strengthUnit = BaseData?.[24]?.[1]; // 製品情報 B25
            const wireCapTon = convertWireStrengthToTon(strengthVal, strengthUnit, effectiveParts);
            numeric = Math.min(numeric, wireCapTon);
        }
    }

    // フック種類の数値上限（例: 1.8t -> 1.8, 13t -> 13）
    const hookCapTon = parseHookCapacityTon(currentHook);
    numeric = Math.min(numeric, hookCapTon);

    const formatted = Number(numeric.toFixed(3)).toString();
    updateGroundAndLiftDisplay();
    return formatted;
}

function getCurrentBoomLengthMeters() {
    const boomLenEl = document.getElementById('boom-length-slider');
    const raw = Number(boomLenEl?.value);
    return Number.isFinite(raw) ? raw / 10 : 0;
}

function getCurrentJibLengthMeters() {
    if (jibB !== 1) return 0;
    const jibLenEl = document.getElementById('jib-length-slider');
    const raw = Number(jibLenEl?.value) || 0;
    if (!Number.isFinite(raw) || raw <= 0) return 0;

    // jib-length-val は raw / 10 で m 表示しているため、基本は /10 換算
    const steps = (Array.isArray(JibSteps) ? JibSteps : []).map(Number).filter(Number.isFinite);
    const maxStep = steps.length > 0 ? Math.max(...steps) : 0;
    if (maxStep > 0 && raw <= maxStep * 0.5) return raw;
    return raw / 10;
}

function calculateGroundLiftMeters() {
    const boomRad = (Number(BoomAngle) || 0) * Math.PI / 180;
    const footpinHeightM = (Number(BaseData?.[2]?.[9]) || 0) / 1000;
    const boomLenM = getCurrentBoomLengthMeters();

    const { heightM: headHeightM } = getBoomHeadDimensions();
    // AI4（縦）が取れない場合のみ従来の BoomWidth/2000 にフォールバック
    const headOffsetM = (headHeightM !== null ? headHeightM * 0.5 : (Number(BoomWidth) || 0) / 2000)
        * Math.cos(boomRad);

    let liftM = footpinHeightM + boomLenM * Math.sin(boomRad) - headOffsetM;

    if (jibB === 1) {
        const jibAngleEl = document.getElementById('jib-slider');
        const jibAngleDeg = Number(jibAngleEl?.value) || 0;
        const jibLenM = getCurrentJibLengthMeters();
        const combinedRad = ((Number(BoomAngle) || 0) - jibAngleDeg) * Math.PI / 180;
        liftM += jibLenM * Math.sin(combinedRad);
    }

   // ワイヤー計算シートの該当行（mm -> m）を減算
    const hookDeductionM = getHookDeductionLengthMeters();
    liftM -= hookDeductionM;

    // ★ 画像（グリッド）基準に合わせる補正（例: 3.2 -> 3.0〜3.1 なら -0.15〜-0.2）
    const GROUND_LIFT_OFFSET_M = -0.15;
    liftM += GROUND_LIFT_OFFSET_M;

    return Math.max(0, liftM);
}

function calculateLiftDistanceMeters(groundLiftM) {
    if (jibB === 1) {
        return groundLiftM;
    }

    const boomLenM = getCurrentBoomLengthMeters();
    const parts = Math.max(1, Number(getEffectiveWireParts()) || 1);

    const singleWireLenM = Number(BaseData?.[34]?.[1]); // 製品情報 B35（1本掛け用ワイヤー長さ）
    const mainWireLenM   = Number(BaseData?.[25]?.[1]); // 製品情報 B26（主巻ワイヤー長さ）

    const wireLenM = (parts === 1 && Number.isFinite(singleWireLenM) && singleWireLenM > 0)
        ? singleWireLenM
        : mainWireLenM;

    if (!Number.isFinite(wireLenM) || wireLenM <= 0) {
        return groundLiftM;
    }

    return Math.max(0, (wireLenM - boomLenM) / parts);
}

function updateGroundAndLiftDisplay() {
    const el = document.getElementById('lift-height-display');
    if (!el) return;

    const groundLift = calculateGroundLiftMeters();
    const currentHook = typeof getCurrentSelectedHook === 'function' ? getCurrentSelectedHook() : null;
    const isChildHook = Boolean(currentHook && currentHook.type === 'child');
    const effectiveParts = typeof getEffectiveWireParts === 'function' ? Number(getEffectiveWireParts()) : 1;

    // ジブ装着時・子フック時・親フックでちょうど4本の時は括弧書きなし
    if (jibB === 1 || isChildHook || effectiveParts === 4) {
        el.textContent = `${groundLift.toFixed(1)}`;
        return;
    }

    const liftDistance = calculateLiftDistanceMeters(groundLift);
    el.textContent = `${groundLift.toFixed(1)}(${liftDistance.toFixed(1)})`;
}

// 「ワイヤー計算」シートの B列（index 1）から、フック・ジブの固定減算長（m）を取得
function getHookDeductionLengthMeters() {
    if (!Array.isArray(wireCalcData) || wireCalcData.length < 5) return 0;

    const normalize = s => String(s ?? '').replace(/\s+/g, '');
    const currentHook = getCurrentSelectedHook();

    if (jibB === 1) {
        for (let r = 4; r < wireCalcData.length; r++) {
            const rowLabel = normalize(wireCalcData[r]?.[0]);
            if (rowLabel === 'ジブ' || rowLabel.includes('ジブ')) {
                const mmVal = Number(wireCalcData[r]?.[1]);
                if (Number.isFinite(mmVal) && mmVal > 0) {
                    return mmVal / 1000; // mm -> m
                }
            }
        }
        return 0;
    }

    const typeLabel = currentHook?.type === 'child'
        ? '子'
        : (currentHook?.type === 'parent' ? '親' : '');

    const candidates = [
        currentHook?.rawLabel,
        currentHook?.name,
        typeLabel
    ].map(normalize).filter(Boolean);

    if (candidates.length === 0) return 0;

    for (const candidate of candidates) {
        for (let r = 4; r < wireCalcData.length; r++) {
            const rowLabel = normalize(wireCalcData[r]?.[0]);
            if (rowLabel === candidate) {
                const mmVal = Number(wireCalcData[r]?.[1]);
                if (Number.isFinite(mmVal) && mmVal > 0) {
                    return mmVal / 1000; // mm -> m
                }
            }
        }
    }

    return 0;
}



// ジブ時は必ず「親フック」を返し、通常時はフックモーダルの選択内容を返す
function getHookForCanvasDrawing() {
    if (!Array.isArray(hookMasterList) || hookMasterList.length === 0) {
        return null;
    }
    if (jibB === 1) {
        return hookMasterList.find(h => h.type === 'parent') || hookMasterList[selectedHookIndex] || null;
    }
    return hookMasterList[selectedHookIndex] || null;
}

// 「ワイヤー計算」B列（mm）からチャート描画用の垂下長（1単位 = 0.1m -> mm / 100）を取得
function getHookDropChartUnits(hook) {
    const fallbackMm = hook?.type === 'child' ? 1351 : 1653;
    if (!Array.isArray(wireCalcData) || wireCalcData.length < 5 || !hook) {
        return fallbackMm / 100;
    }

    const normalize = s => String(s ?? '').replace(/\s+/g, '');
    const typeLabel = hook.type === 'child' ? '子' : (hook.type === 'parent' ? '親' : '');
    const candidates = [hook.rawLabel, hook.name, typeLabel].map(normalize).filter(Boolean);

    for (const candidate of candidates) {
        for (let r = 4; r < wireCalcData.length; r++) {
            const label = normalize(wireCalcData[r]?.[0]);
            if (label === candidate) {
                const mmVal = Number(wireCalcData[r]?.[1]);
                if (Number.isFinite(mmVal) && mmVal > 0) {
                    return mmVal / 100;
                }
            }
        }
    }
    return fallbackMm / 100;
}

function transformLocalToChart(lx, ly, tx, ty, rotDeg, cx, cy) {
    const rad = (rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = lx - cx;
    const dy = ly - cy;
    const rx = dx * cos - dy * sin + cx;
    const ry = dx * sin + dy * cos + cy;
    return { x: rx + tx, y: ry + ty };
}

// 指定したSVG要素のローカル座標 (lx, ly) を #crane-chart 座標系へ変換
function elementPointToChart(el, lx, ly) {
    const chart = document.getElementById('crane-chart');
    if (!el || !chart || typeof el.getCTM !== 'function' || typeof chart.getCTM !== 'function') {
        return null;
    }
    const elCTM = el.getCTM();
    const chartCTM = chart.getCTM();
    if (!elCTM || !chartCTM) return null;

    const m = chartCTM.inverse().multiply(elCTM);
    return {
        x: m.a * lx + m.c * ly + m.e,
        y: m.b * lx + m.d * ly + m.f
    };
}

// ブーム先端（親フック位置）のチャート座標を取得
function getBoomTipAnchor(boomLengthVal = null, offsetXUnits = -1) {
    const headLine = document.getElementById('head-line');
    if (headLine) {
        const x2 = parseFloat(headLine.getAttribute('x2'));
        const y1 = parseFloat(headLine.getAttribute('y1'));
        const y2 = parseFloat(headLine.getAttribute('y2'));

        const candidatesY = [y1, y2].filter(Number.isFinite);
        const anchorY = candidatesY.length > 0 ? Math.max(...candidatesY) : 0;
        // 赤ヘッドの右端(+ strokeW * 0.5)ではなく中心(x2)を基準にする
        const anchorX = (Number.isFinite(x2) ? x2 : 0) + offsetXUnits;

        const pt = elementPointToChart(headLine, anchorX, anchorY);
        if (pt) return pt;
    }
    return getHookAnchorSpec(boomLengthVal, { forceBoom: true });
}

// ジブ先端（子フック位置）のチャート座標を取得
function getJibTipAnchor(boomLengthVal = null) {
    const jibHeadLine = document.getElementById('jib-head-line');
    if (jibHeadLine) {
        const x2 = parseFloat(jibHeadLine.getAttribute('x2'));
        const y2 = parseFloat(jibHeadLine.getAttribute('y2'));
        if (Number.isFinite(x2) && Number.isFinite(y2)) {
            const pt = elementPointToChart(jibHeadLine, x2, y2);
            if (pt) return pt;
        }
    }
    return getHookAnchorSpec(boomLengthVal, { forceBoom: false });
}

// フォールバック用アンカー算出
function getHookAnchorSpec(boomLengthVal = null, opts = {}) {
    const lengthSliderEl = document.getElementById('boom-length-slider');
    const jibAngleEl = document.getElementById('jib-slider');
    const jibLengthEl = document.getElementById('jib-length-slider');

    const boomLen = Number.isFinite(Number(boomLengthVal))
        ? Number(boomLengthVal)
        : (Number(lengthSliderEl?.value) || 0);

    const footpinXVal = Number(BaseData?.[1]?.[9]) || 0;
    const footpinYVal = Number(BaseData?.[2]?.[9]) || 0;
    const boomShiftVal = (Number(DDData?.[3]?.[2]) || 0) / 100;
    const boomWidthVal = Number(BoomWidth) || 0;
    const maxHightVal = Math.ceil((Number(BaseData?.[10]?.[1]) || 0) / 5000) * 50 + 10;

    const tx = -footpinXVal / 100;
    const ty = maxHightVal - (footpinYVal - boomShiftVal) / 100 + boomWidthVal / 100 / 2;
    const rotDeg = -(Number(BoomAngle) || 0);
    const cx = 0;
    const cy = -boomWidthVal / 200;

    const useJib = (jibB === 1) && !opts.forceBoom;
    let localX = boomLen;
    let localY = 0;

    if (useJib) {
        const boomVerticalLength = boomWidthVal / 1000 / 5;
        const jibShift = boomVerticalLength * (Math.max(1, Number(BN) || 1) - 1) + BaseData[18][1]/100 / 4;
        const jibAngleRad = ((Number(jibAngleEl?.value) || 0) * Math.PI) / 180;
        const jibLen = Number(jibLengthEl?.value) || 0;

        localX = boomLen + jibLen * Math.cos(jibAngleRad);
        localY = jibShift + jibLen * Math.sin(jibAngleRad);
    }

    const world = transformLocalToChart(localX, localY, tx, ty, rotDeg, cx, cy);
    return { x: world.x, y: world.y, transform: '', isJib: useJib };
}

function getChartGroundY() {
    const chart = document.getElementById('crane-chart');
    const vb = chart?.viewBox?.baseVal;
    if (vb && Number.isFinite(vb.height) && vb.height > 0) {
        return vb.height - 10; // fetchCraneDataPreset の下端ラベル余白 10 に合わせる
    }
    const maxHightVal = Math.ceil((Number(BaseData?.[10]?.[1]) || 0) / 5000) * 50 + 10;
    return maxHightVal - 10;
}

function buildHookSvgMarkup(tipX, tipY, hook, { isJibHook = false } = {}) {
    if (!hook || !Number.isFinite(tipX) || !Number.isFinite(tipY)) return '';

    const dims = getHookDimensionsFromWireCalc(hook, { isJibHook });
    let wireLenUnits = Math.max(0.2, dims.overwindMm / 100); // D列: 過巻長さ -> チャート単位

    // ★ 掛け数 > 4 の時はワイヤー長だけを括弧書きの値（m -> チャート単位 *10）に合わせる
    const parts = typeof getEffectiveWireParts === 'function' ? getEffectiveWireParts() : 1;
    if (!isJibHook && hook.type !== 'child' && parts > 4) {
        const groundLift = calculateGroundLiftMeters();
        const bracketLiftM = calculateLiftDistanceMeters(groundLift);
        if (Number.isFinite(bracketLiftM) && bracketLiftM > 0) {
            wireLenUnits = Math.max(0.2, bracketLiftM * 10);
        }
    }

    const hookHeightUnits = Math.max(1.2, dims.heightMm / 100);   // C列: フック高さ -> チャート単位
    const hookWidthUnits  = Math.max(1.0, dims.widthMm / 100);    // E列: フック幅 -> チャート単位

    const wireEndY    = tipY + wireLenUnits;
    const hookBottomY = wireEndY + hookHeightUnits;

    const isChild = isJibHook || hook.type === 'child';
    const halfW   = hookWidthUnits / 2;
    const bodyH   = hookHeightUnits * 0.62;
    const shankR  = Math.min(halfW * 0.65, hookHeightUnits * 0.22);

    const blockMarkup = isChild
        ? `
            <rect class="hook-block"
                  x="${tipX - halfW}" y="${wireEndY}"
                  width="${hookWidthUnits}" height="${bodyH}" rx="0.4" />
            <path class="hook-block" d="
                M ${tipX} ${wireEndY + bodyH}
                A ${shankR} ${shankR} 0 1 1 ${tipX - shankR} ${hookBottomY - shankR * 0.4}
                L ${tipX - shankR * 0.45} ${hookBottomY - shankR * 0.4}
                A ${shankR * 0.45} ${shankR * 0.45} 0 1 0 ${tipX} ${wireEndY + bodyH + shankR * 0.55} Z" />
        `
        : `
            <path class="hook-block" d="
                M ${tipX - halfW * 0.55} ${wireEndY}
                L ${tipX + halfW * 0.55} ${wireEndY}
                L ${tipX + halfW} ${wireEndY + bodyH * 0.35}
                L ${tipX + halfW} ${wireEndY + bodyH * 0.78}
                L ${tipX + halfW * 0.55} ${wireEndY + bodyH}
                L ${tipX - halfW * 0.55} ${wireEndY + bodyH}
                L ${tipX - halfW} ${wireEndY + bodyH * 0.78}
                L ${tipX - halfW} ${wireEndY + bodyH * 0.35} Z" />
            <path class="hook-block" d="
                M ${tipX} ${wireEndY + bodyH}
                A ${shankR} ${shankR} 0 1 1 ${tipX - shankR} ${hookBottomY - shankR * 0.45}
                L ${tipX - shankR * 0.48} ${hookBottomY - shankR * 0.45}
                A ${shankR * 0.48} ${shankR * 0.48} 0 1 0 ${tipX} ${wireEndY + bodyH + shankR * 0.52} Z" />
        `;

    return `
        <line class="hook-wire" x1="${tipX}" y1="${tipY}" x2="${tipX}" y2="${wireEndY}" />
        ${blockMarkup}
    `;
}


// ブーム先端／ジブ先端にフックを描画（ジブ時は子フック＋親フックを両方描画）
function updateHookDrawing() {
    const hookGroup = document.getElementById('hook');
    if (!hookGroup) return;

    hookGroup.removeAttribute('transform');

    const parentHook   = hookMasterList.find(h => h.type === 'parent') || hookMasterList[0] || null;
    const childHook    = hookMasterList.find(h => h.type === 'child')  || null;
    const selectedHook = hookMasterList[selectedHookIndex] || parentHook;

    if (jibB === 1) {
        const boomPt = getBoomTipAnchor();
        const jibPt  = getJibTipAnchor();

        const parentMarkup = parentHook
            ? buildHookSvgMarkup(boomPt.x, boomPt.y, parentHook, { isJibHook: false })
            : '';
        const childMarkup = childHook
            ? buildHookSvgMarkup(jibPt.x, jibPt.y, childHook, { isJibHook: true })
            : '';

        hookGroup.innerHTML = parentMarkup + childMarkup;
        isJibAngleEnabled();
        return;
    }

    if (!selectedHook) {
        hookGroup.innerHTML = '';
        return;
    }

    const boomPt = getBoomTipAnchor();
    hookGroup.innerHTML = buildHookSvgMarkup(boomPt.x, boomPt.y, selectedHook, { isJibHook: false });
}

function getHookDimensionsFromWireCalc(hook, { isJibHook = false } = {}) {
    const isChild = isJibHook || hook?.type === 'child';
    const fallback = isChild
        ? { heightMm: 545, overwindMm: 871, widthMm: 178 }
        : { heightMm: 665, overwindMm: 686, widthMm: 295 };

    if (!Array.isArray(wireCalcData) || wireCalcData.length < 5 || !hook) {
        return fallback;
    }

    const normalize = s => String(s ?? '').replace(/\s+/g, '');
    const candidates = isJibHook
        ? ['ジブ', '子', hook.rawLabel, hook.name]
        : [hook.name, hook.rawLabel, hook.type === 'child' ? '子' : '親'];
    const normalizedCandidates = candidates.map(normalize).filter(Boolean);

    let matchedRow = null;
    for (const candidate of normalizedCandidates) {
        for (let r = 4; r < wireCalcData.length; r++) {
            const label = normalize(wireCalcData[r]?.[0]);
            if (label === candidate) {
                matchedRow = wireCalcData[r];
                break;
            }
        }
        if (matchedRow) break;
    }

    if (!matchedRow) return fallback;

    const toPosMm = (colIdx, defVal) => {
        const n = Number(matchedRow[colIdx]);
        return Number.isFinite(n) && n > 0 ? n : defVal;
    };

    // B列は描画には使用しない
    return {
        heightMm:   toPosMm(2, fallback.heightMm),   // C列: フック高さ
        overwindMm: toPosMm(3, fallback.overwindMm), // D列: 過巻長さ（ワイヤー部分）
        widthMm:    toPosMm(4, fallback.widthMm)     // E列: フック幅
    };
}

function getBoomHeadDimensions() {
    const colAI = 34; // A=0 ... Z=25, AA=26 ... AI=34
    const rawW = Number(DDData?.[2]?.[colAI]); // AI3: 横
    const rawH = Number(DDData?.[3]?.[colAI]); // AI4: 縦

    const widthM  = Number.isFinite(rawW) && rawW > 0 ? (rawW > 20 ? rawW / 1000 : rawW) : null;
    const heightM = Number.isFinite(rawH) && rawH > 0 ? (rawH > 20 ? rawH / 1000 : rawH) : null;

    return {
        rawW: Number.isFinite(rawW) ? rawW : null,
        rawH: Number.isFinite(rawH) ? rawH : null,
        widthM,
        heightM
    };
}



const dialogPinState = new Map();
const PINNED_DIALOG_IDS = [
  "boom-angle-dialog",
  "outrigger-dialog",
  "hook-setting-dialog",
];

function getPinButton(dialogEl) {
  return dialogEl?.querySelector("[data-pin-button], .pin-toggle-btn, .pin-btn") || null;
}

function syncPinButtonVisual(dialogEl, isPinned) {
  const btn = getPinButton(dialogEl);
  if (!btn) return;

  const active = Boolean(isPinned);
  btn.dataset.pinned = String(active);
  btn.setAttribute("aria-pressed", String(active));
  btn.classList.toggle("pinned", active);
  btn.classList.toggle("is-pinned", active);
}

function setDialogPinSync(dialogEl, isPinned) {
  if (!dialogEl) return;
  const active = Boolean(isPinned);

  modalPinState.set(dialogEl, active);
  dialogEl.dataset.pinned = String(active);
  if (dialogEl.id) {
    dialogPinState.set(dialogEl.id, active);
  }
  if (dialogEl.id === "boom-angle-dialog") {
    isBoomDialogPinned = active;
  }

  const headerEl = dialogEl.querySelector(".popup-header, .dialog-tabs");
  if (headerEl) {
    headerEl.style.cursor = active ? "default" : "move";
  }

  syncPinButtonVisual(dialogEl, active);
}

function setDialogPinned(dialogId, isPinned) {
  const dialogEl = document.getElementById(dialogId);
  const nextState = Boolean(isPinned);
  dialogPinState.set(dialogId, nextState);
  if (dialogEl) {
    dialogEl.dataset.pinned = String(nextState);
    syncPinButtonVisual(dialogEl, nextState);
  }
}

function isDialogPinned(dialogId) {
  return Boolean(dialogPinState.get(dialogId));
}

function closeDialogByButton(dialogId) {
  const dialogEl = document.getElementById(dialogId);
  // ×ボタン押下時は必ずピン留めを解除してから閉じます
  setDialogPinned(dialogId, false);
  if (!dialogEl) return;
  if (typeof dialogEl.close === "function" && dialogEl.open) {
    dialogEl.close();
  } else {
    dialogEl.removeAttribute("open");
    dialogEl.classList.remove("is-open");
  }
}

function bindDialogPinAndCloseEvents() {
  PINNED_DIALOG_IDS.forEach((dialogId) => {
    const dialogEl = document.getElementById(dialogId);
    if (!dialogEl) return;

    setDialogPinned(dialogId, false);

    const pinBtn = getPinButton(dialogEl);
    pinBtn?.addEventListener("click", (event) => {
      event.stopPropagation();
      setDialogPinned(dialogId, !isDialogPinned(dialogId));
    });

    const closeBtn = dialogEl.querySelector("[data-close-button], .dialog-close-btn");
    closeBtn?.addEventListener("click", (event) => {
      event.stopPropagation();
      closeDialogByButton(dialogId);
    });

    // ピン留めON時は外部クリックで閉じません
    dialogEl.addEventListener("click", (event) => {
      if (event.target === dialogEl && !isDialogPinned(dialogId)) {
        closeDialogByButton(dialogId);
      }
    });
  });
}

let ratingLimitPercent = 100; // 初期値: 100%

function normalizeLimitPercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 100;
  return Math.min(100, Math.max(1, Math.round(num * 10) / 10));
}

// 小数点を含めて最大4文字（0以下・空・非数値は ""）
function formatTonFourChars(value) {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "";

  // まず最大4文字（例: 0.62 -> "0.62", 10.23 -> "10.2", 100.4 -> "100"）
  let text = String(Number(num.toFixed(3)));
  if (text.length > 4) {
    // 小数点位置に応じて四捨五入してから4文字以内に収める
    const intPart = String(Math.trunc(num));
    if (intPart.length >= 4) {
      text = String(Math.round(num)).slice(0, 4);
    } else {
      const decimals = Math.max(0, 4 - intPart.length - 1); // '.' 分を引く
      text = Number(num.toFixed(decimals)).toString();
      if (text.length > 4) {
        text = text.slice(0, 4).replace(/\.$/, "");
      }
    }
  }
  return text;
}

function getLimitedRatedLoad(rawWeight) {
  const capped = typeof applyRatingCaps === "function" ? applyRatingCaps(rawWeight) : rawWeight;
  if (capped === "" || capped === null || capped === undefined || !Number.isFinite(Number(capped))) {
    return {
      cappedValue: "",
      limitedValue: NaN,
      formattedText: "",
    };
  }

  const limited = Number(capped) * (ratingLimitPercent / 100);
  return {
    cappedValue: capped,
    limitedValue: limited,
    formattedText: formatTonFourChars(limited),
  };
}

function renderRatingLimitBadge() {
  const badgeEl = document.getElementById("rating-limit-badge");
  if (!badgeEl) return;

  badgeEl.hidden = false;
  badgeEl.textContent = ratingLimitPercent < 100
    ? `${ratingLimitPercent}%`
    : "100%";
  badgeEl.classList.toggle("is-limited", ratingLimitPercent < 100);
}

function applyRatingLimitPercent(nextPercent) {
  ratingLimitPercent = normalizeLimitPercent(nextPercent);
  renderRatingLimitBadge();
  // ▼ 変更：recalculateAndRenderLoad() を既存の MaxWeit() に置換
  if (typeof MaxWeit === "function") {
    MaxWeit();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const openBtn = document.getElementById("rating-limit-badge") || document.getElementById("open-limit-modal-btn");
  const dialog = document.getElementById("rating-limit-dialog");
  const inputEl = document.getElementById("rating-limit-input");
  const cancelBtn = document.getElementById("rating-limit-cancel");
  const formEl = document.getElementById("rating-limit-form");

  dialog?.addEventListener("click", (e) => {
    if (e.target === dialog) {
      dialog.close();
    }
  });

  openBtn?.addEventListener("click", () => {
    if (!dialog) return;
    if (inputEl) inputEl.value = String(ratingLimitPercent);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  });

  dialog?.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = Number(btn.dataset.preset);
      if (inputEl) inputEl.value = String(val);
      applyRatingLimitPercent(val);
      dialog.close();
    });
  });

  cancelBtn?.addEventListener("click", () => dialog?.close());

  formEl?.addEventListener("submit", (e) => {
    e.preventDefault();
    applyRatingLimitPercent(inputEl?.value ?? 100);
    dialog?.close();
  });

  document.getElementById("hook-setting-close-btn")?.addEventListener("click", (e) => {
  e.stopPropagation();
  closeHookDialog();
});

document.getElementById("close-boom-angle-dialog")?.addEventListener("click", (e) => {
  e.stopPropagation();
  closeBoomDialog();
});

  renderRatingLimitBadge();
});

const cwOpenBtn = document.getElementById("counterweight-button");
  const cwDialog = document.getElementById("counterweight-dialog");
  const cwCloseBtn = document.getElementById("counterweight-close-btn");
  const cwSelect = document.getElementById("counterweight-select");
  const cwForm = document.getElementById("counterweight-form");

cwOpenBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!cwDialog || Number(hasCounterweight) === 0) {
      cwOpenBtn?.blur();
      return;
    }
    syncCounterweightUI();
    if (typeof cwDialog.showModal === "function") cwDialog.showModal();
    else cwDialog.setAttribute("open", "");
  });

  cwCloseBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    cwDialog?.close();
  });

  cwDialog?.addEventListener("click", (e) => {
    if (e.target === cwDialog) {
      cwDialog.close();
    }
  });

  cwForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    selectedCW = cwSelect?.value ?? "0";
    syncCounterweightUI();
    cwDialog?.close();
  });