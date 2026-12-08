/**
 * ============================================================================
 * ไฟล์: Code.gs (ฝั่งเซิร์ฟเวอร์ Google Apps Script)
 * โปรเจกต์: ครูเดียววิ่งตะลุยปีศาจ (เวอร์ชัน 2 - Virtual Joystick + ชาร์จยิง)
 * ============================================================================
 * หน้าที่หลักของไฟล์นี้:
 * 1. ให้บริการหน้าเว็บเกม (Web App) ผ่านฟังก์ชัน doGet()
 * 2. ตรวจสอบและสร้างโฟลเดอร์ย่อยใน Google Drive ภายในโฟลเดอร์หลักของเกมโดยอัตโนมัติ
 * 3. อ่านไฟล์รูปภาพจากโฟลเดอร์ต่าง ๆ แล้วแปลงเป็น Base64 Data URI ส่งกลับไปยังหน้าเว็บ
 * 4. บันทึกและดึงข้อมูลตารางอันดับคะแนน (Leaderboard) จาก Google Sheets (ชีต Krudeaw_run)
 * ============================================================================
 */

var GAME_CONFIG = {
  // เวอร์ชันของระบบเกม
  GAME_VERSION: 'V2',

  // ชื่อเกมอย่างเป็นทางการ
  GAME_TITLE: 'ครูเดียววิ่งตะลุยปีศาจ V2',

  // รหัสโฟลเดอร์หลักของเกมใน Google Drive
  MAIN_FOLDER_ID: '1_4m6P6SeEOaRD9TmoK2MrqE3ce0Xl_W9',

  // รหัสโฟลเดอร์ (หรือไฟล์) สไปรต์ชีตตัวละคร Player
  SPRITE_FILE_ID: '1D7lrWo_K9TSqmGPwKpc4OaECWxPK74ll',

  // รหัสโฟลเดอร์ (หรือไฟล์) ภาพตัวละครหน้า Login และหน้าสรุปผล
  PORTRAIT_FILE_ID: '1hJUzyTZXuVxV8KQ9_rvcod2Cey0q-bk9',

  // ชื่อโฟลเดอร์ย่อยสำหรับเก็บภาพตัวละครผู้เล่น
  PLAYER_FOLDER_NAME: 'PLAYER_FOLDER',

  // ชื่อโฟลเดอร์ย่อยสำหรับเก็บภาพพื้นหลังแต่ละด่าน
  BACKGROUNDS_FOLDER_NAME: 'BACKGROUNDS_FOLDER',

  // ชื่อโฟลเดอร์ย่อยสำหรับเก็บฉากประกอบแต่ละประเทศ
  PROPS_FOLDER_NAME: 'PROPS_FOLDER',

  // ชื่อโฟลเดอร์ย่อยสำหรับเก็บภาพไอเทม
  ITEMS_FOLDER_NAME: 'ITEMS_FOLDER',

  // ชื่อโฟลเดอร์ย่อยสำหรับเก็บภาพพลัง/กระสุน/คลื่นโจมตี
  POWERS_FOLDER_NAME: 'POWERS_FOLDER',

  // ชื่อโฟลเดอร์ย่อยสำหรับเก็บภาพมอนสเตอร์/ปีศาจ
  MONSTERS_FOLDER_NAME: 'MONSTERS_FOLDER',

  // ชื่อโฟลเดอร์ย่อยสำหรับเก็บรูปหัวบอส, ร่างกายบอส และมินิบอส
  BOSS_FOLDER_NAME: 'Boss',
  BODY_BOSS_FOLDER_NAME: 'body_boss',
  MINI_BOSS_FOLDER_NAME: 'Mini_boss',

  // ชื่อโฟลเดอร์ย่อยสำหรับเก็บภาพเอฟเฟกต์พิเศษ
  EFFECTS_FOLDER_NAME: 'EFFECTS_FOLDER',

  // รหัสไฟล์ Google Sheets สำหรับเก็บคะแนนผู้เล่น
  SPREADSHEET_ID: '1MKGLWlvz1FwRVd4pxn5u98uV1cEsJV4yuu1IX6SW7ho',

  // ชื่อแผ่นงาน (Sheet) สำหรับเก็บคะแนน
  SHEET_NAME: 'Krudeaw_run',

  // จำกัดขนาดไฟล์ภาพ/GIF/คลิปวิดีโอสั้นสูงสุดต่อไฟล์ (8MB)
  MAX_IMAGE_BYTES: 8 * 1024 * 1024,

  // จำกัดจำนวนไฟล์ภาพสูงสุดต่อโฟลเดอร์
  MAX_FILES_PER_FOLDER: 40
};

/**
 * ฟังก์ชัน doGet(e)
 * เปิดหน้าเว็บเกม (Web App) รองรับหน้าจอทัชสกรีนแนวนอนเต็มจอ
 */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var apiAction = String(params.action || '');
  if (apiAction === 'fastboot' || apiAction === 'assets' || apiAction === 'secondary' || apiAction === 'leaderboard' || apiAction === 'saveScore') {
    var payload = {};
    if (apiAction === 'fastboot') {
      payload = getFastBootAssets();
    } else if (apiAction === 'secondary') {
      payload = getSecondaryAssets();
    } else if (apiAction === 'assets') {
      payload = getGameAssets();
    } else if (apiAction === 'leaderboard') {
      payload = getLeaderboard(Number(params.limit) || 10);
    } else if (apiAction === 'saveScore') {
      payload = saveScore(
        params.playerName,
        params.score,
        params.distance,
        params.monstersDefeated,
        params.maxCombo
      );
    }
    var jsonStr = JSON.stringify(payload);
    if (params.callback) {
      return ContentService.createTextOutput(String(params.callback) + '(' + jsonStr + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return ContentService.createTextOutput(jsonStr)
      .setMimeType(ContentService.MimeType.JSON);
  }

  var template = HtmlService.createTemplateFromFile('Index');
  var htmlOutput = template.evaluate();

  htmlOutput
    .setTitle(GAME_CONFIG.GAME_TITLE)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
    )
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  return htmlOutput;
}

/**
 * ค้นหาโฟลเดอร์ย่อยภายในโฟลเดอร์หลัก หากยังไม่มีจะสร้างขึ้นมาใหม่อัตโนมัติ
 */
function getOrCreateSubFolder_(parentFolder, folderName, aliasNames) {
  var searchNames = [folderName].concat(aliasNames || []);
  var subFolders = parentFolder.getFolders();
  while (subFolders.hasNext()) {
    var folder = subFolders.next();
    var currentName = folder.getName().trim().toLowerCase();
    for (var i = 0; i < searchNames.length; i++) {
      if (currentName === searchNames[i].toLowerCase()) {
        return folder;
      }
    }
  }
  return parentFolder.createFolder(folderName);
}

/**
 * ฟังก์ชัน setupGameFolders()
 * สร้างโฟลเดอร์ย่อยทั้งหมดและเตรียมชีตเก็บคะแนนอัตโนมัติ
 */
function setupGameFolders() {
  var mainFolder = DriveApp.getFolderById(GAME_CONFIG.MAIN_FOLDER_ID);

  var playerFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.PLAYER_FOLDER_NAME, ['player', 'players', 'hero', 'ตัวละคร', 'ผู้เล่น', 'PLAYER']);
  var backgroundsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.BACKGROUNDS_FOLDER_NAME, ['backgrounds', 'background', 'bg', 'stages', 'พื้นหลัง', 'แบ็คกราวด์', 'BACKGROUNDS']);
  var propsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.PROPS_FOLDER_NAME, ['props', 'prop', 'scenery', 'decor', 'ฉากประกอบ', 'ต้นไม้', 'PROPS']);
  var itemsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.ITEMS_FOLDER_NAME, ['items', 'item', 'ไอเทม', 'ITEMS']);
  var powersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.POWERS_FOLDER_NAME, ['powers', 'power', 'skills', 'skill', 'พลัง', 'ท่าปล่อยพลัง', 'POWERS']);
  var monstersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.MONSTERS_FOLDER_NAME, ['monsters', 'monster', 'มอนสเตอร์', 'ปีศาจ', 'MONSTERS']);
  var effectsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.EFFECTS_FOLDER_NAME, ['effects', 'effect', 'fx', 'vfx', 'เอฟเฟกต์', 'EFFECTS']);

  ensureScoreSheet_();

  return {
    success: true,
    version: GAME_CONFIG.GAME_VERSION,
    mainFolderName: mainFolder.getName(),
    playerFolderId: playerFolder.getId(),
    backgroundsFolderId: backgroundsFolder.getId(),
    propsFolderId: propsFolder.getId(),
    itemsFolderId: itemsFolder.getId(),
    powersFolderId: powersFolder.getId(),
    monstersFolderId: monstersFolder.getId(),
    effectsFolderId: effectsFolder.getId()
  };
}

/**
 * ตรวจสอบว่าไฟล์เป็นรูปภาพหรือคลิปวิดีโอสั้นที่รองรับหรือไม่
 */
function isSupportedImageMime_(mimeType, allowVideo, fileName) {
  var lower = (mimeType || '').toLowerCase();
  var fn = (fileName || '').toLowerCase();
  var isImgMime = (
    lower === 'image/png' ||
    lower === 'image/x-png' ||
    lower === 'image/jpeg' ||
    lower === 'image/jpg' ||
    lower === 'image/webp' ||
    lower === 'image/gif'
  );
  var isImgExt = /\.(png|jpe?g|webp|gif)$/.test(fn);
  if (isImgMime || isImgExt) return true;
  if (allowVideo && (lower === 'video/mp4' || lower === 'video/webm' || /\.(mp4|webm)$/.test(fn))) {
    return true;
  }
  return false;
}

/**
 * แปลงไฟล์รูปภาพ/GIF/คลิปวิดีโอจาก Google Drive เป็น Base64 Data URI
 */
function fileToDataUri_(file, allowVideo) {
  try {
    var mimeType = file.getMimeType();
    var fileName = file.getName();
    if (!isSupportedImageMime_(mimeType, allowVideo, fileName)) {
      return null;
    }
    if (!mimeType || mimeType.indexOf('octet-stream') !== -1 || mimeType === 'image/x-png') {
      var fnLow = fileName.toLowerCase();
      if (/\.png$/.test(fnLow)) mimeType = 'image/png';
      else if (/\.jpe?g$/.test(fnLow)) mimeType = 'image/jpeg';
      else if (/\.webp$/.test(fnLow)) mimeType = 'image/webp';
      else if (/\.gif$/.test(fnLow)) mimeType = 'image/gif';
      else if (/\.mp4$/.test(fnLow)) mimeType = 'video/mp4';
      else if (/\.webm$/.test(fnLow)) mimeType = 'video/webm';
    }

    if (file.getSize() > GAME_CONFIG.MAX_IMAGE_BYTES) {
      Logger.log('ข้ามไฟล์ขนาดใหญ่เกินกำหนด: ' + file.getName());
      return null;
    }

    var blob = file.getBlob();
    var bytes = blob.getBytes();
    var base64 = Utilities.base64Encode(bytes);
    var dataUri = 'data:' + mimeType + ';base64,' + base64;

    return {
      id: file.getId(),
      name: file.getName(),
      mimeType: mimeType,
      dataUri: dataUri
    };
  } catch (err) {
    Logger.log('เกิดข้อผิดพลาดในการแปลงไฟล์ ' + file.getName() + ': ' + err.message);
    return null;
  }
}

/**
 * อ่านไฟล์รูปภาพจากรหัส ID ที่ระบุ (รองรับทั้งกรณีที่เป็นโฟลเดอร์และไฟล์เดี่ยว)
 */
function readImagesFromId_(targetId, maxFiles, allowVideo) {
  var results = [];
  if (!targetId) return results;

  try {
    var folder = DriveApp.getFolderById(targetId);
    var files = folder.getFiles();
    while (files.hasNext() && results.length < maxFiles) {
      var f = files.next();
      if (!f.isTrashed()) {
        var imgObj = fileToDataUri_(f, allowVideo);
        if (imgObj) {
          results.push(imgObj);
        }
      }
    }
    results.sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });
    return results;
  } catch (folderErr) {
    try {
      var singleFile = DriveApp.getFileById(targetId);
      if (!singleFile.isTrashed()) {
        var singleImg = fileToDataUri_(singleFile, allowVideo);
        if (singleImg) {
          results.push(singleImg);
        }
      }
    } catch (fileErr) {
      Logger.log('ไม่สามารถเข้าถึง ID ' + targetId + ': ' + fileErr.message);
    }
  }

  return results;
}

function classifyItemType_(fileName) {
  var name = (fileName || '').toLowerCase();
  if (name.indexOf('heal') !== -1 || name.indexOf('hp') !== -1 || name.indexOf('heart') !== -1 || name.indexOf('potion') !== -1 || name.indexOf('เลือด') !== -1) return 'heal';
  if (name.indexOf('magnet') !== -1 || name.indexOf('ดูด') !== -1 || name.indexOf('แม่เหล็ก') !== -1) return 'magnet';
  if (name.indexOf('shield') !== -1 || name.indexOf('armor') !== -1 || name.indexOf('เกราะ') !== -1 || name.indexOf('โล่') !== -1) return 'shield';
  if (name.indexOf('speed') !== -1 || name.indexOf('dash') !== -1 || name.indexOf('boost') !== -1 || name.indexOf('fast') !== -1 || name.indexOf('เร็ว') !== -1 || name.indexOf('พุ่ง') !== -1) return 'speed';
  if (name.indexOf('stun') !== -1 || name.indexOf('shock') !== -1 || name.indexOf('bomb') !== -1 || name.indexOf('สตั๊น') !== -1 || name.indexOf('ผลัก') !== -1) return 'stun';
  return 'generic';
}

function classifyMonsterType_(fileName) {
  var name = (fileName || '').toLowerCase();
  if (name.indexOf('boss') !== -1 || name.indexOf('king') !== -1 || name.indexOf('giant') !== -1 || name.indexOf('หัวหน้า') !== -1 || name.indexOf('บอส') !== -1) return 'boss';
  if (name.indexOf('fly') !== -1 || name.indexOf('bat') !== -1 || name.indexOf('bird') !== -1 || name.indexOf('air') !== -1 || name.indexOf('บิน') !== -1) return 'flying';
  if (name.indexOf('proj') !== -1 || name.indexOf('fire') !== -1 || name.indexOf('skill') !== -1 || name.indexOf('ball') !== -1 || name.indexOf('wave') !== -1 || name.indexOf('พลัง') !== -1) return 'projectile';
  if (name.indexOf('ground') !== -1 || name.indexOf('walk') !== -1 || name.indexOf('goblin') !== -1 || name.indexOf('slime') !== -1 || name.indexOf('เดิน') !== -1) return 'ground';
  return 'generic';
}

function classifyPowerType_(fileName) {
  var name = (fileName || '').toLowerCase();
  if (name.indexOf('charge') !== -1 || name.indexOf('blast') !== -1 || name.indexOf('beam') !== -1 || name.indexOf('ชาร์จ') !== -1) return 'charge_blast';
  if (name.indexOf('slash') !== -1 || name.indexOf('sword') !== -1 || name.indexOf('player') !== -1 || name.indexOf('ดาบ') !== -1 || name.indexOf('ฟัน') !== -1) return 'player_slash';
  if (name.indexOf('air') !== -1 || name.indexOf('high') !== -1 || name.indexOf('บน') !== -1 || name.indexOf('อากาศ') !== -1) return 'shockwave_air';
  if (name.indexOf('ground') !== -1 || name.indexOf('shock') !== -1 || name.indexOf('wave') !== -1 || name.indexOf('พื้น') !== -1 || name.indexOf('คลื่น') !== -1) return 'shockwave_ground';
  if (name.indexOf('fire') !== -1 || name.indexOf('ball') !== -1 || name.indexOf('proj') !== -1 || name.indexOf('bullet') !== -1 || name.indexOf('ลูกไฟ') !== -1 || name.indexOf('กระสุน') !== -1) return 'fireball';
  return 'generic';
}

function classifyEffectType_(fileName) {
  var name = (fileName || '').toLowerCase();
  if (name.indexOf('shield') !== -1 || name.indexOf('เกราะ') !== -1 || name.indexOf('โล่') !== -1) return 'shield_aura';
  if (name.indexOf('stun') !== -1 || name.indexOf('star') !== -1 || name.indexOf('dizzy') !== -1 || name.indexOf('สตั๊น') !== -1 || name.indexOf('ดาว') !== -1) return 'stun_star';
  if (name.indexOf('hit') !== -1 || name.indexOf('spark') !== -1 || name.indexOf('boom') !== -1 || name.indexOf('explode') !== -1 || name.indexOf('ชน') !== -1 || name.indexOf('ระเบิด') !== -1) return 'hit_spark';
  if (name.indexOf('speed') !== -1 || name.indexOf('dash') !== -1 || name.indexOf('boost') !== -1 || name.indexOf('เร็ว') !== -1) return 'speed_aura';
  if (name.indexOf('heal') !== -1 || name.indexOf('heart') !== -1 || name.indexOf('ฟื้น') !== -1) return 'heal_aura';
  return 'generic';
}

function classifyPlayerAction_(fileName) {
  var name = (fileName || '').toLowerCase();
  if (name.indexOf('portrait') !== -1 || name.indexOf('profile') !== -1 || name.indexOf('login') !== -1 || name.indexOf('หน้าปก') !== -1) return 'portrait';
  if (name.indexOf('attack_2') !== -1 || name.indexOf('attack2') !== -1 || name.indexOf('sword') !== -1 || name.indexOf('kick') !== -1) return 'attack2';
  if (name.indexOf('attack_1') !== -1 || name.indexOf('attack1') !== -1 || name.indexOf('punch') !== -1 || name.indexOf('attack') !== -1) return 'attack1';
  if (name.indexOf('dead') !== -1 || name.indexOf('death') !== -1 || name.indexOf('die') !== -1) return 'dead';
  if (name.indexOf('hurt') !== -1 || name.indexOf('stun') !== -1 || name.indexOf('hit') !== -1) return 'hurt';
  if (name.indexOf('jump') !== -1) return 'jump';
  if (name.indexOf('run') !== -1) return 'run';
  if (name.indexOf('walk') !== -1) return 'walk';
  if (name.indexOf('idle') !== -1 || name.indexOf('stand') !== -1) return 'idle';
  return 'sprite';
}

function classifyBackgroundStage_(fileName) {
  var name = (fileName || '').toLowerCase();
  for (var s = 1; s <= 5; s++) {
    if (name.indexOf('stage' + s) !== -1 || name.indexOf('bg' + s) !== -1 || name.indexOf('ด่าน' + s) !== -1 || name.indexOf('_' + s + '.') !== -1) {
      return 'stage' + s;
    }
  }
  return 'generic';
}

function classifyPropStage_(fileName) {
  var name = (fileName || '').toLowerCase();
  if (name.indexOf('stage1') !== -1 || name.indexOf('thai') !== -1 || name.indexOf('ไทย') !== -1) return 'stage1';
  if (name.indexOf('stage2') !== -1 || name.indexOf('japan') !== -1 || name.indexOf('ญี่ปุ่น') !== -1) return 'stage2';
  if (name.indexOf('stage3') !== -1 || name.indexOf('egypt') !== -1 || name.indexOf('อียิปต์') !== -1) return 'stage3';
  if (name.indexOf('stage4') !== -1 || name.indexOf('france') !== -1 || name.indexOf('euro') !== -1 || name.indexOf('ฝรั่งเศส') !== -1) return 'stage4';
  if (name.indexOf('stage5') !== -1 || name.indexOf('usa') !== -1 || name.indexOf('america') !== -1 || name.indexOf('อเมริกา') !== -1) return 'stage5';
  return 'generic';
}

function findSubFolderNoCreate_(parentFolder, aliases) {
  var lowerList = [];
  for (var i = 0; i < aliases.length; i++) lowerList.push(String(aliases[i]).toLowerCase());
  var subs = parentFolder.getFolders();
  while (subs.hasNext()) {
    var f = subs.next();
    if (!f.isTrashed() && lowerList.indexOf(f.getName().toLowerCase()) !== -1) {
      return f;
    }
  }
  return null;
}

function classifyBossBodyType_(fileName) {
  var name = (fileName || '').toLowerCase();
  if (name.indexOf('croc') !== -1 || name.indexOf('gator') !== -1 || name.indexOf('จระเข้') !== -1) return 'crocodile';
  if (name.indexOf('cat') !== -1 || name.indexOf('แมว') !== -1) return 'cat';
  if (name.indexOf('jelly') !== -1 || name.indexOf('แมงกะพรุน') !== -1) return 'jellyfish';
  if (name.indexOf('bat') !== -1 || name.indexOf('ค้างคาว') !== -1) return 'bat';
  if (name.indexOf('star') !== -1 || name.indexOf('ปลาดาว') !== -1) return 'starfish';
  if (name.indexOf('mermaid') !== -1 || name.indexOf('เงือก') !== -1) return 'mermaid';
  return 'generic';
}

function readMonsterHierarchy_(mainFolder, monstersFolder) {
  var normalFiles = readImagesFromId_(monstersFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
  for (var n = 0; n < normalFiles.length; n++) {
    normalFiles[n].category = classifyMonsterType_(normalFiles[n].name);
    normalFiles[n].folderRole = 'normal';
  }

  var bossFolder = findSubFolderNoCreate_(monstersFolder, ['boss', 'bosses', 'บอส', 'boss_folder']);
  var rootBossFolder = findSubFolderNoCreate_(mainFolder, ['boss', 'bosses', 'บอส', 'boss_folder']);
  if (!bossFolder && rootBossFolder) bossFolder = rootBossFolder;
  if (!bossFolder) bossFolder = monstersFolder.createFolder(GAME_CONFIG.BOSS_FOLDER_NAME);

  var bossFiles = readImagesFromId_(bossFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
  if (rootBossFolder && rootBossFolder.getId() !== bossFolder.getId()) {
    bossFiles = bossFiles.concat(readImagesFromId_(rootBossFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER));
  }
  for (var b = 0; b < bossFiles.length; b++) {
    bossFiles[b].category = 'boss';
    bossFiles[b].folderRole = 'boss';
    var mNum = String(bossFiles[b].name || '').match(/bo+s+[\s_-]*(\d+)/i);
    bossFiles[b].stageNum = mNum ? parseInt(mNum[1], 10) : (b + 1);
  }

  var bodyFolder = findSubFolderNoCreate_(bossFolder, ['body_boss', 'boss_body', 'bodyboss', 'ร่างบอส']);
  if (!bodyFolder) bodyFolder = findSubFolderNoCreate_(monstersFolder, ['body_boss', 'boss_body', 'bodyboss', 'ร่างบอส']);
  var rootBodyFolder = findSubFolderNoCreate_(mainFolder, ['body_boss', 'boss_body', 'bodyboss', 'ร่างบอส']);
  if (!bodyFolder && rootBodyFolder) bodyFolder = rootBodyFolder;
  if (!bodyFolder) bodyFolder = bossFolder.createFolder(GAME_CONFIG.BODY_BOSS_FOLDER_NAME);

  var bodyFiles = readImagesFromId_(bodyFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
  if (rootBodyFolder && rootBodyFolder.getId() !== bodyFolder.getId()) {
    bodyFiles = bodyFiles.concat(readImagesFromId_(rootBodyFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER));
  }
  for (var bb = 0; bb < bodyFiles.length; bb++) {
    bodyFiles[bb].bodyType = classifyBossBodyType_(bodyFiles[bb].name);
    bodyFiles[bb].folderRole = 'body_boss';
  }

  var miniFolder = findSubFolderNoCreate_(monstersFolder, ['mini_boss', 'miniboss', 'mini-boss', 'มินิบอส']);
  var rootMiniFolder = findSubFolderNoCreate_(mainFolder, ['mini_boss', 'miniboss', 'mini-boss', 'มินิบอส']);
  if (!miniFolder && rootMiniFolder) miniFolder = rootMiniFolder;
  if (!miniFolder) miniFolder = monstersFolder.createFolder(GAME_CONFIG.MINI_BOSS_FOLDER_NAME);

  var miniFiles = readImagesFromId_(miniFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
  if (rootMiniFolder && rootMiniFolder.getId() !== miniFolder.getId()) {
    miniFiles = miniFiles.concat(readImagesFromId_(rootMiniFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER));
  }
  for (var mb = 0; mb < miniFiles.length; mb++) {
    miniFiles[mb].category = 'miniboss';
    miniFiles[mb].folderRole = 'mini_boss';
  }

  return {
    normalFiles: normalFiles,
    bossFiles: bossFiles,
    bodyFiles: bodyFiles,
    miniFiles: miniFiles,
    bossFolderId: bossFolder.getId(),
    bodyFolderId: bodyFolder.getId(),
    miniFolderId: miniFolder.getId()
  };
}

function getMonstersFolderFiles() {
  try {
    var mainFolder = DriveApp.getFolderById(GAME_CONFIG.MAIN_FOLDER_ID);
    var monstersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.MONSTERS_FOLDER_NAME, ['monsters', 'monster', 'มอนสเตอร์', 'ปีศาจ', 'MONSTERS']);
    var h = readMonsterHierarchy_(mainFolder, monstersFolder);
    var combined = h.normalFiles.concat(h.miniFiles).concat(h.bossFiles);
    return {
      success: true,
      folderName: monstersFolder.getName(),
      folderId: monstersFolder.getId(),
      files: combined,
      bosses: h.bossFiles,
      bossBodies: h.bodyFiles,
      miniBosses: h.miniFiles
    };
  } catch (err) {
    return { success: false, error: err.message, files: [], bosses: [], bossBodies: [], miniBosses: [] };
  }
}

function saveMonsterImageToDrive(fileName, dataUri) {
  try {
    var mainFolder = DriveApp.getFolderById(GAME_CONFIG.MAIN_FOLDER_ID);
    var monstersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.MONSTERS_FOLDER_NAME, ['monsters', 'monster', 'มอนสเตอร์', 'ปีศาจ', 'MONSTERS']);
    var parts = String(dataUri || '').split(',');
    if (parts.length < 2) return { success: false, error: 'ข้อมูลภาพไม่ถูกต้อง' };
    var bytes = Utilities.base64Decode(parts[1]);
    var blob = Utilities.newBlob(bytes, 'image/png', fileName || ('monster_' + Date.now() + '.png'));
    var created = monstersFolder.createFile(blob);
    return { success: true, id: created.getId(), name: created.getName() };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

function getGameAssets() {
  var response = {
    success: true,
    version: GAME_CONFIG.GAME_VERSION,
    sprite: null,
    playerStates: {},
    portrait: null,
    backgrounds: { byStage: {}, all: [] },
    props: { byStage: { stage1: [], stage2: [], stage3: [], stage4: [], stage5: [] }, all: [] },
    items: { byType: {}, all: [] },
    powers: { byType: {}, all: [] },
    monsters: { byType: {}, all: [] },
    bosses: { byStage: {}, all: [] },
    bossBodies: { byType: {}, all: [] },
    miniBosses: { all: [] },
    effects: { byType: {}, all: [] },
    folderInfo: {
      playerFolderId: '', backgroundsFolderId: '', propsFolderId: '', itemsFolderId: '',
      powersFolderId: '', monstersFolderId: '', bossFolderId: '', bodyBossFolderId: '',
      miniBossFolderId: '', effectsFolderId: '', playerCount: 0, backgroundsCount: 0,
      propsCount: 0, itemsCount: 0, powersCount: 0, monstersCount: 0, bossesCount: 0,
      bossBodiesCount: 0, miniBossesCount: 0, effectsCount: 0
    },
    warnings: []
  };

  try {
    var spriteImages = readImagesFromId_(GAME_CONFIG.SPRITE_FILE_ID, 1);
    if (spriteImages.length > 0) response.sprite = spriteImages[0];
    else response.warnings.push('ไม่พบไฟล์รูปในโฟลเดอร์ SPRITE_FILE_ID');

    var portraitImages = readImagesFromId_(GAME_CONFIG.PORTRAIT_FILE_ID, 1);
    if (portraitImages.length > 0) response.portrait = portraitImages[0];
    else response.warnings.push('ไม่พบไฟล์รูปในโฟลเดอร์ PORTRAIT_FILE_ID');

    var mainFolder = DriveApp.getFolderById(GAME_CONFIG.MAIN_FOLDER_ID);
    var playerFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.PLAYER_FOLDER_NAME, ['player', 'players', 'hero', 'ตัวละคร', 'ผู้เล่น', 'PLAYER']);
    response.folderInfo.playerFolderId = playerFolder.getId();

    var playerImages = readImagesFromId_(playerFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER, true);
    var pSubs = playerFolder.getFolders();
    while (pSubs.hasNext()) {
      playerImages = playerImages.concat(readImagesFromId_(pSubs.next().getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER, true));
    }

    response.folderInfo.playerCount = playerImages.length;
    for (var pl = 0; pl < playerImages.length; pl++) {
      var pImg = playerImages[pl];
      var actKey = classifyPlayerAction_(pImg.name);
      if (actKey === 'portrait') response.portrait = pImg;
      else if (actKey === 'sprite') response.sprite = pImg;
      else response.playerStates[actKey] = pImg;
    }

    var backgroundsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.BACKGROUNDS_FOLDER_NAME, ['backgrounds', 'background', 'bg', 'stages', 'พื้นหลัง', 'BACKGROUNDS']);
    response.folderInfo.backgroundsFolderId = backgroundsFolder.getId();
    var bgImages = readImagesFromId_(backgroundsFolder.getId(), 10);
    response.folderInfo.backgroundsCount = bgImages.length;
    for (var bi = 0; bi < bgImages.length; bi++) {
      var bgImg = bgImages[bi];
      var stageKey = classifyBackgroundStage_(bgImg.name);
      bgImg.category = stageKey;
      response.backgrounds.all.push(bgImg);
      if (stageKey !== 'generic' && !response.backgrounds.byStage[stageKey]) response.backgrounds.byStage[stageKey] = bgImg;
    }

    var propsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.PROPS_FOLDER_NAME, ['props', 'prop', 'scenery', 'decor', 'ฉากประกอบ', 'ต้นไม้', 'PROPS']);
    response.folderInfo.propsFolderId = propsFolder.getId();
    var propImages = readImagesFromId_(propsFolder.getId(), 25);
    response.folderInfo.propsCount = propImages.length;
    for (var pi = 0; pi < propImages.length; pi++) {
      var prImg = propImages[pi];
      var prStage = classifyPropStage_(prImg.name);
      prImg.category = prStage;
      response.props.all.push(prImg);
      if (response.props.byStage[prStage]) response.props.byStage[prStage].push(prImg);
    }

    var itemsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.ITEMS_FOLDER_NAME, ['items', 'item', 'ไอเทม', 'ITEMS']);
    response.folderInfo.itemsFolderId = itemsFolder.getId();
    var itemImages = readImagesFromId_(itemsFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
    for (var i = 0; i < itemImages.length; i++) {
      var itemImg = itemImages[i];
      var itemType = classifyItemType_(itemImg.name);
      itemImg.category = itemType;
      response.items.all.push(itemImg);
      if (itemType !== 'generic' && !response.items.byType[itemType]) response.items.byType[itemType] = itemImg;
    }
    response.folderInfo.itemsCount = itemImages.length;

    var powersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.POWERS_FOLDER_NAME, ['powers', 'power', 'skills', 'skill', 'พลัง', 'POWERS']);
    response.folderInfo.powersFolderId = powersFolder.getId();
    var powerImages = readImagesFromId_(powersFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
    for (var pIdx = 0; pIdx < powerImages.length; pIdx++) {
      var powImg = powerImages[pIdx];
      var powType = classifyPowerType_(powImg.name);
      powImg.category = powType;
      response.powers.all.push(powImg);
      if (powType !== 'generic' && !response.powers.byType[powType]) response.powers.byType[powType] = powImg;
    }
    response.folderInfo.powersCount = powerImages.length;

    var monstersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.MONSTERS_FOLDER_NAME, ['monsters', 'monster', 'มอนสเตอร์', 'ปีศาจ', 'MONSTERS']);
    response.folderInfo.monstersFolderId = monstersFolder.getId();
    var monHier = readMonsterHierarchy_(mainFolder, monstersFolder);
    response.folderInfo.bossFolderId = monHier.bossFolderId;
    response.folderInfo.bodyBossFolderId = monHier.bodyFolderId;
    response.folderInfo.miniBossFolderId = monHier.miniFolderId;

    for (var j = 0; j < monHier.normalFiles.length; j++) {
      var monImg = monHier.normalFiles[j];
      response.monsters.all.push(monImg);
      if (monImg.category !== 'generic' && !response.monsters.byType[monImg.category]) response.monsters.byType[monImg.category] = monImg;
    }
    response.folderInfo.monstersCount = monHier.normalFiles.length;

    for (var bi2 = 0; bi2 < monHier.bossFiles.length; bi2++) {
      var bImg = monHier.bossFiles[bi2];
      response.bosses.all.push(bImg);
      var bStageKey = 'stage' + (bImg.stageNum || (bi2 + 1));
      if (!response.bosses.byStage[bStageKey]) response.bosses.byStage[bStageKey] = bImg;
      if (!response.monsters.byType.boss) response.monsters.byType.boss = bImg;
    }
    response.folderInfo.bossesCount = monHier.bossFiles.length;

    for (var bbi = 0; bbi < monHier.bodyFiles.length; bbi++) {
      var bbImg = monHier.bodyFiles[bbi];
      response.bossBodies.all.push(bbImg);
      if (bbImg.bodyType && bbImg.bodyType !== 'generic' && !response.bossBodies.byType[bbImg.bodyType]) {
        response.bossBodies.byType[bbImg.bodyType] = bbImg;
      }
    }
    response.folderInfo.bossBodiesCount = monHier.bodyFiles.length;

    for (var mbi = 0; mbi < monHier.miniFiles.length; mbi++) {
      response.miniBosses.all.push(monHier.miniFiles[mbi]);
    }
    response.folderInfo.miniBossesCount = monHier.miniFiles.length;

    var effectsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.EFFECTS_FOLDER_NAME, ['effects', 'effect', 'fx', 'vfx', 'เอฟเฟกต์', 'EFFECTS']);
    response.folderInfo.effectsFolderId = effectsFolder.getId();
    var effectImages = readImagesFromId_(effectsFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
    for (var eIdx = 0; eIdx < effectImages.length; eIdx++) {
      var fxImg = effectImages[eIdx];
      var fxType = classifyEffectType_(fxImg.name);
      fxImg.category = fxType;
      response.effects.all.push(fxImg);
      if (fxType !== 'generic' && !response.effects.byType[fxType]) response.effects.byType[fxType] = fxImg;
    }
    response.folderInfo.effectsCount = effectImages.length;
  } catch (err) {
    response.success = false;
    response.warnings.push('เกิดข้อผิดพลาดระหว่างโหลดทรัพยากร: ' + err.message);
  }
  return response;
}

function getAssetsSignature(forceRefresh) {
  try {
    var cache = CacheService.getScriptCache();
    if (!forceRefresh) {
      var cachedSig = cache.get('KRUDEAW_ASSETS_SIG_V3');
      if (cachedSig) return { success: true, signature: cachedSig, fromScriptCache: true };
    }
    var mainFolder = DriveApp.getFolderById(GAME_CONFIG.MAIN_FOLDER_ID);
    var parts = ['v3'];
    function collectFolderMeta_(folder, depth) {
      if (!folder || depth > 3) return;
      var files = folder.getFiles();
      while (files.hasNext()) {
        var f = files.next();
        if (!f.isTrashed()) parts.push(f.getId() + ':' + f.getLastUpdated().getTime());
      }
      var subs = folder.getFolders();
      while (subs.hasNext()) {
        var sf = subs.next();
        if (!sf.isTrashed()) collectFolderMeta_(sf, depth + 1);
      }
    }
    collectFolderMeta_(mainFolder, 0);
    parts.sort();
    var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, parts.join('|'));
    var hex = '';
    for (var i = 0; i < digest.length; i++) {
      var v = (digest[i] < 0 ? digest[i] + 256 : digest[i]).toString(16);
      hex += (v.length === 1 ? '0' : '') + v;
    }
    cache.put('KRUDEAW_ASSETS_SIG_V3', hex, 120);
    return { success: true, signature: hex, fileCount: parts.length - 1 };
  } catch (err) {
    return { success: false, signature: '', error: err.message };
  }
}

function getFastBootAssets() {
  var response = {
    success: true,
    version: GAME_CONFIG.GAME_VERSION,
    isFastBoot: true,
    signature: '',
    sprite: null,
    playerStates: {},
    portrait: null,
    backgrounds: { byStage: {}, all: [] },
    items: { byType: {}, all: [] },
    monsters: { byType: {}, all: [] },
    folderInfo: { playerCount: 0, backgroundsCount: 0, itemsCount: 0, monstersCount: 0 },
    warnings: []
  };
  try {
    var mainFolder = DriveApp.getFolderById(GAME_CONFIG.MAIN_FOLDER_ID);
    var playerFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.PLAYER_FOLDER_NAME, ['player', 'players', 'hero', 'ตัวละคร', 'ผู้เล่น', 'PLAYER']);
    function scanFastPlayer_(folder) {
      var fs = folder.getFiles();
      while (fs.hasNext()) {
        var f = fs.next();
        if (f.isTrashed()) continue;
        var actKey = classifyPlayerAction_(f.getName());
        if (actKey === 'portrait' && !response.portrait) {
          var ptObj = fileToDataUri_(f, false);
          if (ptObj) response.portrait = ptObj;
        } else if ((actKey === 'run' || actKey === 'idle' || actKey === 'sprite') && !response.playerStates[actKey]) {
          var plObj = fileToDataUri_(f, true);
          if (plObj) {
            if (actKey === 'sprite') response.sprite = plObj;
            else response.playerStates[actKey] = plObj;
          }
        }
      }
    }
    scanFastPlayer_(playerFolder);
    var pSubs = playerFolder.getFolders();
    while (pSubs.hasNext()) scanFastPlayer_(pSubs.next());
    response.folderInfo.playerCount = Object.keys(response.playerStates).length + (response.sprite ? 1 : 0);
    if (!response.sprite && Object.keys(response.playerStates).length === 0) {
      var spImgs = readImagesFromId_(GAME_CONFIG.SPRITE_FILE_ID, 1);
      if (spImgs.length > 0) response.sprite = spImgs[0];
    }
    if (!response.portrait) {
      var ptImgs = readImagesFromId_(GAME_CONFIG.PORTRAIT_FILE_ID, 1);
      if (ptImgs.length > 0) response.portrait = ptImgs[0];
    }

    var backgroundsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.BACKGROUNDS_FOLDER_NAME, ['backgrounds', 'background', 'bg', 'stages', 'พื้นหลัง', 'BACKGROUNDS']);
    var bgFiles = backgroundsFolder.getFiles();
    while (bgFiles.hasNext()) {
      var bf = bgFiles.next();
      if (bf.isTrashed()) continue;
      var stKey = classifyBackgroundStage_(bf.getName());
      if (stKey === 'stage1' || response.backgrounds.all.length === 0) {
        var bgObj = fileToDataUri_(bf, false);
        if (bgObj) {
          bgObj.category = stKey;
          response.backgrounds.all.push(bgObj);
          if (stKey !== 'generic') response.backgrounds.byStage[stKey] = bgObj;
          if (stKey === 'stage1') break;
        }
      }
    }
    response.folderInfo.backgroundsCount = response.backgrounds.all.length;

    var itemsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.ITEMS_FOLDER_NAME, ['items', 'item', 'ไอเทม', 'ITEMS']);
    var itemImages = readImagesFromId_(itemsFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
    for (var i = 0; i < itemImages.length; i++) {
      var it = itemImages[i];
      it.category = classifyItemType_(it.name);
      response.items.all.push(it);
      if (it.category !== 'generic' && !response.items.byType[it.category]) response.items.byType[it.category] = it;
    }
    response.folderInfo.itemsCount = itemImages.length;

    var monstersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.MONSTERS_FOLDER_NAME, ['monsters', 'monster', 'มอนสเตอร์', 'ปีศาจ', 'MONSTERS']);
    var monImages = readImagesFromId_(monstersFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
    for (var m = 0; m < monImages.length; m++) {
      monImages[m].category = classifyMonsterType_(monImages[m].name);
      monImages[m].folderRole = 'normal';
      response.monsters.all.push(monImages[m]);
      if (monImages[m].category !== 'generic' && !response.monsters.byType[monImages[m].category]) {
        response.monsters.byType[monImages[m].category] = monImages[m];
      }
    }
    response.folderInfo.monstersCount = monImages.length;
  } catch (err) {
    response.warnings.push('FastBoot error: ' + err.message);
  }
  return response;
}

function getSecondaryAssets() {
  var sigObj = getAssetsSignature(false);
  var response = {
    success: true,
    version: GAME_CONFIG.GAME_VERSION,
    signature: sigObj.signature || '',
    playerStates: {},
    backgrounds: { byStage: {}, all: [] },
    props: { byStage: { stage1: [], stage2: [], stage3: [], stage4: [], stage5: [] }, all: [] },
    powers: { byType: {}, all: [] },
    bosses: { byStage: {}, all: [] },
    bossBodies: { byType: {}, all: [] },
    miniBosses: { all: [] },
    effects: { byType: {}, all: [] },
    folderInfo: { propsCount: 0, powersCount: 0, bossesCount: 0, bossBodiesCount: 0, miniBossesCount: 0, effectsCount: 0 }
  };
  try {
    var mainFolder = DriveApp.getFolderById(GAME_CONFIG.MAIN_FOLDER_ID);

    var playerFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.PLAYER_FOLDER_NAME, ['player', 'players', 'hero', 'ตัวละคร', 'ผู้เล่น', 'PLAYER']);
    function scanRestPlayer_(folder) {
      var fs = folder.getFiles();
      while (fs.hasNext()) {
        var f = fs.next();
        if (f.isTrashed()) continue;
        var actKey = classifyPlayerAction_(f.getName());
        if (actKey !== 'portrait' && actKey !== 'sprite' && actKey !== 'run' && actKey !== 'idle' && !response.playerStates[actKey]) {
          var plObj = fileToDataUri_(f, true);
          if (plObj) response.playerStates[actKey] = plObj;
        }
      }
    }
    scanRestPlayer_(playerFolder);
    var pSubs2 = playerFolder.getFolders();
    while (pSubs2.hasNext()) scanRestPlayer_(pSubs2.next());

    var backgroundsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.BACKGROUNDS_FOLDER_NAME, ['backgrounds', 'background', 'bg', 'stages', 'พื้นหลัง', 'BACKGROUNDS']);
    var bgImages = readImagesFromId_(backgroundsFolder.getId(), 10);
    for (var bi = 0; bi < bgImages.length; bi++) {
      var stKey = classifyBackgroundStage_(bgImages[bi].name);
      if (stKey === 'stage1') continue;
      bgImages[bi].category = stKey;
      response.backgrounds.all.push(bgImages[bi]);
      if (stKey !== 'generic' && !response.backgrounds.byStage[stKey]) response.backgrounds.byStage[stKey] = bgImages[bi];
    }

    var propsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.PROPS_FOLDER_NAME, ['props', 'prop', 'scenery', 'decor', 'ฉากประกอบ', 'ต้นไม้', 'PROPS']);
    var propImages = readImagesFromId_(propsFolder.getId(), 25);
    response.folderInfo.propsCount = propImages.length;
    for (var pi = 0; pi < propImages.length; pi++) {
      var prStage = classifyPropStage_(propImages[pi].name);
      propImages[pi].category = prStage;
      response.props.all.push(propImages[pi]);
      if (response.props.byStage[prStage]) response.props.byStage[prStage].push(propImages[pi]);
    }

    var powersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.POWERS_FOLDER_NAME, ['powers', 'power', 'skills', 'skill', 'พลัง', 'POWERS']);
    var powerImages = readImagesFromId_(powersFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
    response.folderInfo.powersCount = powerImages.length;
    for (var pIdx = 0; pIdx < powerImages.length; pIdx++) {
      var powType = classifyPowerType_(powerImages[pIdx].name);
      powerImages[pIdx].category = powType;
      response.powers.all.push(powerImages[pIdx]);
      if (powType !== 'generic' && !response.powers.byType[powType]) response.powers.byType[powType] = powerImages[pIdx];
    }

    var monstersFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.MONSTERS_FOLDER_NAME, ['monsters', 'monster', 'มอนสเตอร์', 'ปีศาจ', 'MONSTERS']);
    var monHier = readMonsterHierarchy_(mainFolder, monstersFolder);
    for (var b = 0; b < monHier.bossFiles.length; b++) {
      var bImg = monHier.bossFiles[b];
      response.bosses.all.push(bImg);
      var bStKey = 'stage' + (bImg.stageNum || (b + 1));
      if (!response.bosses.byStage[bStKey]) response.bosses.byStage[bStKey] = bImg;
    }
    response.folderInfo.bossesCount = monHier.bossFiles.length;

    for (var bb = 0; bb < monHier.bodyFiles.length; bb++) {
      var bbImg = monHier.bodyFiles[bb];
      response.bossBodies.all.push(bbImg);
      if (bbImg.bodyType && bbImg.bodyType !== 'generic' && !response.bossBodies.byType[bbImg.bodyType]) {
        response.bossBodies.byType[bbImg.bodyType] = bbImg;
      }
    }
    response.folderInfo.bossBodiesCount = monHier.bodyFiles.length;

    for (var mb = 0; mb < monHier.miniFiles.length; mb++) {
      response.miniBosses.all.push(monHier.miniFiles[mb]);
    }
    response.folderInfo.miniBossesCount = monHier.miniFiles.length;

    var effectsFolder = getOrCreateSubFolder_(mainFolder, GAME_CONFIG.EFFECTS_FOLDER_NAME, ['effects', 'effect', 'fx', 'vfx', 'เอฟเฟกต์', 'EFFECTS']);
    var effectImages = readImagesFromId_(effectsFolder.getId(), GAME_CONFIG.MAX_FILES_PER_FOLDER);
    response.folderInfo.effectsCount = effectImages.length;
    for (var eIdx = 0; eIdx < effectImages.length; eIdx++) {
      var fxType = classifyEffectType_(effectImages[eIdx].name);
      effectImages[eIdx].category = fxType;
      response.effects.all.push(effectImages[eIdx]);
      if (fxType !== 'generic' && !response.effects.byType[fxType]) response.effects.byType[fxType] = effectImages[eIdx];
    }
  } catch (err) {
    response.success = false;
    response.error = err.message;
  }
  return response;
}

function ensureScoreSheet_() {
  var ss = SpreadsheetApp.openById(GAME_CONFIG.SPREADSHEET_ID);
  var sheet = ss.getSheetByName(GAME_CONFIG.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(GAME_CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    var headers = ['วันที่-เวลา', 'ชื่อผู้เล่น', 'คะแนนรวม', 'ระยะทาง (ม.)', 'กำจัดปีศาจ (ตัว)', 'คอมโบสูงสุด'];
    sheet.appendRow(headers);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#2d1b4e');
    headerRange.setFontColor('#ffd54f');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function saveScore(playerName, score, distance, monstersDefeated, maxCombo) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    var cleanName = String(playerName || 'ผู้กล้านิรนาม').trim().substring(0, 30);
    if (!cleanName) cleanName = 'ผู้กล้านิรนาม';
    var numScore = Math.max(0, Math.floor(Number(score) || 0));
    var numDistance = Math.max(0, Math.floor(Number(distance) || 0));
    var numMonsters = Math.max(0, Math.floor(Number(monstersDefeated) || 0));
    var numCombo = Math.max(0, Math.floor(Number(maxCombo) || 0));

    var sheet = ensureScoreSheet_();
    var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
    sheet.appendRow([timestamp, cleanName, numScore, numDistance, numMonsters, numCombo]);
    SpreadsheetApp.flush();

    var leaderboard = getLeaderboard(10);
    return { success: true, savedScore: numScore, playerName: cleanName, leaderboard: leaderboard.records || [] };
  } catch (err) {
    return { success: false, error: err.message, leaderboard: [] };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function getLeaderboard(limit) {
  var maxRows = Math.max(1, Math.min(50, Number(limit) || 10));
  try {
    var sheet = ensureScoreSheet_();
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return { success: true, records: [] };

    var values = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
    var bestByPlayer = {};
    for (var i = 0; i < values.length; i++) {
      var row = values[i];
      var name = String(row[1] || '').trim();
      var score = Number(row[2]) || 0;
      var distance = Number(row[3]) || 0;
      var monsters = Number(row[4]) || 0;
      var combo = Number(row[5]) || 0;
      if (!name) continue;
      if (!bestByPlayer[name] || score > bestByPlayer[name].score) {
        bestByPlayer[name] = { name: name, score: score, distance: distance, monsters: monsters, combo: combo, date: String(row[0] || '') };
      }
    }

    var list = [];
    for (var key in bestByPlayer) {
      if (bestByPlayer.hasOwnProperty(key)) list.push(bestByPlayer[key]);
    }
    list.sort(function (a, b) { return b.score - a.score; });
    return { success: true, records: list.slice(0, maxRows) };
  } catch (err) {
    return { success: false, error: err.message, records: [] };
  }
}


/**
 * ฟังก์ชัน doPost(e)
 * รองรับการบันทึกคะแนนจากหน้าเว็บภายนอก (เช่น GitHub Pages) ผ่าน fetch() แบบ POST
 */
function doPost(e) {
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      body = e.parameter;
    }
    var action = String(body.action || 'saveScore');
    if (action === 'saveScore') {
      var res = saveScore(
        body.playerName,
        body.score,
        body.distance,
        body.monstersDefeated,
        body.maxCombo
      );
      return ContentService.createTextOutput(JSON.stringify(res))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Unknown action' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
