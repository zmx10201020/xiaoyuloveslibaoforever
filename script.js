// ========== 全局配置 ==========
const BIRTHDAY_BUBBLES = [
  "生日快乐呀！", "莉宝最美！", "晓宝最美！", "爱你一辈子！", "是莉宝呀！",
  "莉宝要开心哦！", "勇敢做自己！", "莉宝最棒了！", "小宇爱莉宝！", "大猪蹄生日快乐！",
  "不要跟莉宝分开！", "让我再爱你一遍！", "你要认真爱我哦！", "幸福999！", "宝宝不要生气啦！",
  "莉宝最乖啦！", "嘿嘿！", "莉宝会嫁我对吗？", "想带你去看海！", "我知道错了！"
];

const BGM_LIST = [
  "assets/audios/bgm1.mp3", // 页面0
  "assets/audios/bgm1.mp3", // 页面1
  "assets/audios/bgm1.mp3", // 页面2
  "assets/audios/bgm3.mp3", // 页面3
  "assets/audios/bgm3.mp3", // 页面4
  "assets/audios/bgm4.mp3"  // 页面5
];
// ========== Supabase 配置 ==========
const SUPABASE_URL = 'YOUR_SUPABASE_URL_HERE';  // 替换为您的 Project URL
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_KEY_HERE';  // 替换为您的 anon key
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const BUCKET_NAME = 'birthday_uploads';

// ========== 全局变量 ==========
let isLogin = false;
let currentPage = 0;
let bubbleInterval = null;
let microphoneStream = null;
let bgmWasPlaying = false;
let bgmInitialized = false;
let audioContext = null;
let analyser = null;
let mediaStreamSource = null;
let dataArray = null;
// 新增：全局计时器变量
let loveTimerInterval = null; // 实时计时器引用
// DOM元素
const bgm = document.getElementById("bgm");
const voiceAudio = document.getElementById("voiceAudio");
const bgmToggle = document.getElementById("bgmToggle");
const bgmVolume = document.getElementById("bgmVolume");
const voiceToggle = document.getElementById("voiceToggle");
const voiceProgress = document.getElementById("voiceProgress");
const voiceVolume = document.getElementById("voiceVolume");
const currentTime = document.getElementById("currentTime");
const totalTime = document.getElementById("totalTime");
const loveDaysCalc = document.getElementById("loveDaysCalc");
const loveDaysDisplay = document.getElementById("loveDaysDisplay");
const nextPageBtn = document.getElementById("nextPageBtn");

// 用户ID
const userId = localStorage.getItem("userId") || `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
localStorage.setItem("userId", userId);

// ========== 初始化应用 ==========

function initApp() {
  console.log("🎂 莉宝生日网站初始化...");
  
  // 检查登录状态
  if (localStorage.getItem("admin") === "ok") {
    isLogin = true;
    console.log("✅ 检测到已登录状态");
  }
  
  // 初始化权限
  initPermissions();
  
  // 初始化音频
  initAudio();
  
  // 初始化事件监听
  initEventListeners();
  
  // 立即计算在一起天数
  const days = countLoveDays();
  console.log("当前在一起天数:", days, "天");
  
  
 // *** 替换旧的计时器管理逻辑（从这里开始替换）***
  // 保存原始页面跳转函数
  const originalGoToPage = window.goToPage;
  
  // 重写页面跳转函数，集成计时器管理
window.goToPage = function(pageNumber) {
  // 1. 停止可能存在的实时计时器
  if (loveTimerInterval) {
    clearInterval(loveTimerInterval);
    loveTimerInterval = null;
    console.log("⏹️ 实时计时器已停止");
  }
  
  // 2. 调用原始函数执行页面切换
  originalGoToPage(pageNumber);
  
  // 3. 如果跳转到页面5，则在页面切换并稳定后启动计时器
  if (pageNumber === 5) {
    // 使用 setTimeout 确保 DOM 更新和背景音乐切换初步完成
    setTimeout(() => {
      updateLoveTimer(); // 立即更新一次
      loveTimerInterval = setInterval(updateLoveTimer, 1000);
      console.log("✅ 实时计时器已启动（页面5）");
    }, 100); // 一个短暂的延迟
  }
};
  // *** 替换结束 ***
  
 
};

// ========== 通用视频播放函数 (用于视频墙和最爱莉宝) ==========
// ========== 通用视频播放函数 (用于视频墙和最爱莉宝) ==========
function playVideoInModal(videoUrl, videoName = "视频") {
  // 记录并暂停背景音乐
  bgmWasPlaying = !bgm.paused;
  if (bgmWasPlaying) {
    bgm.pause();
  }
  
  const modal = document.getElementById("videoModal");
  const modalBody = document.getElementById("videoModalBody");
  
  if (!modal || !modalBody) return;
  
  // 生成视频播放器HTML
  modalBody.innerHTML = `
    <div class="video-player">
      <video controls autoplay id="dynamicVideoPlayer">
        <source src="${videoUrl}" type="video/mp4">
        您的浏览器不支持视频播放
      </video>
      <p class="video-caption">🎬 正在播放: ${videoName}</p>
    </div>
  `;
  
  modal.style.display = "flex";
  document.body.style.overflow = "hidden";
  
  // 监听视频结束，自动关闭弹窗
  const video = document.getElementById("dynamicVideoPlayer");
  if (video) {
    video.addEventListener("ended", function() {
      closeVideoModal(); // 关闭视频弹窗
    });
  }
}
function initAudio() {
  // 设置默认音量
  bgm.volume = 0.7;
  voiceAudio.volume = 0.7;
  
  // 背景音乐控制
  bgmToggle.addEventListener("click", toggleBGM);
  bgmVolume.addEventListener("input", function() {
    bgm.volume = this.value;
  });
  
  // 录音控制
  voiceAudio.addEventListener("loadedmetadata", function() {
    totalTime.textContent = formatTime(voiceAudio.duration);
  });
  
  voiceAudio.addEventListener("timeupdate", function() {
    const progress = (voiceAudio.currentTime / voiceAudio.duration) * 100 || 0;
    voiceProgress.value = progress;
    currentTime.textContent = formatTime(voiceAudio.currentTime);
  });
  
  voiceProgress.addEventListener("input", function() {
    const time = (this.value / 100) * voiceAudio.duration;
    voiceAudio.currentTime = time;
  });
  
  voiceVolume.addEventListener("input", function() {
    voiceAudio.volume = this.value;
  });
  
  // 优化自动播放策略：在页面点击时初始化
  document.addEventListener("click", function initBGMOnClick() {
    if (!bgmInitialized && currentPage > 0) {
      bgm.play().then(() => {
        bgmInitialized = true;
        bgmToggle.textContent = "🔇";
        console.log("✅ 通过点击事件初始化背景音乐");
      }).catch(e => {
        console.log("❌ 背景音乐播放需要用户交互");
      });
    }
    // 移除事件监听
    document.removeEventListener("click", initBGMOnClick);
  });
}
function toggleBGM() {
  if (bgm.paused) {
    bgm.play().then(() => {
      bgmToggle.textContent = "🔇";
      bgmInitialized = true;
    }).catch(e => {
      showMessage("请点击页面任意位置后重试", "error");
    });
  } else {
    bgm.pause();
    bgmToggle.textContent = "🔈";
  }
}

function toggleVoice() {
  const voiceIcon = document.getElementById("voiceIcon");
  if (voiceAudio.paused) {
    voiceAudio.play().then(() => {
      voiceIcon.textContent = "⏸️";
    }).catch(e => {
      showMessage("录音播放失败，请检查音频文件", "error");
    });
  } else {
    voiceAudio.pause();
    voiceIcon.textContent = "▶️";
  }
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function initEventListeners() {
  // 文件上传
  document.getElementById("photoUpload")?.addEventListener("change", handlePhotoUpload);
  document.getElementById("videoUpload")?.addEventListener("change", handleVideoUpload);
  
  // 键盘事件
  document.addEventListener("keydown", function(e) {
    if (e.key === "Escape") {
      closeAllModals();
    }
  });
  
  // 页面点击初始化背景音乐
  document.addEventListener("click", function() {
    if (!bgmInitialized && currentPage > 0) {
      bgm.play().then(() => {
        bgmInitialized = true;
        bgmToggle.textContent = "🔇";
      }).catch(e => {
        console.log("背景音乐播放需要用户交互");
      });
    }
  });
}

// ========== 权限控制 ==========
function initPermissions() {
  const wishInput = document.getElementById("wishInput");
  if (wishInput) {
    wishInput.disabled = !isLogin;
    wishInput.placeholder = isLogin ? "写下你的心愿..." : "请先登录（密码：生日）";
  }
  
  // 更新UI显示登录状态
  updateLoginUI();
}

function updateLoginUI() {
  const loginStatus = document.querySelector(".login-status");
  if (loginStatus) {
    loginStatus.textContent = isLogin ? "👑 管理员模式" : "👤 游客模式";
    loginStatus.style.color = isLogin ? "#ff5a95" : "#666";
  }
}

// ========== 登录功能 ==========
function checkPassword() {
  const passwordInput = document.getElementById("password");
  const password = passwordInput.value.trim();
  
  console.log("输入的密码:", password, "期望密码: 20070306");
  
  if (password === "20070306") {
    isLogin = true;
    localStorage.setItem("admin", "ok");
    initPermissions();
    showMessage("🎉 密码正确！欢迎进入莉宝的生日会！", "success");
    
    // 在跳转前尝试播放背景音乐
    try {
      bgm.play().then(() => {
        console.log("✅ 背景音乐在密码验证后开始播放");
        bgmInitialized = true;
        bgmToggle.textContent = "🔇";
      }).catch(e => {
        console.log("❌ 密码验证后背景音乐播放失败，将在页面1重试:", e);
      });
    } catch (error) {
      console.log("❌ 播放背景音乐时出错:", error);
    }
    
    setTimeout(() => goToPage(1), 1000);
  } else if (password === "") {
    showMessage("请输入密码", "error");
  } else {
    showMessage("❌ 密码错误，请重新输入", "error");
    passwordInput.value = "";
    passwordInput.focus();
  }
}

function skipLogin() {
  isLogin = false;
  localStorage.removeItem("admin");
  initPermissions();
  showMessage("👋 欢迎访客！部分功能受限，如需完整功能请输入密码。", "info");
  goToPage(1);
}

// ========== 页面导航 ==========
function goToPage(pageNumber) {
  // 【修改1】：添加边界检查，确保 pageNumber 有效
  const totalPages = 6; // 您的网站有 page0 到 page5，共6页
  if (pageNumber < 0 || pageNumber >= totalPages) {
    console.error(`❌ 页面编号 ${pageNumber} 超出范围 (0-${totalPages-1})，导航被阻止。`);
    return; // 直接返回，不执行任何切换
  }
  
  console.log(`切换到页面 ${pageNumber}`);
  // 停止气泡动画
  if (bubbleInterval) {
    clearInterval(bubbleInterval);
    bubbleInterval = null;
  }
  
  // 停止麦克风监听
  stopMicrophone();
  
  // 停止录音播放
  if (!voiceAudio.paused) {
    voiceAudio.pause();
    document.getElementById("voiceIcon").textContent = "▶️";
  }
  
  // 切换页面显示
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });
  
  const targetPage = document.getElementById(`page${pageNumber}`);
  if (targetPage) {
    targetPage.classList.add("active");
    currentPage = pageNumber;
     // === 新增代码：确保从页面0成功跳转后，背景音乐准备就绪 ===
    if (pageNumber === 1) {
      // 设置一个标志，表示背景音乐系统已就绪，可以响应播放请求
      bgmInitialized = true;
      console.log("✅ 已进入页面1，背景音乐系统已准备");
    }
    // === 新增结束 ===
    // 切换背景音乐
    if (BGM_LIST[pageNumber]) {
    switchBGM(BGM_LIST[pageNumber]);
  } else {
    console.warn(`⚠️  BGM_LIST 中未找到页面 ${pageNumber} 对应的背景音乐。`);
  }
    
    // 如果是吹蜡烛页面，初始化麦克风
    if (pageNumber === 1) {
      setTimeout(initMicrophone, 500);
      
      // 确保背景音乐在页面1播放
      setTimeout(() => {
        if (bgm.paused && bgmInitialized) {
          bgm.play().catch(e => {
            console.log("页面1背景音乐播放失败:", e);
          });
        }
      }, 100);
    }
    
    // 如果是心愿墙页面，强制重新计算并更新天数
    if (pageNumber === 5) {
      // 立即计算并更新天数
      setTimeout(() => {
        const days = countLoveDays();
        console.log("切换到心愿墙，重新计算天数:", days, "天");
      }, 100);
      initPermissions();
    }
    
    // 滚动到顶部
     window.scrollTo(0, 0);
  } else {
    // 【修改3】：如果目标页面不存在，也给出错误提示
    console.error(`❌ 找不到ID为 'page${pageNumber}' 的页面元素。`);
  }
}
  

function switchBGM(src) {
  if (!src || bgm.src.includes(src)) return;
  
  const wasPlaying = !bgm.paused;
  const currentTime = bgm.currentTime;
  
  bgm.pause();
  bgm.src = src;
  bgm.volume = bgmVolume.value;
  
  // 如果之前正在播放或者背景音乐已初始化，则尝试播放
  if ((wasPlaying || bgmInitialized) && currentPage > 0) {
    bgm.currentTime = currentTime;
    bgm.play().catch(e => {
      console.log("背景音乐切换播放失败:", e);
      // 如果播放失败，设置一个标志，在用户下一次交互时播放
      bgmInitialized = false;
    });
  }
}
// ========== 吹蜡烛功能 ==========
function initMicrophone() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showMessage("您的浏览器不支持麦克风功能", "error");
    return;
  }
  
  navigator.mediaDevices.getUserMedia({ 
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    }
  })
  .then(stream => {
    microphoneStream = stream;
    
    try {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
      analyser = audioContext.createAnalyser();
      mediaStreamSource = audioContext.createMediaStreamSource(stream);
      
      mediaStreamSource.connect(analyser);
      analyser.fftSize = 256;
      dataArray = new Uint8Array(analyser.frequencyBinCount);
      
      // 更新麦克风状态显示
      const micText = document.querySelector(".mic-text");
      if (micText) micText.textContent = "麦克风已就绪，请吹气...";
      
      startBlowDetection();
    } catch (error) {
      console.error("音频上下文创建失败:", error);
      showMessage("音频处理初始化失败", "error");
    }
  })
  .catch(error => {
    console.error("麦克风访问失败:", error);
    showMessage("麦克风权限被拒绝，请点击'跳过吹蜡烛'继续", "error");
  });
}

function startBlowDetection() {
  function detectBlow() {
    if (!analyser || currentPage !== 1) {
      stopMicrophone();
      return;
    }
    
    analyser.getByteFrequencyData(dataArray);
    const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
    
    // 更新可视化
    updateMicVisualizer(average);
    
    // 检测到吹气（音量大于阈值）
    if (average > 30) {
      skipBlowCandles();
      stopMicrophone();
      return;
    }
    
    requestAnimationFrame(detectBlow);
  }
  
  detectBlow();
}

function updateMicVisualizer(volume) {
  const bars = document.querySelectorAll(".mic-visualizer .bar");
  if (!bars.length) return;
  
  const height = Math.min(30, (volume / 100) * 30);
  bars.forEach((bar, index) => {
    const delay = index * 0.1;
    const barHeight = height * (1 - delay * 0.3);
    bar.style.height = `${Math.max(5, barHeight)}px`;
    bar.style.animationDelay = `${delay}s`;
  });
}

function stopMicrophone() {
  if (microphoneStream) {
    microphoneStream.getTracks().forEach(track => track.stop());
    microphoneStream = null;
  }
  
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
  
  analyser = null;
  mediaStreamSource = null;
  dataArray = null;
}

function skipBlowCandles() {
  console.log("吹灭蜡烛");
  
  // 隐藏火焰
  document.querySelectorAll(".flame").forEach(flame => {
    flame.classList.remove("active");
    flame.style.opacity = "0";
  });
  
  // 显示生日快乐文字
  const birthdayText = document.getElementById("happyText");
  if (birthdayText) {
    birthdayText.style.display = "block";
    const letters = birthdayText.querySelectorAll(".text-effect");
    letters.forEach((letter, index) => {
      setTimeout(() => {
        letter.style.animation = "letterDrop 0.5s ease forwards";
      }, index * 100);
    });
  }
  
  // 启动气泡动画
  startBubbles();
  
  // 启用下一页按钮
  if (nextPageBtn) {
    nextPageBtn.disabled = false;
  }
  
  // 播放庆祝音效
  const celebrationAudio = new Audio();
  celebrationAudio.src = "assets/audios/celebration.mp3";
  celebrationAudio.volume = 0.3;
  celebrationAudio.play().catch(e => console.log("庆祝音效播放失败"));
  
  showMessage("🎉 蜡烛已吹灭！生日快乐！", "success");
}

function startBubbles() {
  if (bubbleInterval) {
    clearInterval(bubbleInterval);
  }
  
  const bubbleContainer = document.getElementById("bubbleContainer");
  if (!bubbleContainer) return;
  
  // 清除旧的泡泡
  const oldBubbles = bubbleContainer.querySelectorAll(".bubble");
  oldBubbles.forEach(bubble => bubble.remove());
  
  // 创建泡泡元素
  function createBubble() {
    const text = BIRTHDAY_BUBBLES[Math.floor(Math.random() * BIRTHDAY_BUBBLES.length)];
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;
    
    const left = Math.random() * 80 + 10;
    const top = Math.random() * 50 + 50;
    const size = Math.random() * 4 + 12;
    const opacity = Math.random() * 0.3 + 0.7;
    
    bubble.style.left = `${left}%`;
    bubble.style.top = `${top}px`;
    bubble.style.fontSize = `${size}px`;
    bubble.style.backgroundColor = `rgba(255, 255, 255, ${opacity})`;
    bubble.style.borderColor = `#ff${Math.floor(Math.random() * 100 + 155).toString(16)}${Math.floor(Math.random() * 100 + 155).toString(16)}`;
    
    bubbleContainer.appendChild(bubble);
    
    // 显示动画
    setTimeout(() => bubble.classList.add("show"), 10);
    
    // 隐藏并移除
    setTimeout(() => {
      bubble.classList.add("hide");
      setTimeout(() => {
        if (bubble.parentNode === bubbleContainer) {
          bubbleContainer.removeChild(bubble);
        }
      }, 600);
    }, 3000);
  }
  
  // 初始创建一些泡泡
  for (let i = 0; i < 5; i++) {
    setTimeout(createBubble, i * 200);
  }
  
  // 设置定时器持续创建泡泡
  bubbleInterval = setInterval(createBubble, 600);
  
  // 80秒后停止
  setTimeout(() => {
    if (bubbleInterval) {
      clearInterval(bubbleInterval);
      bubbleInterval = null;
    }
  }, 80000);
}

// ========== 相册功能 ==========
function openAlbum(albumNumber) {
  console.log(`打开相册 ${albumNumber}`);
  
  if (albumNumber === 4) {
    openVideoAlbum();
  } else {
    openPhotoAlbum(albumNumber);
  }
}

function openPhotoAlbum(albumNumber) {
  
  const modal = document.getElementById("albumModal");
  const modalBody = document.getElementById("albumModalBody");
  
  if (!modal || !modalBody) return;
  
  // 创建相册内容
  let content = '<div class="photo-grid">';
  for (let i = 1; i <= 9; i++) {
    const imgSrc = `assets/images/album${albumNumber}_${i}.jpg`;
    content += `
      <div class="photo-item">
        <img src="${imgSrc}" alt="相册${albumNumber} 图片${i}" onclick="viewImage('${imgSrc}')" loading="lazy">
      </div>
    `;
  }
  content += '</div>';
  
  modalBody.innerHTML = content;
  modal.style.display = "flex";
  document.body.style.overflow = "hidden";
}

function openVideoAlbum() {
  // 只有视频弹窗才暂停背景音乐
  bgmWasPlaying = !bgm.paused;
  if (bgmWasPlaying) {
    bgm.pause();
  }
  
  const modal = document.getElementById("videoModal");
  const modalBody = document.getElementById("videoModalBody");
  
  if (!modal || !modalBody) return;
  
  modalBody.innerHTML = `
    <div class="video-player">
      <video controls autoplay id="albumVideo">
        <source src="assets/videos/album4_video.mp4" type="video/mp4">
        您的浏览器不支持视频播放
      </video>
      <p class="video-caption">💖 最爱莉宝的专属视频</p>
    </div>
  `;
  
  modal.style.display = "flex";
  document.body.style.overflow = "hidden";
  
  // 监听视频结束
  const video = document.getElementById("albumVideo");
  if (video) {
    video.addEventListener("ended", function() {
      closeVideoModal();
    });
    
    // 确保视频正确加载和播放
    video.addEventListener("loadeddata", function() {
      console.log("视频尺寸:", video.videoWidth, "x", video.videoHeight);
    });
  }
}

// ========== 弹窗关闭功能 ==========
function closeModal() {
  const modal = document.getElementById("albumModal");
  if (modal) {
    modal.style.display = "none";
  }
  
  restoreBodyScroll();
}

function closeVideoModal() {
  const modal = document.getElementById("videoModal");
  if (modal) {
    modal.style.display = "none";
  }
  restoreBodyScroll();
  restoreBGM();
  
  // 清除视频元素
  const modalBody = document.getElementById("videoModalBody");
  if (modalBody) {
    modalBody.innerHTML = '';
  }
}

function closeAllModals() {
  const modals = document.querySelectorAll(".modal");
  modals.forEach(modal => {
    modal.style.display = "none";
  });
  restoreBGM();
  restoreBodyScroll();
}

function restoreBGM() {
  if (bgmWasPlaying) {
    bgm.play().then(() => {
      console.log("✅ 背景音乐已恢复");
    }).catch(e => {
      console.log("❌ 背景音乐恢复失败:", e);
    });
  }
  bgmWasPlaying = false; // 重置状态
}

function restoreBodyScroll() {
  document.body.style.overflow = "auto";
}

// ========== 图片查看 ==========
function viewImage(src) {
  const modal = document.createElement("div");
  modal.className = "image-viewer";
  modal.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
    cursor: pointer;
  `;
  
  modal.innerHTML = `
    <img src="${src}" style="max-width: 90%; max-height: 90%; object-fit: contain;">
    <button onclick="this.parentElement.remove()" style="
      position: absolute;
      top: 20px;
      right: 20px;
      background: #ff5a95;
      color: white;
      border: none;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      font-size: 24px;
      cursor: pointer;
    ">×</button>
  `;
  
  document.body.appendChild(modal);
  
  // 点击背景关闭
  modal.addEventListener("click", function(e) {
    if (e.target === this) {
      this.remove();
    }
  });
}

// ========== 下载功能 ==========
function downloadVoice() {
  if (!voiceAudio.src || voiceAudio.src.includes("blob:")) {
    showMessage("录音文件不存在", "error");
    return;
  }
  
  const link = document.createElement("a");
  link.href = voiceAudio.src;
  link.download = "小宇给莉宝的录音.mp3";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showMessage("开始下载录音...", "success");
}

function downloadImage(url) {
  if (!url || url.includes("blob:")) {
    showMessage("图片文件不存在", "error");
    return;
  }
  
  const link = document.createElement("a");
  link.href = url;
  link.download = `莉宝照片_${Date.now()}.jpg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showMessage("开始下载图片...", "success");
}

function downloadVideo(url) {
  if (!url || url.includes("blob:")) {
    showMessage("视频文件不存在", "error");
    return;
  }
  
  const link = document.createElement("a");
  link.href = url;
  link.download = `莉宝视频_${Date.now()}.mp4`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showMessage("开始下载视频...", "success");
}

// ========== 心愿单功能 ==========
async function submitWish() {
  const wishInput = document.getElementById("wishInput");
  const content = wishInput.value.trim();
  
  if (!content) {
    showMessage("请输入心愿内容", "error");
    return;
  }
  
  if (!isLogin) {
    showMessage("请先登录（密码是莉宝的农历生日）", "error");
    return;
  }
  
  try {
    const { error } = await supabase
      .from('wishes')
      .insert({
        content: escapeHtml(content),
        user_id: userId,
        created_at: new Date().toISOString()
      });
    
    if (error) throw error;
    
    wishInput.value = "";
    showMessage("心愿提交成功！✨", "success");
    
  } catch (error) {
    showMessage(`心愿提交失败: ${error.message}`, "error");
  }
}

async function openWishModal() {
  const modal = document.getElementById("wishModal");
  const modalBody = document.getElementById("wishModalBody");
  
  if (!modal || !modalBody) return;
  
  try {
    const { data: wishes, error } = await supabase
      .from('wishes')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    if (wishes.length === 0) {
      modalBody.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">还没有心愿，快写下第一个心愿吧！</p>';
    } else {
      let content = '<div class="wish-list">';
      wishes.forEach(wish => {
        const canDelete = isLogin || wish.user_id === userId;
        content += `
          <div class="wish-item">
            <div class="wish-content">${wish.content}</div>
            <div class="wish-meta">
              <span class="wish-time">${new Date(wish.created_at).toLocaleString()}</span>
              ${canDelete ? `<button class="delete-btn" onclick="deleteWish(${wish.id})">删除</button>` : ''}
            </div>
          </div>
        `;
      });
      content += '</div>';
      modalBody.innerHTML = content;
    }
  } catch (error) {
    console.error('加载心愿失败:', error);
    modalBody.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">加载心愿失败，请刷新重试</p>';
  }
  
  modal.style.display = "flex";
  document.body.style.overflow = "hidden";
}

function closeWishModal() {
  const modal = document.getElementById("wishModal");
  if (modal) {
    modal.style.display = "none";
  }
  restoreBodyScroll();
}

async function deleteWish(id) {
  if (!confirm("确定要删除这个心愿吗？")) return;
  
  try {
    const { error } = await supabase
      .from('wishes')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    showMessage("心愿已删除", "success");
    openWishModal(); // 刷新显示
    
  } catch (error) {
    showMessage(`删除失败: ${error.message}`, "error");
  }
}

// ========== 照片墙功能 ==========
// ========== 照片墙功能 ==========
async function handlePhotoUpload(event) {
  const files = event.target.files;
  if (!files.length) return;
  
  let uploadedCount = 0;
  const maxSize = 5 * 1024 * 1024; // 5MB
  
  // 使用 for...of 循环替代 Array.from(files).forEach
  for (const file of files) {
    if (file.size > maxSize) {
      showMessage(`图片 ${file.name} 大小超过5MB，已跳过`, "error");
      continue;
    }
    
    try {
      // 生成唯一文件名
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
      const filePath = `photos/${fileName}`;
      
      // 上传到 Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, file);
      
      if (uploadError) {
        showMessage(`图片 ${file.name} 上传失败: ${uploadError.message}`, "error");
        continue;
      }
      
      // 获取公开访问链接
      const { data: { publicUrl } } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(filePath);
      
      // 保存记录到数据库
      const { error: dbError } = await supabase
        .from('photos')
        .insert({
          url: publicUrl,
          name: file.name,
          user_id: userId,
          uploaded_at: new Date().toISOString()
        });
      
      if (dbError) {
        showMessage(`图片记录保存失败: ${dbError.message}`, "error");
        continue;
      }
      
      uploadedCount++;
      showMessage(`已上传: ${file.name}`, "success");
      
    } catch (error) {
      showMessage(`上传出错: ${error.message}`, "error");
    }
  }
  
  if (uploadedCount > 0) {
    showMessage(`成功上传 ${uploadedCount} 张照片`, "success");
  }
  
  // 清空输入框
  event.target.value = "";
}
async function openPhotoModal() {
  const modal = document.getElementById("photoWallModal");
  const modalContent = document.getElementById("photoWallContent");
  
  if (!modal || !modalContent) return;
  
  try {
    // 从 Supabase 数据库获取照片
    const { data: photos, error } = await supabase
      .from('photos')
      .select('*')
      .order('uploaded_at', { ascending: false });
    
    if (error) {
      console.error('获取照片失败:', error);
      modalContent.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">加载照片失败，请重试</p>';
    } else if (photos.length === 0) {
      modalContent.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">还没有照片，快上传第一张照片吧！</p>';
    } else {
      let content = '<div class="photo-wall-grid">';
      photos.forEach(photo => {
        const canDelete = isLogin || photo.user_id === userId;
        content += `
          <div class="wall-photo-item">
            <img src="${photo.url}" alt="${photo.name || '照片'}" onclick="viewImage('${photo.url}')">
            <div class="photo-actions">
              <button class="photo-action-btn" onclick="downloadImage('${photo.url}')">下载</button>
              ${canDelete ? `<button class="photo-action-btn delete" onclick="deletePhoto(${photo.id})">删除</button>` : ''}
            </div>
          </div>
        `;
      });
      content += '</div>';
      modalContent.innerHTML = content;
    }
  } catch (error) {
    console.error('打开照片墙出错:', error);
    modalContent.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">加载照片失败，请刷新重试</p>';
  }
  
  modal.style.display = "flex";
  document.body.style.overflow = "hidden";
}

function closePhotoWallModal() {
  const modal = document.getElementById("photoWallModal");
  if (modal) {
    modal.style.display = "none";
  }
  restoreBodyScroll();
}

async function deletePhoto(id) {
  if (!confirm("确定要删除这张照片吗？")) return;
  
  try {
    // 1. 先从数据库获取照片信息
    const { data: photo, error: fetchError } = await supabase
      .from('photos')
      .select('*')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    
    if (!photo) {
      showMessage("未找到要删除的照片", "error");
      return;
    }
    
    // 2. 从 URL 中提取文件路径
    // URL 格式: https://xxx.supabase.co/storage/v1/object/public/birthday_uploads/photos/filename.jpg
    const urlParts = photo.url.split('/');
    const fileName = urlParts[urlParts.length - 1];
    const filePath = `photos/${fileName}`;
    
    // 3. 从 Supabase Storage 删除文件
    const { error: storageError } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([filePath]);
    
    if (storageError) throw storageError;
    
    // 4. 从数据库删除记录
    const { error: dbError } = await supabase
      .from('photos')
      .delete()
      .eq('id', id);
    
    if (dbError) throw dbError;
    
    showMessage("照片已删除", "success");
    
    // 刷新照片墙显示
    openPhotoModal();
    
  } catch (error) {
    console.error('删除照片失败:', error);
    showMessage(`删除失败: ${error.message}`, "error");
  }
}

// ========== 留言板功能 ==========
async function submitMessage() {
  const messageInput = document.getElementById("messageInput");
  const content = messageInput.value.trim();
  
  if (!content) {
    showMessage("请输入留言内容", "error");
    return;
  }
  
  try {
    const { error } = await supabase
      .from('messages')
      .insert({
        content: escapeHtml(content),
        user_id: userId,
        created_at: new Date().toISOString()
      });
    
    if (error) throw error;
    
    messageInput.value = "";
    showMessage("留言提交成功！💬", "success");
    
  } catch (error) {
    showMessage(`留言提交失败: ${error.message}`, "error");
  }
}

async function openMessageModal() {
  const modal = document.getElementById("messageModal");
  const modalBody = document.getElementById("messageModalBody");
  
  if (!modal || !modalBody) return;
  
  try {
    const { data: messages, error } = await supabase
      .from('messages')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    if (messages.length === 0) {
      modalBody.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">还没有留言，快来留下第一条祝福吧！</p>';
    } else {
      let content = '<div class="message-list">';
      messages.forEach(message => {
        const canDelete = isLogin || message.user_id === userId;
        content += `
          <div class="message-item">
            <div class="message-content">${message.content}</div>
            <div class="message-meta">
              <span class="message-time">${new Date(message.created_at).toLocaleString()}</span>
              ${canDelete ? `<button class="delete-btn" onclick="deleteMessage(${message.id})">删除</button>` : ''}
            </div>
          </div>
        `;
      });
      content += '</div>';
      modalBody.innerHTML = content;
    }
    
  } catch (error) {
    modalBody.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">加载留言失败</p>';
  }
  
  modal.style.display = "flex";
  document.body.style.overflow = "hidden";
}

function closeMessageModal() {
  const modal = document.getElementById("messageModal");
  if (modal) {
    modal.style.display = "none";
  }
  restoreBodyScroll();
}

async function deleteMessage(id) {
  if (!confirm("确定要删除这条留言吗？")) return;
  
  try {
    const { error } = await supabase
      .from('messages')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    showMessage("留言已删除", "success");
    openMessageModal(); // 刷新显示
    
  } catch (error) {
    showMessage(`删除失败: ${error.message}`, "error");
  }
}

// ========== 视频墙功能 ==========
function handleVideoUpload(event) {
async function handleVideoUpload(event) {
  const files = event.target.files;
  if (!files.length) return;
  
  let uploadedCount = 0;
  const maxSize = 50 * 1024 * 1024; // 50MB
  
  for (const file of files) {
    if (file.size > maxSize) {
      showMessage(`视频 ${file.name} 大小超过50MB，已跳过`, "error");
      continue;
    }
    
    // 检查文件类型
    const allowedTypes = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
    if (!allowedTypes.includes(file.type)) {
      showMessage(`视频 ${file.name} 格式不支持，请上传MP4、WebM、Ogg或MOV格式`, "error");
      continue;
    }
    
    try {
      // 生成唯一文件名
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
      const filePath = `videos/${fileName}`;
      
      // 显示上传进度
      showMessage(`正在上传视频: ${file.name}...`, "info");
      
      // 上传到 Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });
      
      if (uploadError) {
        showMessage(`视频 ${file.name} 上传失败: ${uploadError.message}`, "error");
        continue;
      }
      
      // 获取公开访问链接
      const { data: { publicUrl } } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(filePath);
      
      // 保存记录到数据库
      const { error: dbError } = await supabase
        .from('videos')
        .insert({
          url: publicUrl,
          name: file.name,
          size: file.size,
          type: file.type,
          user_id: userId,
          uploaded_at: new Date().toISOString()
        });
      
      if (dbError) {
        showMessage(`视频记录保存失败: ${dbError.message}`, "error");
        continue;
      }
      
      uploadedCount++;
      showMessage(`视频上传成功: ${file.name}`, "success");
      
    } catch (error) {
      showMessage(`视频上传出错: ${error.message}`, "error");
    }
  }
  
  if (uploadedCount > 0) {
    showMessage(`成功上传 ${uploadedCount} 个视频`, "success");
  }
  
  // 清空输入框
  event.target.value = "";
}

async function openVideoWallModal() {
  const modal = document.getElementById("videoWallModal");
  const modalContent = document.getElementById("videoWallContent");
  
  if (!modal || !modalContent) return;
  
  try {
    const { data: videos, error } = await supabase
      .from('videos')
      .select('*')
      .order('uploaded_at', { ascending: false });
    
    if (error) throw error;
    
    if (videos.length === 0) {
      modalContent.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">还没有视频，快上传第一个视频吧！</p>';
    } else {
      let content = '<div class="video-wall-grid">';
      videos.forEach(video => {
        const canDelete = isLogin || video.user_id === userId;
        const sizeMB = (video.size / (1024 * 1024)).toFixed(2);
        
        content += `
          <div class="wall-video-item">
            <div class="video-preview" onclick="playVideoInModal('${video.url}', '${video.name.replace(/'/g, "\\'")}')">
              <div class="play-button">▶️</div>
              <video preload="metadata" muted>
                <source src="${video.url}#t=0.5" type="${video.type || 'video/mp4'}">
                您的浏览器不支持视频预览
              </video>
              <div class="video-overlay">点击播放</div>
            </div>
            <div class="video-info">
              <p class="video-name" title="${video.name}">${video.name}</p>
              <p class="video-meta">
                <span class="video-size">${sizeMB} MB</span>
                <span class="video-time">${new Date(video.uploaded_at).toLocaleDateString()}</span>
              </p>
            </div>
            <div class="video-actions">
              <button class="video-action-btn" onclick="downloadVideo('${video.url}')">下载</button>
              ${canDelete ? `<button class="video-action-btn delete" onclick="deleteVideo(${video.id})">删除</button>` : ''}
            </div>
          </div>
        `;
      });
      content += '</div>';
      modalContent.innerHTML = content;
    }
  } catch (error) {
    console.error('加载视频失败:', error);
    modalContent.innerHTML = '<p style="text-align:center; color:#888; padding:40px;">加载视频失败，请刷新重试</p>';
  }
  
  modal.style.display = "flex";
  document.body.style.overflow = "hidden";
}
function closeVideoWallModal() {
  const modal = document.getElementById("videoWallModal");
  if (modal) {
    modal.style.display = "none";
  }
  restoreBodyScroll();

}

async function deleteVideo(id) {
  if (!confirm("确定要删除这个视频吗？")) return;
  
  try {
    // 1. 先从数据库获取视频信息
    const { data: video, error: fetchError } = await supabase
      .from('videos')
      .select('*')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    
    if (!video) {
      showMessage("未找到要删除的视频", "error");
      return;
    }
    
    // 2. 从 URL 中提取文件路径
    const urlParts = video.url.split('/');
    const fileName = urlParts[urlParts.length - 1];
    const filePath = `videos/${fileName}`;
    
    // 3. 从 Supabase Storage 删除文件
    const { error: storageError } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([filePath]);
    
    if (storageError) throw storageError;
    
    // 4. 从数据库删除记录
    const { error: dbError } = await supabase
      .from('videos')
      .delete()
      .eq('id', id);
    
    if (dbError) throw dbError;
    
    showMessage("视频已删除", "success");
    
    // 刷新视频墙显示
    openVideoWallModal();
    
  } catch (error) {
    console.error('删除视频失败:', error);
    showMessage(`删除失败: ${error.message}`, "error");
  }
}

// ========== 生日祝福弹窗 ==========
function showBirthdayWish() {
  const modal = document.getElementById("birthdayModal");
  if (modal) {
    modal.style.display = "flex";
    document.body.style.overflow = "hidden";
  }
}

function closeBirthdayModal() {
  const modal = document.getElementById("birthdayModal");
  if (modal) {
    modal.style.display = "none";
  }
  restoreBodyScroll();
}

// ========== 天数计算 ==========
// ========== 天数计算 & 实时计时器 ==========
// 新的核心函数：计算并返回格式化后的时间差字符串
function getFormattedTimeTogether() {
  // 设置开始时间为 2026年2月25日 凌晨1点21分3秒
  const startDate = new Date(2026, 1, 25, 1, 21, 3); // 注意月份是0开始的
  
  const now = new Date();
  const diffMs = now.getTime() - startDate.getTime(); // 时间差（毫秒）
  
  // 如果开始时间还没到，显示全零
  if (diffMs < 0) {
    return "00天 00:00:00";
  }
  
  // 计算天、时、分、秒
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
  
  // 格式化为“XX天 XX:XX:XX”
  return `${days.toString().padStart(2, '0')}天 ${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

// 更新显示的函数
function updateLoveTimer() {
  const formattedTime = getFormattedTimeTogether();
  
  // 更新页面5（心愿墙）的计时器显示
  if (loveDaysCalc) {
    // 这里改变了显示内容
    loveDaysCalc.textContent = formattedTime;
  }
  if (loveDaysDisplay) {
    // 这里也更新，如果页面上有多个地方需要显示
    loveDaysDisplay.textContent = formattedTime;
  }
  
  // 可以同时更新其他任何需要显示此计时器的元素
  const timerElements = document.querySelectorAll('.love-timer');
  timerElements.forEach(el => {
    el.textContent = formattedTime;
  });
}

// 旧的countLoveDays函数（保留但修改其功能，以兼容原有调用）
function countLoveDays() {
  // 此函数现在只调用更新，并返回天数（为了兼容可能用到其返回值的地方）
  updateLoveTimer();
  const formattedTime = getFormattedTimeTogether();
  // 从格式化字符串中提取天数（开头的数字）
  const daysMatch = formattedTime.match(/^(\d+)/);
  return daysMatch ? parseInt(daysMatch[1], 10) : 0;
}
// ========== 工具函数 ==========
function showMessage(message, type = "info") {
  // 移除旧的消息
  const oldMessage = document.querySelector(".message-toast");
  if (oldMessage) {
    oldMessage.remove();
  }
  
  // 创建新消息
  const toast = document.createElement("div");
  toast.className = `message-toast ${type}`;
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: ${type === "error" ? "#ff4757" : type === "success" ? "#2ed573" : "#1e90ff"};
    color: white;
    padding: 12px 24px;
    border-radius: 25px;
    z-index: 10000;
    font-size: 14px;
    animation: slideDown 0.3s ease, fadeOut 0.3s ease 2.7s forwards;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
    backdrop-filter: blur(10px);
  `;
  
  document.body.appendChild(toast);
  
  // 3秒后移除
  setTimeout(() => {
    if (toast.parentNode) {
      toast.remove();
    }
  }, 3000);
  
  // 添加CSS动画
  if (!document.querySelector("#toast-styles")) {
    const style = document.createElement("style");
    style.id = "toast-styles";
    style.textContent = `
      @keyframes slideDown {
        from { opacity: 0; transform: translateX(-50%) translateY(-20px); }
        to { opacity: 1; transform: translateX(-50%) translateY(0); }
      }
      @keyframes fadeOut {
        from { opacity: 1; }
        to { opacity: 0; transform: translateX(-50%) translateY(-20px); }
      }
    `;
    document.head.appendChild(style);
  }
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// ========== 初始化应用 ==========
document.addEventListener("DOMContentLoaded", function() {
  console.log("🎂 莉宝生日网站加载完成");
  initApp();
});

// 导出函数供HTML调用
window.checkPassword = checkPassword;
window.skipLogin = skipLogin;
window.goToPage = goToPage;
window.skipBlowCandles = skipBlowCandles;
window.openAlbum = openAlbum;
window.closeModal = closeModal;
window.closeVideoModal = closeVideoModal;
window.viewImage = viewImage;
window.toggleVoice = toggleVoice;
window.downloadVoice = downloadVoice;
window.downloadImage = downloadImage;
window.downloadVideo = downloadVideo;
window.submitWish = submitWish;
window.openWishModal = openWishModal;
window.closeWishModal = closeWishModal;
window.deleteWish = deleteWish;
window.submitMessage = submitMessage;
window.openMessageModal = openMessageModal;
window.closeMessageModal = closeMessageModal;
window.deleteMessage = deleteMessage;
window.openPhotoModal = openPhotoModal;
window.closePhotoWallModal = closePhotoWallModal;
window.deletePhoto = deletePhoto;
window.openVideoWallModal = openVideoWallModal;
window.closeVideoWallModal = closeVideoWallModal;
window.deleteVideo = deleteVideo;
window.showBirthdayWish = showBirthdayWish;
window.closeBirthdayModal = closeBirthdayModal;
window.closeAllModals = closeAllModals;}