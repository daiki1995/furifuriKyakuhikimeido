// --- ゲーム定数 ---
const GAME_DURATION = 60; // ゲーム時間 (秒)
const APPEAL_NEEDED = 100; // 集客に必要なアピールゲージの最大値
const CLICK_POWER = 10; // 1クリックで増えるアピール量
const BASE_SPEED = 0.08; // 基本移動速度 (px/ms) - 0.05から0.08に増加
const MAX_SPEED_MULTIPLIER = 10; // 最大速度倍率（6から10に増加）

// --- ゲーム状態変数 ---
let timeRemaining = GAME_DURATION;
let collectedCount = 0;
let sales = 0;
let isGameRunning = false;
let passerbyID = 0;
let penaltyLevel = 0;

// --- DOM要素 ---
const street = document.getElementById('street');
const timeDisplay = document.getElementById('time');
const collectedDisplay = document.getElementById('collected-count');
const salesDisplay = document.getElementById('sales');
const frifuriButton = document.getElementById('frifuri-button');
const gameMessage = document.getElementById('game-message');

// --- 通行人クラスの定義 ---
class Passerby {
    constructor() {
        this.id = 'p-' + passerbyID++;
        this.element = document.createElement('div');
        this.element.className = 'passerby';
        
        // 時間経過による難易度調整（残り時間が少ないほど速い客が出る）
        const gameProgress = (GAME_DURATION - timeRemaining) / GAME_DURATION; // 0〜1の進行度
        const minSpeedMultiplier = 1 + gameProgress * 3; // 最小速度を徐々に上げる（1〜4倍）
        
        // ランダムな速度を設定（最小速度〜最大速度）
        this.speedMultiplier = minSpeedMultiplier + Math.random() * (MAX_SPEED_MULTIPLIER - minSpeedMultiplier);
        this.speed = BASE_SPEED * this.speedMultiplier;
        
        // 速度に応じた得点（速い人ほど高得点）
        this.value = Math.floor(50 + (this.speedMultiplier - 1) * 30); // 50〜320点
        
        // 速度に応じて画像を変更
        let customerImage = '';
        if (this.speedMultiplier > 5) {
            customerImage = '<img src="hard.png" alt="速い人" style="width: 40px; height: 40px; object-fit: contain;">'; // 速い人
        } else if (this.speedMultiplier > 2.5) {
            customerImage = '<img src="normal.png" alt="普通の人" style="width: 40px; height: 40px; object-fit: contain;">'; // 普通の人
        } else {
            customerImage = '<img src="easy.png" alt="遅い人" style="width: 40px; height: 40px; object-fit: contain;">'; // 遅い人
        }
        
        this.element.innerHTML = `${customerImage}<div class="appeal-bar"></div><div class="value-display">${this.value}pt</div>`;
        this.appeal = 0; // 現在のアピールゲージ
        this.isCollected = false;

        // 初期位置 (画面右外)
        this.x = street.clientWidth; 
        this.element.style.left = this.x + 'px';
        
        street.appendChild(this.element);
    }

    // 移動処理
    move(deltaTime) {
        this.x -= this.speed * deltaTime;
        this.element.style.left = this.x + 'px';

        // 画面外に出たら削除
        if (this.x < -30 && !this.isCollected) {
            this.remove();
        }
    }

    // アピール加算
    addAppeal() {
        if (this.isCollected) return;

        this.appeal += CLICK_POWER;
        this.updateAppealBar();
        
        // 集客成功判定
        if (this.appeal >= APPEAL_NEEDED) {
            this.collect();
        }
    }
    
    // ゲージの更新
    updateAppealBar() {
        const bar = this.element.querySelector('.appeal-bar');
        const width = Math.min(100, (this.appeal / APPEAL_NEEDED) * 100);
        bar.style.width = width + '%';
    }

    // 集客成功
    collect() {
        this.isCollected = true;
        collectedCount++;
        sales += this.value;
        this.element.innerHTML = `<img src="gokitaku.png" alt="ご帰宅" style="width: 40px; height: 40px; object-fit: contain;"><br>+${this.value}pt`;
        this.element.style.backgroundColor = '#ffc0cb'; // ピンクに変更
        
        // 成功した通行人はゆっくり画面外へ
        setTimeout(() => this.remove(), 1500); 
    }

    // 要素の削除
    remove() {
        street.removeChild(this.element);
        passerbyList = passerbyList.filter(p => p.id !== this.id);
    }
}

// --- メインゲームループ ---

let passerbyList = [];
let lastTime = 0;
let spawnTimer = 0;

function gameLoop(timestamp) {
    if (!isGameRunning) return;

    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;

    // 1. 通行人の移動と処理
    passerbyList.forEach(p => p.move(deltaTime));

    // 2. 通行人の生成（終盤になるほど頻繁に生成）
    const gameProgress = (GAME_DURATION - timeRemaining) / GAME_DURATION;
    const spawnInterval = 2000 - (gameProgress * 1000); // 2秒から1秒に短縮
    
    spawnTimer += deltaTime;
    if (spawnTimer >= spawnInterval) {
        passerbyList.push(new Passerby());
        spawnTimer = 0;
    }

    // 3. 時間の更新（1秒ごと）
    const currentSecond = Math.floor(timestamp / 1000);
    const lastSecond = Math.floor((timestamp - deltaTime) / 1000);
    
    if (currentSecond !== lastSecond) {
        timeRemaining--;
        if (timeDisplay) timeDisplay.textContent = timeRemaining;
        
        if (timeRemaining <= 0) {
            endGame();
            return;
        }
    }

    // 4. 統計の更新
    updateStats();

    requestAnimationFrame(gameLoop);
}

// --- イベントリスナー ---

if (frifuriButton) {
    frifuriButton.addEventListener('click', () => {
        if (!isGameRunning) {
            startGame();
            return;
        }
        
        // 画面内の通行人全員にアピール
        passerbyList.forEach(p => p.addAppeal());
        
        // メイドをフリフリさせるアニメーション
        frifuriButton.style.transform = 'scale(0.95)';
        setTimeout(() => frifuriButton.style.transform = 'scale(1)', 50);
        
        updateStats();
    });
}

// --- UI更新 ---
function updateStats() {
    if (collectedDisplay) collectedDisplay.textContent = collectedCount;
    if (salesDisplay) salesDisplay.textContent = sales;
}

// --- ゲーム制御 ---
function startGame() {
    isGameRunning = true;
    timeRemaining = GAME_DURATION;
    collectedCount = 0;
    sales = 0;
    penaltyLevel = 0;
    passerbyList = [];
    spawnTimer = 0;
    
    // 既存の通行人を削除
    const existingPasserby = document.querySelectorAll('.passerby');
    existingPasserby.forEach(p => p.remove());
    
    // スタート画面とリザルト画面を隠す
    hideStartScreen();
    hideResultScreen();
    
    if (gameMessage) gameMessage.classList.add('hidden');
    if (frifuriButton) frifuriButton.textContent = 'フリフリアピール！';
    
    updateStats();
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function endGame() {
    isGameRunning = false;
    showResultScreen();
}

// メイドとしての評価を計算
function calculateMaidRating() {
    let rating = '';
    let comment = '';
    
    if (sales >= 2000) {
        rating = 'SSS級メイド 🌟✨';
        comment = '完璧なおもてなしです！お客様が感動してリピーターになること間違いなし！';
    } else if (sales >= 1500) {
        rating = 'SS級メイド 🌟';
        comment = '素晴らしいメイドスキルです！お客様の満足度も非常に高いです！';
    } else if (sales >= 1200) {
        rating = 'S級メイド ⭐';
        comment = '優秀なメイドです！お客様に愛されるメイドさんですね♪';
    } else if (sales >= 800) {
        rating = 'A級メイド 💖';
        comment = '良いメイドです！もう少し頑張れば一流メイドになれそう！';
    } else if (sales >= 400) {
        rating = 'B級メイド 💕';
        comment = '普通のメイドです。まだまだ伸びしろがありますね！';
    } else {
        rating = 'C級メイド 😅';
        comment = 'メイド修行が必要です...もっと積極的にアピールしましょう！';
    }
    
    return { rating, comment };
}

// リザルト画面を表示
function showResultScreen() {
    const evaluation = calculateMaidRating();
    
    // 既存のメッセージ要素を隠す
    if (gameMessage) gameMessage.classList.add('hidden');
    
    // リザルト画面のHTML
    const resultHTML = `
        <div id="result-screen" style="
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: linear-gradient(135deg, #ff9a9e 0%, #fecfef 50%, #fecfef 100%);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 1000;
        ">
            <div style="
                background: white;
                padding: 30px;
                border-radius: 20px;
                box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                text-align: center;
                max-width: 400px;
                width: 90%;
                border: 3px solid #ff69b4;
            ">
                <h2 style="color: #ff1493; margin: 0 0 20px 0; font-size: 28px;">
                    🎀 お疲れ様でした！ 🎀
                </h2>
                
                <div style="background: #fff0f5; padding: 15px; border-radius: 10px; margin: 15px 0;">
                    <h3 style="color: #ff69b4; margin: 0 0 10px 0;">📊 今日の成果</h3>
                    <p style="margin: 5px 0; font-size: 18px;"><strong>集客人数:</strong> ${collectedCount}人</p>
                    <p style="margin: 5px 0; font-size: 18px;"><strong>売上:</strong> ${sales}円</p>
                </div>
                
                <div style="background: #f0f8ff; padding: 15px; border-radius: 10px; margin: 15px 0;">
                    <h3 style="color: #4169e1; margin: 0 0 10px 0;">👑 メイド評価</h3>
                    <h4 style="color: #ff1493; margin: 10px 0; font-size: 24px;">${evaluation.rating}</h4>
                    <p style="margin: 10px 0; font-size: 14px; line-height: 1.4;">${evaluation.comment}</p>
                </div>
                
                <button id="restart-button" style="
                    background: linear-gradient(45deg, #ff69b4, #ff1493);
                    color: white;
                    border: none;
                    padding: 15px 30px;
                    border-radius: 25px;
                    font-size: 18px;
                    cursor: pointer;
                    margin-top: 20px;
                    box-shadow: 0 4px 15px rgba(255,20,147,0.3);
                    transition: transform 0.2s;
                " onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
                    🌟 もう一度頑張る！
                </button>
            </div>
        </div>
    `;
    
    // リザルト画面をDOMに追加
    document.body.insertAdjacentHTML('beforeend', resultHTML);
    
    // 再スタートボタンのイベントリスナー
    document.getElementById('restart-button').addEventListener('click', () => {
        hideResultScreen();
        startGame();
    });
    
    // フリフリボタンのテキストを変更
    if (frifuriButton) frifuriButton.textContent = 'もう一度プレイ！';
}

// スタート画面を表示
function showStartScreen() {
    const startHTML = `
        <div id="start-screen" style="
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-image: url('start.png');
            background-size: cover;
            background-position: center;
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 1000;
        ">
            <div style="
                background: rgba(255, 255, 255, 0.95);
                padding: 40px;
                border-radius: 20px;
                box-shadow: 0 15px 35px rgba(0,0,0,0.4);
                text-align: center;
                max-width: 500px;
                width: 90%;
                border: 4px solid #ff69b4;
            ">
                <h1 style="color: #ff1493; margin: 0 0 20px 0; font-size: 32px; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">
                    🎀 フリフリ客引きメイド 🎀
                </h1>
                
                <div style="background: #fff0f5; padding: 20px; border-radius: 15px; margin: 20px 0; border: 2px solid #ffb6c1;">
                    <h2 style="color: #ff69b4; margin: 0 0 15px 0; font-size: 20px;">💖 ゲームの遊び方</h2>
                    <div style="text-align: left; font-size: 14px; line-height: 1.6; color: #333;">
                        <p><strong>🎯 目標:</strong> 通りを歩く人々をメイドカフェに集客しよう！</p>
                        <p><strong>🖱️ 操作:</strong> 「フリフリアピール！」ボタンをクリックしてお客様にアピール</p>
                        <p><strong>⚡ お客様の種類:</strong></p>
                        <ul style="margin: 5px 0 10px 20px; padding: 0;">
                            <li>🟢 遅い人 (50-100pt) - 集客しやすい</li>
                            <li>🟡 普通の人 (100-200pt) - 標準的な難易度</li>
                            <li>🔴 速い人 (200-320pt) - 難しいが高得点！</li>
                        </ul>
                        <p><strong>⏰ 制限時間:</strong> 60秒間でどれだけ稼げるかな？</p>
                        <p><strong>🌟 コツ:</strong> 終盤になるほど速いお客様が増えるよ！</p>
                    </div>
                </div>
                
                <button id="game-start-button" style="
                    background: linear-gradient(45deg, #ff69b4, #ff1493);
                    color: white;
                    border: none;
                    padding: 20px 40px;
                    border-radius: 30px;
                    font-size: 20px;
                    font-weight: bold;
                    cursor: pointer;
                    margin-top: 20px;
                    box-shadow: 0 6px 20px rgba(255,20,147,0.4);
                    transition: all 0.3s;
                    text-shadow: 1px 1px 2px rgba(0,0,0,0.3);
                " onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 8px 25px rgba(255,20,147,0.6)'" 
                   onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 6px 20px rgba(255,20,147,0.4)'">
                    🚀 ゲームスタート！
                </button>
            </div>
        </div>
    `;
    
    // スタート画面をDOMに追加
    document.body.insertAdjacentHTML('beforeend', startHTML);
    
    // ゲームスタートボタンのイベントリスナー
    document.getElementById('game-start-button').addEventListener('click', () => {
        startGame();
    });
}

// スタート画面を隠す
function hideStartScreen() {
    const startScreen = document.getElementById('start-screen');
    if (startScreen) {
        startScreen.remove();
    }
}

// リザルト画面を隠す
function hideResultScreen() {
    const resultScreen = document.getElementById('result-screen');
    if (resultScreen) {
        resultScreen.remove();
    }
}

// 起動時の初期化
document.addEventListener('DOMContentLoaded', () => {
    updateStats();
    if (frifuriButton) frifuriButton.textContent = 'ゲームスタート！';
    
    // メイド画像を配置
    setupMaidImage();
    
    // スタート画面を表示
    showStartScreen();
});

// メイド画像を配置する関数
function setupMaidImage() {
    // 「メイド」というテキストを探して画像に置き換え
    const maidTextElements = document.querySelectorAll('*');
    
    maidTextElements.forEach(element => {
        if (element.textContent && element.textContent.includes('メイド') && element.children.length === 0) {
            // テキストノードを画像に置き換え
            const img = document.createElement('img');
            img.src = 'maid.png';
            img.alt = 'メイド';
            img.style.width = '60px';
            img.style.height = '60px';
            img.style.objectFit = 'contain';
            img.style.verticalAlign = 'middle';
            
            // テキストを画像に置き換え
            element.innerHTML = element.innerHTML.replace('メイド', img.outerHTML);
        }
    });
    
    // または、特定のIDやクラスがある場合はそれを直接指定
    const maidElement = document.querySelector('.maid-character, #maid-character');
    if (maidElement) {
        maidElement.innerHTML = '<img src="maid.png" alt="メイド" style="width: 60px; height: 60px; object-fit: contain;">';
    }
}