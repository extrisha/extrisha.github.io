// ============================================================================
// VitaBridge -> Google Drive & Gemini Bridge (Single-File Bundle)
// Generated from src/{Config,Aggregator,DriveStore,Code}.gs
// Paste this entire file into https://script.google.com/ -> Code.gs
// Then run setup() once, authorize, and deploy as Web App (Access: Anyone).
// ============================================================================

// --- BEGIN Config.gs ---
/**
 * VitaBridge -> Google Drive & Gemini Bridge
 * Config, constants, Health Connect enum maps, and security helpers.
 */

var VB_CONFIG = {
  VERSION: '1.0.0',
  ROOT_FOLDER_NAME: 'VitaBridge',
  RAW_FOLDER_NAME: 'raw',
  SPREADSHEET_NAME: 'VitaBridge Health Ledger',
  BRIEF_DOC_NAME: 'VitaBridge 近14天健康简报',
  DEFAULT_TIMEZONE: 'Asia/Shanghai',
  DEFAULT_OFFSET_MINUTES: 480,
  BRIEF_WINDOW_DAYS: 14,
  BASELINE_WINDOW_DAYS: 7,
  MAX_RAW_PART_BYTES: 8 * 1024 * 1024, // 8 MB per JSONL part file
  MAX_DELIVERIES_KEPT: 2000,
  LOCK_TIMEOUT_MS: 25000,

  // Sleep & recovery anomaly thresholds (deterministic signals for Gemini)
  THRESHOLDS: {
    LATE_BEDTIME_MINUTES: 30,      // 00:30 (between 00:30 and 06:00 counts as late sleep)
    LATE_BEDTIME_UPPER_MINUTES: 360, // 06:00
    SHORT_SLEEP_MINUTES: 390,      // < 6.5h
    RHR_ELEVATED_DELTA_BPM: 5,     // >= 7d avg + 5 bpm
    HRV_DROP_RATIO: 0.15,          // <= 7d avg * (1 - 0.15)
    LOW_SPO2_PCT: 95.0,            // < 95%
    STALE_SYNC_HOURS: 24           // > 24h without sync
  },

  PROP_KEYS: {
    WEBHOOK_KEY: 'WEBHOOK_KEY',
    ROOT_FOLDER_ID: 'ROOT_FOLDER_ID',
    RAW_FOLDER_ID: 'RAW_FOLDER_ID',
    SPREADSHEET_ID: 'SPREADSHEET_ID',
    BRIEF_DOC_ID: 'BRIEF_DOC_ID',
    TIMEZONE: 'TIMEZONE',
    CALENDAR_EXCLUDE: 'CALENDAR_EXCLUDE',
    CALENDAR_INCLUDE: 'CALENDAR_INCLUDE'
  },

  CALENDAR: {
    LOOKBACK_DAYS: 2,
    LOOKAHEAD_DAYS: 7,
    FREE_SLOT_START_MIN: 8 * 60,   // 08:00
    FREE_SLOT_END_MIN: 22 * 60,    // 22:00
    MIN_FREE_SLOT_MIN: 45,         // >= 45 min counts as usable nap/workout window
    EARLY_CLASS_CUTOFF_MIN: 8 * 60 + 30, // <= 08:30 counts as 早八
    DEFAULT_EXCLUDE_NAMES: ['中国节假日', 'Holidays in China', 'Birthdays', '生日', 'Contacts'],
    IMPORTANT_KEYWORDS: [
      '考试', '期中', '期末', '测验', '答辩', '体测', 'ddl', '截止', '提交',
      '面试', '比赛', '汇报', '演讲', '体检', 'exam', 'midterm', 'final',
      'quiz', 'deadline', 'due', 'defense', 'interview', 'presentation'
    ]
  },

  SHEETS: {
    DAILY: 'Daily_Summary',
    SLEEP: 'Sleep_Sessions',
    WORKOUTS: 'Workouts',
    EVENTS: 'Events_Log',
    INDEX: 'Records_Index',
    DELIVERIES: 'Deliveries'
  }
};

/**
 * Health Connect SleepSessionRecord.Stage integer codes
 * Matches VitaBridgeRecordMapper.kt & VitaBridgeCloudPayloadBuilder.kt
 */
var VB_SLEEP_STAGE = {
  AWAKE: 1,
  SLEEPING: 2,
  OUT_OF_BED: 3,
  LIGHT: 4,
  DEEP: 5,
  REM: 6,
  AWAKE_IN_BED: 7
};

/**
 * Health Connect ExerciseSessionRecord.EXERCISE_TYPE_* numeric mapping
 */
var VB_EXERCISE_TYPE_NAMES = {
  0: '其他运动',
  2: '羽毛球',
  4: '篮球',
  8: '骑行',
  9: '室内单车',
  10: '体能训练',
  13: '徒手健身',
  16: '舞蹈',
  25: '椭圆机',
  29: '足球',
  32: '高尔夫',
  36: 'HIIT 高强度间歇',
  37: '徒步',
  44: '武术/格斗',
  48: '划桨',
  53: '普拉提',
  56: '跑步',
  57: '跑步机',
  58: '划船',
  59: '划船机',
  64: '滑雪',
  70: '力量训练',
  73: '公开水域游泳',
  74: '泳池游泳',
  75: '乒乓球',
  76: '网球',
  79: '步行',
  81: '举重/力量',
  83: '瑜伽'
};

/**
 * Returns a human-readable Chinese exercise name for a Health Connect exercise_type code.
 */
function vbGetExerciseTypeName(typeCode) {
  if (typeCode === null || typeCode === undefined) return '运动';
  var key = Number(typeCode);
  if (Object.prototype.hasOwnProperty.call(VB_EXERCISE_TYPE_NAMES, key)) {
    return VB_EXERCISE_TYPE_NAMES[key];
  }
  return '运动#' + key;
}

/**
 * Constant-time string comparison to avoid timing leaks on webhook key validation.
 */
function vbConstantTimeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  var lenA = a.length;
  var lenB = b.length;
  var diff = lenA ^ lenB;
  var maxLen = Math.max(lenA, lenB);
  for (var i = 0; i < maxLen; i++) {
    var codeA = i < lenA ? a.charCodeAt(i) : 0;
    var codeB = i < lenB ? b.charCodeAt(i) : 0;
    diff |= (codeA ^ codeB);
  }
  return diff === 0 && lenA > 0;
}

/**
 * Generates a URL-safe random secret key (using GAS Utilities or fallback).
 */
function vbGenerateWebhookKey() {
  if (typeof Utilities !== 'undefined' && Utilities.getUuid) {
    return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  }
  var chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  var out = '';
  for (var i = 0; i < 48; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}
// --- END Config.gs ---

// --- BEGIN Aggregator.gs ---
/**
 * VitaBridge -> Google Drive & Gemini Bridge
 * Pure-JS normalization, sleep attribution, daily aggregation, and 14-day Gemini brief renderer.
 * Has zero Google Apps Script API calls so it can be unit-tested verbatim under Node.js.
 */

var VB_EVENING_NAP_CUTOFF_HOUR = 18;
var VB_EVENING_NAP_LATEST_END_HOUR = 21;
var VB_MAX_UNFLAGGED_EVENING_NAP_SEC = 3 * 3600;

/**
 * Parses an ISO-8601 timestamp (e.g. "2026-11-29T07:54:05+08:00" or "...Z") into
 * both epoch milliseconds and local wall-clock parts.
 */
function vbParseLocalDateTime(isoStr, defaultOffsetMinutes) {
  if (!isoStr || typeof isoStr !== 'string') return null;
  var offsetFallback = typeof defaultOffsetMinutes === 'number'
    ? defaultOffsetMinutes
    : VB_CONFIG.DEFAULT_OFFSET_MINUTES;

  var epochMs = Date.parse(isoStr);
  if (isNaN(epochMs)) return null;

  // Prefer the explicit local wall-clock encoded in the ISO string when an offset (+08:00 / -05:00) is present.
  var match = isoStr.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?([Zz]|[+-]\d{2}:\d{2})?$/
  );
  if (match && match[7] && match[7] !== 'Z' && match[7] !== 'z') {
    var year = parseInt(match[1], 10);
    var month = parseInt(match[2], 10);
    var day = parseInt(match[3], 10);
    var hour = parseInt(match[4], 10);
    var minute = parseInt(match[5], 10);
    var second = match[6] ? parseInt(match[6], 10) : 0;
    return {
      epochMs: epochMs,
      date: match[1] + '-' + match[2] + '-' + match[3],
      time: match[4] + ':' + match[5],
      year: year,
      month: month,
      day: day,
      hour: hour,
      minute: minute,
      second: second
    };
  }

  // Convert UTC / offset-less ISO to configured local offset.
  var shifted = new Date(epochMs + offsetFallback * 60000);
  var y = shifted.getUTCFullYear();
  var mo = vbPad2(shifted.getUTCMonth() + 1);
  var d = vbPad2(shifted.getUTCDate());
  var h = shifted.getUTCHours();
  var mi = shifted.getUTCMinutes();
  var s = shifted.getUTCSeconds();
  return {
    epochMs: epochMs,
    date: y + '-' + mo + '-' + d,
    time: vbPad2(h) + ':' + vbPad2(mi),
    year: y,
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: h,
    minute: mi,
    second: s
  };
}

function vbPad2(n) {
  return n < 10 ? '0' + n : String(n);
}

/**
 * Adds `deltaDays` to a "YYYY-MM-DD" calendar string (timezone-independent UTC math).
 */
function vbAddDays(dateStr, deltaDays) {
  var parts = dateStr.split('-');
  var ms = Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  var next = new Date(ms + deltaDays * 86400000);
  return next.getUTCFullYear() + '-' + vbPad2(next.getUTCMonth() + 1) + '-' + vbPad2(next.getUTCDate());
}

/**
 * Matches VitaBridgeSleepDayAttribution.kt (SleepRangeMode.EVENING):
 * - Same-day evening nap ending 18:00..20:59 with duration < 3h (or flagged nap) -> stays on endDate
 * - Sleep ending before 18:00 -> belongs to endDate
 * - Otherwise (e.g. overnight or sleep ending >= 18:00 that is not a short evening nap) -> endDate + 1
 */
function vbIsEveningNapForLocalDay(startParts, endParts, totalSleepSec, isNap) {
  if (!startParts || !endParts || endParts.epochMs <= startParts.epochMs) return false;
  if (startParts.date !== endParts.date) return false;
  if (endParts.hour < VB_EVENING_NAP_CUTOFF_HOUR) return false;
  if (isNap) return true;
  return totalSleepSec > 0 &&
    totalSleepSec < VB_MAX_UNFLAGGED_EVENING_NAP_SEC &&
    endParts.hour < VB_EVENING_NAP_LATEST_END_HOUR;
}

function vbAttributeSleepDate(startIso, endIso, totalSleepSec, isNap, defaultOffsetMinutes) {
  var startParts = vbParseLocalDateTime(startIso, defaultOffsetMinutes);
  var endParts = vbParseLocalDateTime(endIso, defaultOffsetMinutes);
  if (!endParts) return startParts ? startParts.date : '';
  if (endParts.hour < VB_EVENING_NAP_CUTOFF_HOUR) {
    return endParts.date;
  }
  if (vbIsEveningNapForLocalDay(startParts, endParts, totalSleepSec, Boolean(isNap))) {
    return endParts.date;
  }
  return vbAddDays(endParts.date, 1);
}

/**
 * Computes sleep breakdown (seconds) from a Health Connect SleepSessionEntry.
 */
function vbAnalyzeSleepSession(entry, defaultOffsetMinutes) {
  var startParts = vbParseLocalDateTime(entry.start_time, defaultOffsetMinutes);
  var endParts = vbParseLocalDateTime(entry.end_time, defaultOffsetMinutes);
  var rawSpanSec = (startParts && endParts && endParts.epochMs > startParts.epochMs)
    ? Math.round((endParts.epochMs - startParts.epochMs) / 1000)
    : 0;

  var deepSec = 0;
  var remSec = 0;
  var lightSec = 0;
  var awakeSec = 0;
  var genericSleepSec = 0;

  var stages = Array.isArray(entry.stages) ? entry.stages : [];
  for (var i = 0; i < stages.length; i++) {
    var st = stages[i];
    var sMs = Date.parse(st.start_time);
    var eMs = Date.parse(st.end_time);
    if (isNaN(sMs) || isNaN(eMs) || eMs <= sMs) continue;
    var dur = Math.round((eMs - sMs) / 1000);
    var code = Number(st.stage);
    if (code === VB_SLEEP_STAGE.DEEP) {
      deepSec += dur;
    } else if (code === VB_SLEEP_STAGE.REM) {
      remSec += dur;
    } else if (code === VB_SLEEP_STAGE.LIGHT) {
      lightSec += dur;
    } else if (code === VB_SLEEP_STAGE.SLEEPING) {
      genericSleepSec += dur;
    } else if (
      code === VB_SLEEP_STAGE.AWAKE ||
      code === VB_SLEEP_STAGE.AWAKE_IN_BED ||
      code === VB_SLEEP_STAGE.OUT_OF_BED
    ) {
      awakeSec += dur;
    }
  }

  var stageSleepSec = deepSec + remSec + lightSec + genericSleepSec;
  var totalSleepSec = stages.length > 0 ? stageSleepSec : rawSpanSec;
  var titleStr = (entry.title || '').toLowerCase();
  var isNap = titleStr.indexOf('nap') >= 0 || titleStr.indexOf('小睡') >= 0 || titleStr.indexOf('午睡') >= 0;
  // Heuristic: daytime session (< 3h) starting between 09:00 and 20:00 and ending same day before 21:00
  if (!isNap && startParts && endParts && startParts.date === endParts.date &&
      startParts.hour >= 9 && endParts.hour < 21 && totalSleepSec > 0 && totalSleepSec < 3 * 3600) {
    isNap = true;
  }

  var attributedDate = vbAttributeSleepDate(
    entry.start_time,
    entry.end_time,
    totalSleepSec,
    isNap,
    defaultOffsetMinutes
  );

  return {
    hc_id: entry.hc_id,
    data_origin: entry.data_origin || '',
    local_date: attributedDate,
    start_time: entry.start_time,
    end_time: entry.end_time,
    start_hm: startParts ? startParts.time : '',
    end_hm: endParts ? endParts.time : '',
    start_epoch_ms: startParts ? startParts.epochMs : 0,
    end_epoch_ms: endParts ? endParts.epochMs : 0,
    start_hour: startParts ? startParts.hour : -1,
    start_minute: startParts ? startParts.minute : -1,
    total_sleep_min: Math.round(totalSleepSec / 60),
    deep_min: Math.round(deepSec / 60),
    rem_min: Math.round(remSec / 60),
    light_min: Math.round(lightSec / 60),
    awake_min: Math.round(awakeSec / 60),
    is_nap: isNap,
    title: entry.title || '',
    notes: entry.notes || ''
  };
}

/**
 * Extracts normalized index records from a VitaBridgeEnvelope v1 (`kind === "sync"`).
 * Keeps Records_Index cell sizes compact (summarizing high-frequency HR/speed/GPS route arrays),
 * while the raw JSONL file preserves the exact unmodified webhook body.
 */
function vbExtractSyncOperations(envelope, defaultOffsetMinutes) {
  var upserts = [];
  var deletions = [];
  if (!envelope || envelope.kind !== 'sync' || !envelope.sync) {
    return { upserts: upserts, deletions: deletions };
  }

  var records = envelope.sync.records || {};
  var rawDeletions = Array.isArray(envelope.sync.deletions) ? envelope.sync.deletions : [];
  for (var d = 0; d < rawDeletions.length; d++) {
    if (rawDeletions[d] && rawDeletions[d].hc_id) {
      deletions.push(String(rawDeletions[d].hc_id));
    }
  }

  function addEntry(recordType, entry, localDate, compactPayload) {
    if (!entry || !entry.hc_id) return;
    upserts.push({
      record_key: recordType + ':' + entry.hc_id,
      record_type: recordType,
      hc_id: String(entry.hc_id),
      local_date: localDate || '',
      data_origin: entry.data_origin || '',
      payload: compactPayload
    });
  }

  function dateOf(isoStr) {
    var p = vbParseLocalDateTime(isoStr, defaultOffsetMinutes);
    return p ? p.date : '';
  }

  // 1. Sleep sessions (with VitaBridgeSleepDayAttribution rule)
  var sleeps = Array.isArray(records.sleep_sessions) ? records.sleep_sessions : [];
  for (var i = 0; i < sleeps.length; i++) {
    var analyzed = vbAnalyzeSleepSession(sleeps[i], defaultOffsetMinutes);
    addEntry('sleep_sessions', sleeps[i], analyzed.local_date, analyzed);
  }

  // 2. Steps
  var steps = Array.isArray(records.steps) ? records.steps : [];
  for (i = 0; i < steps.length; i++) {
    var st = steps[i];
    addEntry('steps', st, dateOf(st.start_time || st.end_time), {
      start_time: st.start_time,
      end_time: st.end_time,
      count: Number(st.count || 0)
    });
  }

  // 3. Active & Total Calories
  var activeCal = Array.isArray(records.active_calories_burned) ? records.active_calories_burned : [];
  for (i = 0; i < activeCal.length; i++) {
    var ac = activeCal[i];
    addEntry('active_calories_burned', ac, dateOf(ac.start_time || ac.end_time), {
      start_time: ac.start_time,
      end_time: ac.end_time,
      kcal: Number(ac.kcal || 0)
    });
  }
  var totalCal = Array.isArray(records.total_calories_burned) ? records.total_calories_burned : [];
  for (i = 0; i < totalCal.length; i++) {
    var tc = totalCal[i];
    addEntry('total_calories_burned', tc, dateOf(tc.start_time || tc.end_time), {
      start_time: tc.start_time,
      end_time: tc.end_time,
      kcal: Number(tc.kcal || 0)
    });
  }

  // 4. Distance
  var distances = Array.isArray(records.distance) ? records.distance : [];
  for (i = 0; i < distances.length; i++) {
    var dist = distances[i];
    addEntry('distance', dist, dateOf(dist.start_time || dist.end_time), {
      start_time: dist.start_time,
      end_time: dist.end_time,
      meters: Number(dist.meters || 0)
    });
  }

  // 5. Exercise sessions (compact route to count in index; full route lives in raw JSONL)
  var exercises = Array.isArray(records.exercise_sessions) ? records.exercise_sessions : [];
  for (i = 0; i < exercises.length; i++) {
    var ex = exercises[i];
    var sp = vbParseLocalDateTime(ex.start_time, defaultOffsetMinutes);
    var ep = vbParseLocalDateTime(ex.end_time, defaultOffsetMinutes);
    var durMin = (sp && ep && ep.epochMs > sp.epochMs)
      ? Math.round((ep.epochMs - sp.epochMs) / 60000)
      : 0;
    addEntry('exercise_sessions', ex, sp ? sp.date : dateOf(ex.end_time), {
      start_time: ex.start_time,
      end_time: ex.end_time,
      start_hm: sp ? sp.time : '',
      end_hm: ep ? ep.time : '',
      duration_min: durMin,
      exercise_type: ex.exercise_type,
      exercise_name: vbGetExerciseTypeName(ex.exercise_type),
      title: ex.title || '',
      notes: ex.notes || '',
      segments_count: Array.isArray(ex.segments) ? ex.segments.length : 0,
      route_points_count: Array.isArray(ex.route) ? ex.route.length : 0,
      data_origin: ex.data_origin || ''
    });
  }

  // 6. Heart rate series (store statistical aggregate per hc_id to stay within Sheet 50k cell limit)
  var hrSeries = Array.isArray(records.heart_rate) ? records.heart_rate : [];
  for (i = 0; i < hrSeries.length; i++) {
    var hr = hrSeries[i];
    var samples = Array.isArray(hr.samples) ? hr.samples : [];
    var minBpm = null;
    var maxBpm = null;
    var sumBpm = 0;
    var countBpm = 0;
    for (var s = 0; s < samples.length; s++) {
      var bpm = Number(samples[s].bpm);
      if (isNaN(bpm) || bpm <= 0) continue;
      if (minBpm === null || bpm < minBpm) minBpm = bpm;
      if (maxBpm === null || bpm > maxBpm) maxBpm = bpm;
      sumBpm += bpm;
      countBpm++;
    }
    if (countBpm > 0) {
      addEntry('heart_rate', hr, dateOf(hr.start_time || hr.end_time), {
        start_time: hr.start_time,
        end_time: hr.end_time,
        min_bpm: minBpm,
        max_bpm: maxBpm,
        sum_bpm: sumBpm,
        sample_count: countBpm
      });
    }
  }

  // 7. Resting Heart Rate
  var rhrList = Array.isArray(records.resting_heart_rate) ? records.resting_heart_rate : [];
  for (i = 0; i < rhrList.length; i++) {
    var rhr = rhrList[i];
    addEntry('resting_heart_rate', rhr, dateOf(rhr.time), {
      time: rhr.time,
      bpm: Number(rhr.bpm || 0)
    });
  }

  // 8. HRV (RMSSD)
  var hrvList = Array.isArray(records.hrv_rmssd) ? records.hrv_rmssd : [];
  for (i = 0; i < hrvList.length; i++) {
    var hrv = hrvList[i];
    addEntry('hrv_rmssd', hrv, dateOf(hrv.time), {
      time: hrv.time,
      rmssd_ms: Number(hrv.rmssd_ms || 0)
    });
  }

  // 9. SpO2
  var spo2List = Array.isArray(records.spo2) ? records.spo2 : [];
  for (i = 0; i < spo2List.length; i++) {
    var sp2 = spo2List[i];
    addEntry('spo2', sp2, dateOf(sp2.time), {
      time: sp2.time,
      percentage: Number(sp2.percentage || 0)
    });
  }

  // 10. Body composition (silent compatibility for weight & body fat)
  var weights = Array.isArray(records.weight) ? records.weight : [];
  for (i = 0; i < weights.length; i++) {
    var w = weights[i];
    addEntry('weight', w, dateOf(w.time), {
      time: w.time,
      weight_kg: Number(w.weight_kg || 0)
    });
  }
  var bodyFats = Array.isArray(records.body_fat) ? records.body_fat : [];
  for (i = 0; i < bodyFats.length; i++) {
    var bf = bodyFats[i];
    addEntry('body_fat', bf, dateOf(bf.time), {
      time: bf.time,
      percentage: Number(bf.percentage || 0)
    });
  }

  // 11. Other Health Connect types stored cleanly for future queries without losing track
  var simpleTimeTypes = [
    'body_water_mass', 'lean_body_mass', 'bone_mass', 'basal_metabolic_rate',
    'blood_pressure', 'blood_glucose', 'body_temperature', 'respiratory_rate', 'vo2_max'
  ];
  for (var t = 0; t < simpleTimeTypes.length; t++) {
    var typeKey = simpleTimeTypes[t];
    var list = Array.isArray(records[typeKey]) ? records[typeKey] : [];
    for (i = 0; i < list.length; i++) {
      addEntry(typeKey, list[i], dateOf(list[i].time), list[i]);
    }
  }
  var simpleRangeTypes = ['hydration', 'elevation_gained', 'skin_temperature'];
  for (t = 0; t < simpleRangeTypes.length; t++) {
    var rKey = simpleRangeTypes[t];
    var rList = Array.isArray(records[rKey]) ? records[rKey] : [];
    for (i = 0; i < rList.length; i++) {
      var item = rList[i];
      var compact = rKey === 'skin_temperature'
        ? {
            start_time: item.start_time,
            end_time: item.end_time,
            baseline_celsius: item.baseline_celsius,
            deltas_count: Array.isArray(item.deltas) ? item.deltas.length : 0
          }
        : item;
      addEntry(rKey, item, dateOf(item.start_time || item.end_time), compact);
    }
  }
  var speedList = Array.isArray(records.speed) ? records.speed : [];
  for (i = 0; i < speedList.length; i++) {
    var spd = speedList[i];
    var spdSamples = Array.isArray(spd.samples) ? spd.samples : [];
    var maxKmh = null;
    var sumKmh = 0;
    for (var k = 0; k < spdSamples.length; k++) {
      var kmh = Number(spdSamples[k].km_per_h || 0);
      if (maxKmh === null || kmh > maxKmh) maxKmh = kmh;
      sumKmh += kmh;
    }
    addEntry('speed', spd, dateOf(spd.start_time || spd.end_time), {
      start_time: spd.start_time,
      end_time: spd.end_time,
      avg_kmh: spdSamples.length > 0 ? vbRound1(sumKmh / spdSamples.length) : null,
      max_kmh: maxKmh !== null ? vbRound1(maxKmh) : null,
      sample_count: spdSamples.length
    });
  }

  return { upserts: upserts, deletions: deletions };
}

function vbRound1(n) {
  return Math.round(n * 10) / 10;
}

function vbRound2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Formats device battery snapshot list as a compact human-readable string.
 */
function vbFormatDevicesBattery(devices) {
  if (!Array.isArray(devices) || devices.length === 0) return '';
  var parts = [];
  for (var i = 0; i < devices.length; i++) {
    var dev = devices[i];
    if (!dev || !dev.name) continue;
    var bat = (dev.battery_percent !== null && dev.battery_percent !== undefined)
      ? (dev.battery_percent + '%')
      : (dev.state || 'unknown');
    parts.push(dev.name + ':' + bat);
  }
  return parts.join('; ');
}

/**
 * Evaluates deterministic late-sleep / short-sleep flag for a day's main sleep.
 */
function vbEvaluateSleepFlag(mainSleep) {
  if (!mainSleep) return '';
  var reasons = [];
  if (mainSleep.start_hour >= 0 && mainSleep.start_minute >= 0) {
    var startMinOfDay = mainSleep.start_hour * 60 + mainSleep.start_minute;
    if (
      startMinOfDay >= VB_CONFIG.THRESHOLDS.LATE_BEDTIME_MINUTES &&
      startMinOfDay <= VB_CONFIG.THRESHOLDS.LATE_BEDTIME_UPPER_MINUTES
    ) {
      reasons.push('熬夜(' + mainSleep.start_hm + '入睡)');
    }
  }
  if (mainSleep.total_sleep_min > 0 && mainSleep.total_sleep_min < VB_CONFIG.THRESHOLDS.SHORT_SLEEP_MINUTES) {
    reasons.push('睡眠不足(' + vbRound1(mainSleep.total_sleep_min / 60) + 'h)');
  }
  return reasons.join('+');
}

/**
 * Aggregates all active (non-deleted) indexed records for a single calendar date into a Daily_Summary object.
 */
function vbComputeDailySummary(dateStr, recordsForDate, deviceBatteryStr, updatedAtIso) {
  var sleeps = [];
  var stepsTotal = 0;
  var hasSteps = false;
  var activeKcal = 0;
  var hasActiveKcal = false;
  var distanceM = 0;
  var hasDistance = false;
  var workouts = [];

  var hrMin = null;
  var hrMax = null;
  var hrSum = 0;
  var hrCount = 0;

  var rhrLatestMs = -1;
  var rhrBpm = null;

  var hrvSum = 0;
  var hrvCount = 0;

  var spo2Sum = 0;
  var spo2Count = 0;
  var spo2Min = null;

  var weightLatestMs = -1;
  var weightKg = null;
  var bfLatestMs = -1;
  var bodyFatPct = null;

  for (var i = 0; i < recordsForDate.length; i++) {
    var rec = recordsForDate[i];
    var p = rec.payload;
    if (!p) continue;

    switch (rec.record_type) {
      case 'sleep_sessions':
        sleeps.push(p);
        break;
      case 'steps':
        stepsTotal += Number(p.count || 0);
        hasSteps = true;
        break;
      case 'active_calories_burned':
        activeKcal += Number(p.kcal || 0);
        hasActiveKcal = true;
        break;
      case 'distance':
        distanceM += Number(p.meters || 0);
        hasDistance = true;
        break;
      case 'exercise_sessions':
        workouts.push(p);
        break;
      case 'heart_rate':
        if (p.sample_count > 0) {
          if (hrMin === null || p.min_bpm < hrMin) hrMin = p.min_bpm;
          if (hrMax === null || p.max_bpm > hrMax) hrMax = p.max_bpm;
          hrSum += Number(p.sum_bpm || 0);
          hrCount += Number(p.sample_count || 0);
        }
        break;
      case 'resting_heart_rate': {
        var rMs = Date.parse(p.time || '') || 0;
        if (p.bpm > 0 && rMs >= rhrLatestMs) {
          rhrLatestMs = rMs;
          rhrBpm = Math.round(Number(p.bpm));
        }
        break;
      }
      case 'hrv_rmssd':
        if (p.rmssd_ms > 0) {
          hrvSum += Number(p.rmssd_ms);
          hrvCount++;
        }
        break;
      case 'spo2':
        if (p.percentage > 0) {
          var pct = Number(p.percentage);
          spo2Sum += pct;
          spo2Count++;
          if (spo2Min === null || pct < spo2Min) spo2Min = pct;
        }
        break;
      case 'weight': {
        var wMs = Date.parse(p.time || '') || 0;
        if (p.weight_kg > 0 && wMs >= weightLatestMs) {
          weightLatestMs = wMs;
          weightKg = vbRound2(Number(p.weight_kg));
        }
        break;
      }
      case 'body_fat': {
        var bfMs = Date.parse(p.time || '') || 0;
        if (p.percentage > 0 && bfMs >= bfLatestMs) {
          bfLatestMs = bfMs;
          bodyFatPct = vbRound1(Number(p.percentage));
        }
        break;
      }
      default:
        break;
    }
  }

  // Pick main sleep (longest non-nap session; fallback to longest session)
  var mainSleep = null;
  var napMin = 0;
  var nonNaps = sleeps.filter(function (s) { return !s.is_nap; });
  var candidates = nonNaps.length > 0 ? nonNaps : sleeps;
  for (var j = 0; j < candidates.length; j++) {
    if (!mainSleep || candidates[j].total_sleep_min > mainSleep.total_sleep_min) {
      mainSleep = candidates[j];
    }
  }
  for (j = 0; j < sleeps.length; j++) {
    if (sleeps[j] !== mainSleep) {
      napMin += Number(sleeps[j].total_sleep_min || 0);
    }
  }

  var sleepTotalMin = mainSleep ? mainSleep.total_sleep_min : null;
  var sleepDeepMin = mainSleep ? mainSleep.deep_min : null;
  var sleepRemMin = mainSleep ? mainSleep.rem_min : null;
  var sleepLightMin = mainSleep ? mainSleep.light_min : null;
  var sleepAwakeMin = mainSleep ? mainSleep.awake_min : null;
  var deepPct = (sleepTotalMin && sleepTotalMin > 0 && sleepDeepMin !== null)
    ? vbRound1((sleepDeepMin * 100) / sleepTotalMin)
    : null;
  var remPct = (sleepTotalMin && sleepTotalMin > 0 && sleepRemMin !== null)
    ? vbRound1((sleepRemMin * 100) / sleepTotalMin)
    : null;

  workouts.sort(function (a, b) {
    return String(a.start_time || '').localeCompare(String(b.start_time || ''));
  });
  var workoutLabels = workouts.map(function (w) {
    var label = w.title ? (w.title + '(' + w.exercise_name + ')') : w.exercise_name;
    return label + ' ' + w.duration_min + 'min';
  });

  return {
    date: dateStr,
    sleep_start: mainSleep ? mainSleep.start_hm : '',
    sleep_end: mainSleep ? mainSleep.end_hm : '',
    sleep_total_min: sleepTotalMin,
    sleep_deep_min: sleepDeepMin,
    sleep_rem_min: sleepRemMin,
    sleep_light_min: sleepLightMin,
    sleep_awake_min: sleepAwakeMin,
    deep_pct: deepPct,
    rem_pct: remPct,
    nap_min: napMin > 0 ? napMin : null,
    late_sleep_flag: vbEvaluateSleepFlag(mainSleep),
    steps: hasSteps ? Math.round(stepsTotal) : null,
    active_kcal: hasActiveKcal ? Math.round(activeKcal) : null,
    distance_m: hasDistance ? Math.round(distanceM) : null,
    workouts_count: workouts.length,
    workouts_summary: workoutLabels.join('; '),
    rhr_bpm: rhrBpm,
    hr_min: hrMin,
    hr_avg: hrCount > 0 ? Math.round(hrSum / hrCount) : null,
    hr_max: hrMax,
    hrv_rmssd_ms: hrvCount > 0 ? vbRound1(hrvSum / hrvCount) : null,
    spo2_avg_pct: spo2Count > 0 ? vbRound1(spo2Sum / spo2Count) : null,
    spo2_min_pct: spo2Min !== null ? vbRound1(spo2Min) : null,
    weight_kg: weightKg,
    body_fat_pct: bodyFatPct,
    devices_battery: deviceBatteryStr || '',
    updated_at: updatedAtIso || ''
  };
}

/**
 * Formats minutes as "XhYm" (e.g. 446 -> "7h26m").
 */
function vbFormatDurationMin(mins) {
  if (mins === null || mins === undefined || mins === '' || isNaN(Number(mins))) return '-';
  var m = Math.round(Number(mins));
  var h = Math.floor(m / 60);
  var r = m % 60;
  return h > 0 ? (h + 'h' + vbPad2(r) + 'm') : (r + 'm');
}

function vbAvg(nums) {
  if (!nums || nums.length === 0) return null;
  var sum = 0;
  for (var i = 0; i < nums.length; i++) sum += nums[i];
  return sum / nums.length;
}

/**
 * Computes average bedtime clock (handles wrap-around past midnight by mapping < 12:00 to +24h).
 */
function vbAverageBedtimeHm(hmList) {
  if (!hmList || hmList.length === 0) return '-';
  var sum = 0;
  var count = 0;
  for (var i = 0; i < hmList.length; i++) {
    var m = String(hmList[i] || '').match(/^(\d{2}):(\d{2})$/);
    if (!m) continue;
    var mins = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    if (mins < 12 * 60) mins += 24 * 60; // e.g. 00:40 -> 24:40
    sum += mins;
    count++;
  }
  if (count === 0) return '-';
  var avg = Math.round(sum / count) % (24 * 60);
  return vbPad2(Math.floor(avg / 60)) + ':' + vbPad2(avg % 60);
}

function vbFormatSignedNum(delta, unit) {
  if (delta === null || delta === undefined || isNaN(delta)) return '';
  var rounded = vbRound1(delta);
  var sign = rounded > 0 ? '+' : '';
  return sign + rounded + (unit || '');
}

function vbFormatSignedMin(deltaMin) {
  if (deltaMin === null || deltaMin === undefined || isNaN(deltaMin)) return '';
  var m = Math.round(deltaMin);
  var sign = m > 0 ? '+' : (m < 0 ? '-' : '');
  var abs = Math.abs(m);
  var h = Math.floor(abs / 60);
  var r = abs % 60;
  if (h > 0 && r > 0) return sign + h + 'h' + r + 'm';
  if (h > 0) return sign + h + 'h';
  return sign + r + 'm';
}

function vbNumOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  var n = Number(v);
  return isNaN(n) ? null : n;
}

function vbDiffDays(fromDateStr, toDateStr) {
  if (!fromDateStr || !toDateStr) return 0;
  var a = fromDateStr.split('-');
  var b = toDateStr.split('-');
  var msA = Date.UTC(parseInt(a[0], 10), parseInt(a[1], 10) - 1, parseInt(a[2], 10));
  var msB = Date.UTC(parseInt(b[0], 10), parseInt(b[1], 10) - 1, parseInt(b[2], 10));
  return Math.round((msB - msA) / 86400000);
}

function vbMinutesToHm(mins) {
  var clamped = Math.max(0, Math.min(24 * 60, Math.round(mins)));
  return vbPad2(Math.floor(clamped / 60)) + ':' + vbPad2(clamped % 60);
}

function vbIsImportantEvent(title, calendarName) {
  var hay = (String(title || '') + ' ' + String(calendarName || '')).toLowerCase();
  var kw = VB_CONFIG.CALENDAR.IMPORTANT_KEYWORDS;
  for (var i = 0; i < kw.length; i++) {
    if (hay.indexOf(kw[i]) >= 0) return true;
  }
  return false;
}

/**
 * Computes usable free slots (default 08:00..22:00, >= 45 min) for a list of timed events on one day.
 */
function vbComputeFreeSlots(timedEvents) {
  var startBound = VB_CONFIG.CALENDAR.FREE_SLOT_START_MIN;
  var endBound = VB_CONFIG.CALENDAR.FREE_SLOT_END_MIN;
  var minGap = VB_CONFIG.CALENDAR.MIN_FREE_SLOT_MIN;

  var intervals = [];
  for (var i = 0; i < timedEvents.length; i++) {
    var ev = timedEvents[i];
    if (ev.all_day || ev.start_min === null || ev.end_min === null) continue;
    var s = Math.max(startBound, ev.start_min);
    var e = Math.min(endBound, ev.end_min);
    if (e > s) intervals.push([s, e]);
  }
  intervals.sort(function (a, b) { return a[0] - b[0]; });

  // Merge overlapping busy intervals
  var merged = [];
  for (i = 0; i < intervals.length; i++) {
    if (merged.length === 0 || intervals[i][0] > merged[merged.length - 1][1]) {
      merged.push([intervals[i][0], intervals[i][1]]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], intervals[i][1]);
    }
  }

  var slots = [];
  var cursor = startBound;
  for (i = 0; i < merged.length; i++) {
    if (merged[i][0] - cursor >= minGap) {
      slots.push({
        start_hm: vbMinutesToHm(cursor),
        end_hm: vbMinutesToHm(merged[i][0]),
        duration_min: merged[i][0] - cursor
      });
    }
    cursor = Math.max(cursor, merged[i][1]);
  }
  if (endBound - cursor >= minGap) {
    slots.push({
      start_hm: vbMinutesToHm(cursor),
      end_hm: vbMinutesToHm(endBound),
      duration_min: endBound - cursor
    });
  }
  return slots;
}

/**
 * Organizes normalized Google Calendar events into Yesterday / Today (with free slots) /
 * Upcoming 7 days + Early-morning alerts & Important exam/DDL countdowns.
 */
function vbBuildScheduleContext(rawEvents, todayDateStr, defaultOffsetMinutes) {
  var today = todayDateStr || '';
  var yesterday = today ? vbAddDays(today, -1) : '';
  var tomorrow = today ? vbAddDays(today, 1) : '';
  var maxDate = today ? vbAddDays(today, VB_CONFIG.CALENDAR.LOOKAHEAD_DAYS) : '';

  var yesterdayList = [];
  var todayList = [];
  var upcomingByDate = {};
  var importantCountdowns = [];
  var earlyAlerts = [];

  var list = Array.isArray(rawEvents) ? rawEvents : [];
  for (var i = 0; i < list.length; i++) {
    var ev = list[i];
    if (!ev || !ev.title) continue;
    var sp = vbParseLocalDateTime(ev.start_time, defaultOffsetMinutes);
    var ep = vbParseLocalDateTime(ev.end_time, defaultOffsetMinutes);
    if (!sp) continue;

    var evDate = ev.date || sp.date;
    var startMin = ev.all_day ? null : (sp.hour * 60 + sp.minute);
    var endMin = null;
    if (!ev.all_day && ep) {
      endMin = ep.date === evDate ? (ep.hour * 60 + ep.minute) : (24 * 60);
    }

    var item = {
      date: evDate,
      calendar_name: ev.calendar_name || '',
      title: String(ev.title).replace(/\s+/g, ' ').trim(),
      all_day: Boolean(ev.all_day),
      start_hm: ev.all_day ? '全天' : sp.time,
      end_hm: ev.all_day ? '' : (ep ? ep.time : ''),
      start_min: startMin,
      end_min: endMin,
      location: ev.location ? String(ev.location).replace(/\s+/g, ' ').trim() : '',
      important: vbIsImportantEvent(ev.title, ev.calendar_name)
    };

    if (today && evDate === yesterday) {
      yesterdayList.push(item);
    } else if (today && evDate === today) {
      todayList.push(item);
      if (!item.all_day && startMin !== null && startMin <= VB_CONFIG.CALENDAR.EARLY_CLASS_CUTOFF_MIN) {
        earlyAlerts.push('今日早日程：' + item.start_hm + ' ' + item.title);
      }
      if (item.important) {
        importantCountdowns.push({ days_left: 0, item: item });
      }
    } else if (today && evDate > today && evDate <= maxDate) {
      if (!upcomingByDate[evDate]) upcomingByDate[evDate] = [];
      upcomingByDate[evDate].push(item);
      if (evDate === tomorrow && !item.all_day && startMin !== null && startMin <= VB_CONFIG.CALENDAR.EARLY_CLASS_CUTOFF_MIN) {
        earlyAlerts.push('明日早日程：' + item.start_hm + ' ' + item.title);
      }
      if (item.important) {
        importantCountdowns.push({ days_left: vbDiffDays(today, evDate), item: item });
      }
    }
  }

  function sortEvents(a, b) {
    if (a.all_day !== b.all_day) return a.all_day ? -1 : 1;
    return (a.start_min || 0) - (b.start_min || 0);
  }
  yesterdayList.sort(sortEvents);
  todayList.sort(sortEvents);
  importantCountdowns.sort(function (a, b) { return a.days_left - b.days_left; });

  var upcomingDates = Object.keys(upcomingByDate).sort();
  for (i = 0; i < upcomingDates.length; i++) {
    upcomingByDate[upcomingDates[i]].sort(sortEvents);
  }

  return {
    today: today,
    yesterday: yesterday,
    yesterday_events: yesterdayList,
    today_events: todayList,
    today_free_slots: vbComputeFreeSlots(todayList),
    upcoming_dates: upcomingDates,
    upcoming_by_date: upcomingByDate,
    important_countdowns: importantCountdowns,
    early_alerts: earlyAlerts
  };
}

function vbFormatScheduleEventLine(item) {
  var timeText = item.all_day ? '全天' : (item.start_hm + (item.end_hm ? ('-' + item.end_hm) : ''));
  var calTag = item.calendar_name ? ('[' + item.calendar_name + '] ') : '';
  var locTag = item.location ? (' @' + item.location) : '';
  var impTag = item.important ? ' ★' : '';
  return timeText + ' ' + calTag + item.title + locTag + impTag;
}

/**
 * Renders the 14-day Gemini-friendly Google Doc text with pre-computed 7-day baselines,
 * latest-vs-yesterday comparison, deterministic anomaly signals, and Google Calendar context.
 */
function vbRenderGeminiBrief(dailyRows, recentWorkouts, recentEvents, meta, scheduleInfo) {
  var sorted = (dailyRows || []).slice().sort(function (a, b) {
    return String(b.date).localeCompare(String(a.date)); // newest first
  });
  var windowDays = sorted.slice(0, VB_CONFIG.BRIEF_WINDOW_DAYS);
  var baselineDays = sorted.slice(0, VB_CONFIG.BASELINE_WINDOW_DAYS);

  var sleepMins = [];
  var bedtimes = [];
  var lateCount = 0;
  var stepsArr = [];
  var calArr = [];
  var rhrArr = [];
  var hrvArr = [];
  var spo2Arr = [];
  var totalWorkouts7d = 0;

  for (var i = 0; i < baselineDays.length; i++) {
    var d = baselineDays[i];
    if (vbNumOrNull(d.sleep_total_min) !== null) sleepMins.push(Number(d.sleep_total_min));
    if (d.sleep_start) bedtimes.push(d.sleep_start);
    if (d.late_sleep_flag) lateCount++;
    if (vbNumOrNull(d.steps) !== null) stepsArr.push(Number(d.steps));
    if (vbNumOrNull(d.active_kcal) !== null) calArr.push(Number(d.active_kcal));
    if (vbNumOrNull(d.rhr_bpm) !== null) rhrArr.push(Number(d.rhr_bpm));
    if (vbNumOrNull(d.hrv_rmssd_ms) !== null) hrvArr.push(Number(d.hrv_rmssd_ms));
    if (vbNumOrNull(d.spo2_avg_pct) !== null) spo2Arr.push(Number(d.spo2_avg_pct));
    totalWorkouts7d += Number(d.workouts_count || 0);
  }

  var avgSleepMin = vbAvg(sleepMins);
  var avgBedtime = vbAverageBedtimeHm(bedtimes);
  var avgSteps = vbAvg(stepsArr);
  var avgCal = vbAvg(calArr);
  var avgRhr = vbAvg(rhrArr);
  var avgHrv = vbAvg(hrvArr);
  var avgSpo2 = vbAvg(spo2Arr);

  // Deterministic anomaly detection against the latest day + 7-day baseline
  var alerts = [];
  var latest = windowDays.length > 0 ? windowDays[0] : null;
  var prevDay = windowDays.length > 1 ? windowDays[1] : null;
  if (latest) {
    if (latest.late_sleep_flag) {
      alerts.push('[睡眠异常] ' + latest.date + ' 触发：' + latest.late_sleep_flag);
    }
    if (lateCount >= 3) {
      alerts.push('[作息节律] 近 7 天内有 ' + lateCount + ' 天熬夜或睡眠不足');
    }
    if (
      vbNumOrNull(latest.rhr_bpm) !== null &&
      avgRhr !== null &&
      Number(latest.rhr_bpm) >= avgRhr + VB_CONFIG.THRESHOLDS.RHR_ELEVATED_DELTA_BPM
    ) {
      alerts.push(
        '[恢复预警] ' + latest.date + ' 静息心率偏高：' + latest.rhr_bpm +
        ' bpm（7日均值 ' + vbRound1(avgRhr) + ' bpm）'
      );
    }
    if (
      vbNumOrNull(latest.hrv_rmssd_ms) !== null &&
      avgHrv !== null && avgHrv > 0 &&
      Number(latest.hrv_rmssd_ms) <= avgHrv * (1 - VB_CONFIG.THRESHOLDS.HRV_DROP_RATIO)
    ) {
      alerts.push(
        '[恢复预警] ' + latest.date + ' HRV 明显下降：' + latest.hrv_rmssd_ms +
        ' ms（7日均值 ' + vbRound1(avgHrv) + ' ms）'
      );
    }
    if (
      vbNumOrNull(latest.spo2_min_pct) !== null &&
      Number(latest.spo2_min_pct) < VB_CONFIG.THRESHOLDS.LOW_SPO2_PCT
    ) {
      alerts.push('[血氧提示] ' + latest.date + ' 最低血氧偏低：' + latest.spo2_min_pct + '%');
    }
  } else {
    alerts.push('[暂无数据] 尚未收到任何健康同步记录');
  }

  var lines = [];
  lines.push('# VitaBridge 近 14 天健康简报');
  lines.push('');
  lines.push('- 最后同步时间：' + ((meta && meta.last_sync_at) || '-'));
  lines.push('- 时区：' + ((meta && meta.timezone) || VB_CONFIG.DEFAULT_TIMEZONE));
  lines.push('- 覆盖天数：' + windowDays.length + ' 天' + (windowDays.length > 0 ? ('（' + windowDays[windowDays.length - 1].date + ' ~ ' + windowDays[0].date + '）') : ''));
  if (meta && meta.devices_battery) {
    lines.push('- 设备电量：' + meta.devices_battery);
  }

  lines.push('');
  lines.push('## 一、近 7 天基线指标');
  lines.push('- 平均主睡眠：' + (avgSleepMin !== null ? vbFormatDurationMin(avgSleepMin) : '-') + '（平均入睡 ' + avgBedtime + '，熬夜/不足天数 ' + lateCount + '/' + baselineDays.length + '）');
  lines.push('- 日均活动：步数 ' + (avgSteps !== null ? Math.round(avgSteps) : '-') + ' 步 ｜ 活动热量 ' + (avgCal !== null ? Math.round(avgCal) + ' kcal' : '-') + ' ｜ 近 7 天训练 ' + totalWorkouts7d + ' 次');
  lines.push('- 恢复基线：静息心率 ' + (avgRhr !== null ? vbRound1(avgRhr) + ' bpm' : '-') +
    ' ｜ HRV ' + (avgHrv !== null ? vbRound1(avgHrv) + ' ms' : '-') +
    ' ｜ 血氧 ' + (avgSpo2 !== null ? vbRound1(avgSpo2) + '%' : '-'));

  lines.push('');
  lines.push('## 二、最新日 / 昨日与 7 日基线对比');
  if (!latest) {
    lines.push('- 暂无可对比的每日数据。');
  } else {
    var lSleep = vbNumOrNull(latest.sleep_total_min);
    var pSleep = prevDay ? vbNumOrNull(prevDay.sleep_total_min) : null;
    var sleepCmp = [];
    if (lSleep !== null && pSleep !== null) sleepCmp.push('较昨日 ' + vbFormatSignedMin(lSleep - pSleep));
    if (lSleep !== null && avgSleepMin !== null) sleepCmp.push('较7日均 ' + vbFormatSignedMin(lSleep - avgSleepMin));
    lines.push(
      '- 最新睡眠（' + latest.date + '）：' +
      (lSleep !== null ? (vbFormatDurationMin(lSleep) + '（' + (latest.sleep_start || '?') + '-' + (latest.sleep_end || '?') + '）') : '无记录') +
      (sleepCmp.length > 0 ? ('｜' + sleepCmp.join('，')) : '')
    );

    var lRhr = vbNumOrNull(latest.rhr_bpm);
    var pRhr = prevDay ? vbNumOrNull(prevDay.rhr_bpm) : null;
    var rhrCmp = [];
    if (lRhr !== null && pRhr !== null) rhrCmp.push('较昨日 ' + vbFormatSignedNum(lRhr - pRhr, 'bpm'));
    if (lRhr !== null && avgRhr !== null) rhrCmp.push('较7日均 ' + vbFormatSignedNum(lRhr - avgRhr, 'bpm'));

    var lHrv = vbNumOrNull(latest.hrv_rmssd_ms);
    var pHrv = prevDay ? vbNumOrNull(prevDay.hrv_rmssd_ms) : null;
    var hrvCmp = [];
    if (lHrv !== null && pHrv !== null) hrvCmp.push('较昨日 ' + vbFormatSignedNum(lHrv - pHrv, 'ms'));
    if (lHrv !== null && avgHrv !== null && avgHrv > 0) {
      var hrvPct = vbRound1(((lHrv - avgHrv) / avgHrv) * 100);
      hrvCmp.push('较7日均 ' + vbFormatSignedNum(lHrv - avgHrv, 'ms') + ' (' + vbFormatSignedNum(hrvPct, '%') + ')');
    }
    lines.push(
      '- 恢复对比（' + latest.date + '）：RHR ' + (lRhr !== null ? lRhr + 'bpm' : '-') +
      (rhrCmp.length > 0 ? ('（' + rhrCmp.join('，') + '）') : '') +
      ' ｜ HRV ' + (lHrv !== null ? lHrv + 'ms' : '-') +
      (hrvCmp.length > 0 ? ('（' + hrvCmp.join('，') + '）') : '')
    );

    if (prevDay) {
      var ySteps = vbNumOrNull(prevDay.steps);
      var yCal = vbNumOrNull(prevDay.active_kcal);
      var ySleep = vbNumOrNull(prevDay.sleep_total_min);
      var yStepsDelta = (ySteps !== null && avgSteps !== null) ? ('（较7日均 ' + vbFormatSignedNum(Math.round(ySteps - avgSteps), '步') + '）') : '';
      var yCalDelta = (yCal !== null && avgCal !== null) ? ('（较7日均 ' + vbFormatSignedNum(Math.round(yCal - avgCal), 'kcal') + '）') : '';
      lines.push(
        '- 昨日完整复盘（' + prevDay.date + '）：睡眠 ' + (ySleep !== null ? vbFormatDurationMin(ySleep) : '-') +
        '（' + (prevDay.sleep_start || '?') + '-' + (prevDay.sleep_end || '?') + '）｜步数 ' +
        (ySteps !== null ? ySteps : '-') + yStepsDelta +
        '｜活动热量 ' + (yCal !== null ? yCal + 'kcal' : '-') + yCalDelta +
        (prevDay.workouts_summary ? ('｜训练：' + prevDay.workouts_summary) : '｜无专项训练')
      );
    } else {
      lines.push('- 昨日完整复盘：目前仅入库 1 天数据，补推历史后自动生成昨日对比。');
    }
  }

  lines.push('');
  lines.push('## 三、自动检测异常信号（供 Gemini 优先排查）');
  if (alerts.length === 0) {
    lines.push('- 正常：近 7 天睡眠与恢复指标未触发异常阈值。');
  } else {
    for (i = 0; i < alerts.length; i++) {
      lines.push('- ' + alerts[i]);
    }
  }

  lines.push('');
  lines.push('## 四、近 14 天逐日明细（最新在前）');
  for (i = 0; i < windowDays.length; i++) {
    var row = windowDays[i];
    var sleepPart = row.sleep_total_min !== null && row.sleep_total_min !== ''
      ? (vbFormatDurationMin(row.sleep_total_min) + '（' + (row.sleep_start || '?') + '-' + (row.sleep_end || '?') +
        ', 深睡' + (row.deep_pct !== null && row.deep_pct !== '' ? row.deep_pct + '%' : '-') +
        ', REM' + (row.rem_pct !== null && row.rem_pct !== '' ? row.rem_pct + '%' : '-') +
        (row.nap_min ? (', 小睡' + row.nap_min + 'm') : '') + '）' +
        (row.late_sleep_flag ? ' [' + row.late_sleep_flag + ']' : ''))
      : '无记录';

    var movePart = '步数 ' + (row.steps !== null && row.steps !== '' ? row.steps : '-') +
      ' / 活动热量 ' + (row.active_kcal !== null && row.active_kcal !== '' ? row.active_kcal + 'kcal' : '-') +
      (row.workouts_summary ? (' / 训练：' + row.workouts_summary) : '');

    var recPart = 'RHR ' + (row.rhr_bpm !== null && row.rhr_bpm !== '' ? row.rhr_bpm + 'bpm' : '-') +
      ' / 心率 ' + (row.hr_avg !== null && row.hr_avg !== '' ? (row.hr_min + '-' + row.hr_avg + '-' + row.hr_max) : '-') +
      ' / HRV ' + (row.hrv_rmssd_ms !== null && row.hrv_rmssd_ms !== '' ? row.hrv_rmssd_ms + 'ms' : '-') +
      ' / SpO2 ' + (row.spo2_avg_pct !== null && row.spo2_avg_pct !== '' ? (row.spo2_avg_pct + '%(低' + row.spo2_min_pct + '%)') : '-');

    var bodyPart = '';
    if (row.weight_kg !== null && row.weight_kg !== '') {
      bodyPart = ' ｜ 体重 ' + row.weight_kg + 'kg' + (row.body_fat_pct ? (' / 体脂 ' + row.body_fat_pct + '%') : '');
    }

    lines.push('### ' + row.date);
    lines.push('- 睡眠：' + sleepPart);
    lines.push('- 运动：' + movePart);
    lines.push('- 恢复：' + recPart + bodyPart);
  }

  // Workouts details section (recent 14 days)
  var validDateSet = {};
  for (i = 0; i < windowDays.length; i++) validDateSet[windowDays[i].date] = true;
  var filteredWorkouts = (recentWorkouts || []).filter(function (w) {
    return !w.local_date || validDateSet[w.local_date];
  }).sort(function (a, b) {
    return String(b.start_time || '').localeCompare(String(a.start_time || ''));
  });

  lines.push('');
  lines.push('## 五、近 14 天训练明细');
  if (filteredWorkouts.length === 0) {
    lines.push('- 近 14 天无专项训练记录。');
  } else {
    for (i = 0; i < filteredWorkouts.length; i++) {
      var w = filteredWorkouts[i];
      var titleText = w.title ? (w.title + '（' + w.exercise_name + '）') : w.exercise_name;
      var noteText = w.notes ? (' ｜ 备注：' + String(w.notes).replace(/\s+/g, ' ')) : '';
      lines.push(
        '- ' + w.local_date + ' ' + (w.start_hm || '') + '-' + (w.end_hm || '') +
        '｜' + titleText + '｜' + w.duration_min + ' 分钟' +
        (w.route_points_count > 0 ? ('｜含GPS轨迹(' + w.route_points_count + '点)') : '') +
        noteText
      );
    }
  }

  // Section 6: Google Calendar schedule & exam/activity context
  lines.push('');
  lines.push('## 六、近期日程、课表与考试安排（Google Calendar 自动同步）');
  if (scheduleInfo && scheduleInfo.error) {
    lines.push('- 暂未获取日历：' + scheduleInfo.error);
  } else if (!scheduleInfo || !Array.isArray(scheduleInfo.events)) {
    lines.push('- 未启用或暂无日历数据。');
  } else {
    var todayRef = (scheduleInfo.today_date) ||
      (meta && meta.last_sync_at && vbParseLocalDateTime(meta.last_sync_at, VB_CONFIG.DEFAULT_OFFSET_MINUTES)
        ? vbParseLocalDateTime(meta.last_sync_at, VB_CONFIG.DEFAULT_OFFSET_MINUTES).date
        : (latest ? latest.date : ''));
    var sched = vbBuildScheduleContext(scheduleInfo.events, todayRef, VB_CONFIG.DEFAULT_OFFSET_MINUTES);

    if (scheduleInfo.calendars_used && scheduleInfo.calendars_used.length > 0) {
      lines.push('- 已纳入日历：' + scheduleInfo.calendars_used.join('、'));
    }
    if (sched.early_alerts.length > 0) {
      lines.push('- 早起/早八提醒：' + sched.early_alerts.join('；'));
    }
    if (sched.important_countdowns.length > 0) {
      var cdParts = sched.important_countdowns.map(function (c) {
        var tag = c.days_left === 0 ? '今天' : (c.days_left === 1 ? '明天' : (c.days_left + '天后'));
        return c.item.title + '（' + c.item.date + '，' + tag + '）';
      });
      lines.push('- 重要节点倒计时（考试/DDL/活动）：' + cdParts.join('；'));
    }

    lines.push('### 今日安排（' + sched.today + '）');
    if (sched.today_events.length === 0) {
      lines.push('- 今日无已排日程。');
    } else {
      for (i = 0; i < sched.today_events.length; i++) {
        lines.push('- ' + vbFormatScheduleEventLine(sched.today_events[i]));
      }
    }
    if (sched.today_free_slots.length > 0) {
      var slotStrs = sched.today_free_slots.map(function (s) {
        return s.start_hm + '-' + s.end_hm + '（' + vbFormatDurationMin(s.duration_min) + '）';
      });
      lines.push('- 今日白天可用空档（08:00–22:00，适合午睡/运动）：' + slotStrs.join('、'));
    }

    lines.push('### 昨日日程回顾（' + sched.yesterday + '，供睡眠/体力归因）');
    if (sched.yesterday_events.length === 0) {
      lines.push('- 昨日无已排日程。');
    } else {
      for (i = 0; i < sched.yesterday_events.length; i++) {
        lines.push('- ' + vbFormatScheduleEventLine(sched.yesterday_events[i]));
      }
    }

    lines.push('### 未来 7 天日程');
    if (sched.upcoming_dates.length === 0) {
      lines.push('- 未来 7 天暂无已排日程。');
    } else {
      for (i = 0; i < sched.upcoming_dates.length; i++) {
        var uDate = sched.upcoming_dates[i];
        var dLeft = vbDiffDays(sched.today, uDate);
        var uItems = sched.upcoming_by_date[uDate];
        var summaryStr = uItems.map(vbFormatScheduleEventLine).join(' ｜ ');
        lines.push('- ' + uDate + '（' + (dLeft === 1 ? '明天' : (dLeft + '天后')) + '）：' + summaryStr);
      }
    }
  }

  if (Array.isArray(recentEvents) && recentEvents.length > 0) {
    lines.push('');
    lines.push('## 七、最近即时事件');
    var cap = Math.min(recentEvents.length, 5);
    for (i = 0; i < cap; i++) {
      var ev = recentEvents[i];
      lines.push('- ' + ev.occurred_at + '｜' + ev.event_type + (ev.device_name ? ('（' + ev.device_name + '）') : '') + (ev.summary ? ('：' + ev.summary) : ''));
    }
  }

  return lines.join('\n') + '\n';
}
// --- END Aggregator.gs ---

// --- BEGIN DriveStore.gs ---
/**
 * VitaBridge -> Google Drive & Gemini Bridge
 * Google Drive (raw JSONL), Google Sheets (Ledger), and Google Docs (14-day Gemini Brief) storage layer.
 */

var VB_DAILY_HEADERS = [
  'date', 'sleep_start', 'sleep_end', 'sleep_total_min', 'sleep_deep_min',
  'sleep_rem_min', 'sleep_light_min', 'sleep_awake_min', 'deep_pct', 'rem_pct',
  'nap_min', 'late_sleep_flag', 'steps', 'active_kcal', 'distance_m',
  'workouts_count', 'workouts_summary', 'rhr_bpm', 'hr_min', 'hr_avg',
  'hr_max', 'hrv_rmssd_ms', 'spo2_avg_pct', 'spo2_min_pct', 'weight_kg',
  'body_fat_pct', 'devices_battery', 'updated_at'
];

var VB_SLEEP_HEADERS = [
  'hc_id', 'local_date', 'start_time', 'end_time', 'total_sleep_min',
  'deep_min', 'rem_min', 'light_min', 'awake_min', 'is_nap',
  'title', 'notes', 'data_origin', 'updated_at'
];

var VB_WORKOUT_HEADERS = [
  'hc_id', 'local_date', 'start_time', 'end_time', 'duration_min',
  'exercise_type', 'exercise_name', 'title', 'notes', 'segments_count',
  'route_points_count', 'data_origin', 'updated_at'
];

var VB_EVENT_HEADERS = [
  'delivery_id', 'occurred_at', 'event_type', 'device_name', 'device_type',
  'payload_json', 'received_at'
];

var VB_INDEX_HEADERS = [
  'record_key', 'record_type', 'hc_id', 'local_date', 'data_origin',
  'deleted', 'updated_at', 'payload_json'
];

var VB_DELIVERY_HEADERS = [
  'delivery_id', 'kind', 'event_type', 'sent_at', 'received_at', 'record_count'
];

function vbGetProps() {
  return PropertiesService.getScriptProperties();
}

function vbGetOrCreateFolder(parent, name) {
  var iter = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent ? parent.createFolder(name) : DriveApp.createFolder(name);
}

function vbEnsureSheet(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function vbGetActiveFolderById(folderId) {
  if (!folderId) return null;
  try {
    var f = DriveApp.getFolderById(folderId);
    return f && !f.isTrashed() ? f : null;
  } catch (e) {
    return null;
  }
}

function vbIsFileActive(fileId) {
  if (!fileId) return false;
  try {
    var f = DriveApp.getFileById(fileId);
    return Boolean(f && !f.isTrashed());
  } catch (e) {
    return false;
  }
}

function vbEnsureBriefDoc(props, rootFolder) {
  var existingDocId = props.getProperty(VB_CONFIG.PROP_KEYS.BRIEF_DOC_ID);
  if (vbIsFileActive(existingDocId)) {
    try {
      return DocumentApp.openById(existingDocId);
    } catch (e) {
      // Fall through to recreate
    }
  }
  var doc = DocumentApp.create(VB_CONFIG.BRIEF_DOC_NAME);
  var docFile = DriveApp.getFileById(doc.getId());
  if (rootFolder) {
    docFile.moveTo(rootFolder);
  }
  doc.getBody().setText('# VitaBridge 近 14 天健康简报\n\n尚未收到同步数据，请在 VitaBridge 中配置 Webhook 并触发一次同步。');
  doc.saveAndClose();
  props.setProperty(VB_CONFIG.PROP_KEYS.BRIEF_DOC_ID, doc.getId());
  return DocumentApp.openById(doc.getId());
}

/**
 * Idempotently initializes Drive folders, Google Sheet ledger, Google Doc brief, and webhook key.
 * Automatically ignores trashed files/folders and recreates them cleanly.
 */
function vbInitializeWorkspace() {
  var props = vbGetProps();

  var rootFolder = vbGetActiveFolderById(props.getProperty(VB_CONFIG.PROP_KEYS.ROOT_FOLDER_ID));
  if (!rootFolder) {
    rootFolder = vbGetOrCreateFolder(null, VB_CONFIG.ROOT_FOLDER_NAME);
    props.setProperty(VB_CONFIG.PROP_KEYS.ROOT_FOLDER_ID, rootFolder.getId());
  }

  var rawFolder = vbGetActiveFolderById(props.getProperty(VB_CONFIG.PROP_KEYS.RAW_FOLDER_ID));
  if (!rawFolder) {
    rawFolder = vbGetOrCreateFolder(rootFolder, VB_CONFIG.RAW_FOLDER_NAME);
    props.setProperty(VB_CONFIG.PROP_KEYS.RAW_FOLDER_ID, rawFolder.getId());
  }

  var ss = null;
  var existingSsId = props.getProperty(VB_CONFIG.PROP_KEYS.SPREADSHEET_ID);
  if (vbIsFileActive(existingSsId)) {
    try { ss = SpreadsheetApp.openById(existingSsId); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(VB_CONFIG.SPREADSHEET_NAME);
    var ssFile = DriveApp.getFileById(ss.getId());
    ssFile.moveTo(rootFolder);
    props.setProperty(VB_CONFIG.PROP_KEYS.SPREADSHEET_ID, ss.getId());
  }

  vbEnsureSheet(ss, VB_CONFIG.SHEETS.DAILY, VB_DAILY_HEADERS);
  vbEnsureSheet(ss, VB_CONFIG.SHEETS.SLEEP, VB_SLEEP_HEADERS);
  vbEnsureSheet(ss, VB_CONFIG.SHEETS.WORKOUTS, VB_WORKOUT_HEADERS);
  vbEnsureSheet(ss, VB_CONFIG.SHEETS.EVENTS, VB_EVENT_HEADERS);
  vbEnsureSheet(ss, VB_CONFIG.SHEETS.INDEX, VB_INDEX_HEADERS);
  vbEnsureSheet(ss, VB_CONFIG.SHEETS.DELIVERIES, VB_DELIVERY_HEADERS);

  // Remove default empty "Sheet1" / "工作表1" if unused
  var defaultSheets = ['Sheet1', '工作表1'];
  for (var i = 0; i < defaultSheets.length; i++) {
    var ds = ss.getSheetByName(defaultSheets[i]);
    if (ds && ss.getSheets().length > 1 && ds.getLastRow() <= 1) {
      ss.deleteSheet(ds);
    }
  }

  var doc = vbEnsureBriefDoc(props, rootFolder);

  var key = props.getProperty(VB_CONFIG.PROP_KEYS.WEBHOOK_KEY);
  if (!key) {
    key = vbGenerateWebhookKey();
    props.setProperty(VB_CONFIG.PROP_KEYS.WEBHOOK_KEY, key);
  }
  if (!props.getProperty(VB_CONFIG.PROP_KEYS.TIMEZONE)) {
    props.setProperty(VB_CONFIG.PROP_KEYS.TIMEZONE, VB_CONFIG.DEFAULT_TIMEZONE);
  }

  return {
    rootFolderId: rootFolder.getId(),
    rootFolderUrl: rootFolder.getUrl(),
    rawFolderId: rawFolder.getId(),
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    briefDocId: doc.getId(),
    briefDocUrl: doc.getUrl(),
    webhookKey: key
  };
}

/**
 * Appends one unmodified compact JSON line to Drive `raw/YYYY-MM-DD.jsonl`
 * (full retention of GPS routes & HR samples; auto-rotates to .part2.jsonl above 8 MB).
 */
function vbAppendRawJsonl(rawFolderId, dateStr, rawBodyStr) {
  var folder = DriveApp.getFolderById(rawFolderId);
  var singleLine = String(rawBodyStr || '').replace(/\r?\n/g, '');
  var lineBytes = Utilities.newBlob(singleLine + '\n', 'text/plain').getBytes().length;

  var partNum = 1;
  while (true) {
    var fileName = partNum === 1
      ? (dateStr + '.jsonl')
      : (dateStr + '.part' + partNum + '.jsonl');
    var iter = folder.getFilesByName(fileName);
    if (!iter.hasNext()) {
      folder.createFile(fileName, singleLine + '\n', MimeType.PLAIN_TEXT);
      return fileName;
    }
    var file = iter.next();
    if (file.getSize() + lineBytes <= VB_CONFIG.MAX_RAW_PART_BYTES) {
      var existing = file.getBlob().getDataAsString('UTF-8');
      if (existing.length > 0 && existing.charAt(existing.length - 1) !== '\n') {
        existing += '\n';
      }
      file.setContent(existing + singleLine + '\n');
      return fileName;
    }
    partNum++;
  }
}

var VB_TEXT_COLUMNS = {
  date: true,
  local_date: true,
  sleep_start: true,
  sleep_end: true,
  start_time: true,
  end_time: true,
  occurred_at: true,
  sent_at: true,
  received_at: true,
  updated_at: true,
  hc_id: true,
  delivery_id: true,
  record_key: true
};

function vbNormalizeCellValue(colName, val, tz) {
  if (val instanceof Date) {
    var zone = tz || VB_CONFIG.DEFAULT_TIMEZONE;
    if (colName === 'date' || colName === 'local_date') {
      return Utilities.formatDate(val, zone, 'yyyy-MM-dd');
    }
    if (colName === 'sleep_start' || colName === 'sleep_end') {
      return Utilities.formatDate(val, zone, 'HH:mm');
    }
    return Utilities.formatDate(val, zone, "yyyy-MM-dd'T'HH:mm:ssXXX");
  }
  return val;
}

function vbReadSheetObjects(sheet, headers, tz) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var col = headers[c];
      obj[col] = vbNormalizeCellValue(col, row[c], tz);
    }
    out.push(obj);
  }
  return out;
}

function vbRewriteSheetObjects(sheet, headers, objects) {
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (!objects || objects.length === 0) return;
  var matrix = [];
  for (var i = 0; i < objects.length; i++) {
    var obj = objects[i];
    var row = [];
    for (var c = 0; c < headers.length; c++) {
      var val = obj[headers[c]];
      row.push(val === null || val === undefined ? '' : val);
    }
    matrix.push(row);
  }
  // Format date/time/id columns as plain text "@" BEFORE setValues so Sheets never mangles "YYYY-MM-DD" or "HH:mm"
  for (var colIdx = 0; colIdx < headers.length; colIdx++) {
    if (VB_TEXT_COLUMNS[headers[colIdx]]) {
      sheet.getRange(2, colIdx + 1, matrix.length, 1).setNumberFormat('@');
    }
  }
  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
}

function vbIsDuplicateDelivery(deliveriesSheet, deliveryId) {
  if (!deliveryId) return false;
  var lastRow = deliveriesSheet.getLastRow();
  if (lastRow <= 1) return false;
  var ids = deliveriesSheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(deliveryId)) return true;
  }
  return false;
}

function vbRecordDelivery(deliveriesSheet, envelope, receivedAtIso, recordCount) {
  deliveriesSheet.appendRow([
    envelope.delivery_id || '',
    envelope.kind || '',
    (envelope.event && envelope.event.type) ? envelope.event.type : '',
    envelope.sent_at || '',
    receivedAtIso,
    recordCount
  ]);
  var excess = deliveriesSheet.getLastRow() - 1 - VB_CONFIG.MAX_DELIVERIES_KEPT;
  if (excess > 0) {
    deliveriesSheet.deleteRows(2, excess);
  }
}

/**
 * Fetches yesterday/today/upcoming-7-day events across all visible Google Calendars.
 * Fails softly if Calendar permission has not yet been authorized so health sync never breaks.
 */
function vbFetchCalendarSchedule(tz) {
  var zone = tz || VB_CONFIG.DEFAULT_TIMEZONE;
  var now = new Date();
  var todayStr = Utilities.formatDate(now, zone, 'yyyy-MM-dd');
  try {
    if (typeof CalendarApp === 'undefined') {
      return { today_date: todayStr, events: [], calendars_used: [], error: 'CalendarApp 不可用' };
    }
    var props = vbGetProps();
    var includeRaw = props.getProperty(VB_CONFIG.PROP_KEYS.CALENDAR_INCLUDE) || '';
    var excludeRaw = props.getProperty(VB_CONFIG.PROP_KEYS.CALENDAR_EXCLUDE) || '';

    var includeSet = {};
    var hasInclude = false;
    includeRaw.split(',').forEach(function (s) {
      var t = s.trim().toLowerCase();
      if (t) { includeSet[t] = true; hasInclude = true; }
    });

    var excludeSet = {};
    VB_CONFIG.CALENDAR.DEFAULT_EXCLUDE_NAMES.forEach(function (n) {
      excludeSet[n.toLowerCase()] = true;
    });
    excludeRaw.split(',').forEach(function (s) {
      var t = s.trim().toLowerCase();
      if (t) excludeSet[t] = true;
    });

    var startWin = new Date(now.getTime() - VB_CONFIG.CALENDAR.LOOKBACK_DAYS * 86400000);
    var endWin = new Date(now.getTime() + (VB_CONFIG.CALENDAR.LOOKAHEAD_DAYS + 1) * 86400000);

    var calendars = CalendarApp.getAllCalendars();
    var eventsOut = [];
    var calendarsUsed = [];

    for (var ci = 0; ci < calendars.length; ci++) {
      var cal = calendars[ci];
      var calName = cal.getName() || '主日历';
      var calLower = calName.toLowerCase();
      if (hasInclude) {
        if (!includeSet[calLower]) continue;
      } else {
        if (cal.isHidden()) continue;
        if (excludeSet[calLower]) continue;
      }
      calendarsUsed.push(calName);

      var calEvents = cal.getEvents(startWin, endWin);
      for (var ei = 0; ei < calEvents.length; ei++) {
        var ev = calEvents[ei];
        try {
          if (ev.getMyStatus && ev.getMyStatus() === CalendarApp.GuestStatus.NO) continue;
        } catch (statusErr) {
          // Ignore status lookup errors on subscribed read-only calendars
        }
        var isAllDay = ev.isAllDayEvent();
        var sDate = ev.getStartTime();
        var eDate = ev.getEndTime();
        if (isAllDay) {
          // Expand multi-day all-day events (end time is exclusive midnight)
          var dayCursor = new Date(sDate.getTime());
          var guard = 0;
          while (dayCursor.getTime() < eDate.getTime() && guard < 14) {
            var dStr = Utilities.formatDate(dayCursor, zone, 'yyyy-MM-dd');
            eventsOut.push({
              calendar_name: calName,
              title: ev.getTitle() || '(无标题)',
              date: dStr,
              start_time: dStr + 'T00:00:00+08:00',
              end_time: dStr + 'T23:59:59+08:00',
              all_day: true,
              location: ev.getLocation() || ''
            });
            dayCursor = new Date(dayCursor.getTime() + 86400000);
            guard++;
          }
        } else {
          eventsOut.push({
            calendar_name: calName,
            title: ev.getTitle() || '(无标题)',
            start_time: Utilities.formatDate(sDate, zone, "yyyy-MM-dd'T'HH:mm:ssXXX"),
            end_time: Utilities.formatDate(eDate, zone, "yyyy-MM-dd'T'HH:mm:ssXXX"),
            all_day: false,
            location: ev.getLocation() || ''
          });
        }
      }
    }

    return {
      today_date: todayStr,
      events: eventsOut,
      calendars_used: calendarsUsed,
      error: null
    };
  } catch (err) {
    Logger.log('Calendar fetch skipped: ' + err);
    return {
      today_date: todayStr,
      events: [],
      calendars_used: [],
      error: '读取失败（如刚升级脚本，请在 Apps Script 编辑器重新运行一次 setup() 授权 Google Calendar 只读权限）：' + String(err)
    };
  }
}

/**
 * Rebuilds Daily_Summary, Sleep_Sessions, Workouts, and the 14-day Gemini Doc from Records_Index.
 */
function vbRebuildDerivedViews(ss, briefDocId, affectedDatesSet, deviceBatteryStr, meta) {
  var indexSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.INDEX, VB_INDEX_HEADERS);
  var dailySheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.DAILY, VB_DAILY_HEADERS);
  var sleepSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.SLEEP, VB_SLEEP_HEADERS);
  var workoutSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.WORKOUTS, VB_WORKOUT_HEADERS);
  var eventsSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.EVENTS, VB_EVENT_HEADERS);

  var indexRows = vbReadSheetObjects(indexSheet, VB_INDEX_HEADERS);

  var recordsByDate = {};
  var sleepList = [];
  var workoutList = [];

  for (var i = 0; i < indexRows.length; i++) {
    var r = indexRows[i];
    if (r.deleted === true || String(r.deleted).toLowerCase() === 'true') continue;
    var payload = null;
    try { payload = JSON.parse(String(r.payload_json || '{}')); } catch (e) { continue; }
    var dStr = String(r.local_date || '');
    if (!dStr) continue;
    if (!recordsByDate[dStr]) recordsByDate[dStr] = [];
    recordsByDate[dStr].push({
      record_type: String(r.record_type),
      hc_id: String(r.hc_id),
      local_date: dStr,
      data_origin: String(r.data_origin || ''),
      payload: payload
    });

    if (r.record_type === 'sleep_sessions') {
      sleepList.push({
        hc_id: String(r.hc_id),
        local_date: dStr,
        start_time: payload.start_time || '',
        end_time: payload.end_time || '',
        total_sleep_min: payload.total_sleep_min,
        deep_min: payload.deep_min,
        rem_min: payload.rem_min,
        light_min: payload.light_min,
        awake_min: payload.awake_min,
        is_nap: Boolean(payload.is_nap),
        title: payload.title || '',
        notes: payload.notes || '',
        data_origin: String(r.data_origin || ''),
        updated_at: String(r.updated_at || '')
      });
    } else if (r.record_type === 'exercise_sessions') {
      workoutList.push({
        hc_id: String(r.hc_id),
        local_date: dStr,
        start_time: payload.start_time || '',
        end_time: payload.end_time || '',
        start_hm: payload.start_hm || '',
        end_hm: payload.end_hm || '',
        duration_min: payload.duration_min,
        exercise_type: payload.exercise_type,
        exercise_name: payload.exercise_name || '',
        title: payload.title || '',
        notes: payload.notes || '',
        segments_count: payload.segments_count || 0,
        route_points_count: payload.route_points_count || 0,
        data_origin: String(r.data_origin || ''),
        updated_at: String(r.updated_at || '')
      });
    }
  }

  // Merge existing Daily_Summary rows with recomputed affectedDates (or full rebuild if null)
  var existingDaily = vbReadSheetObjects(dailySheet, VB_DAILY_HEADERS);
  var dailyByDate = {};
  for (i = 0; i < existingDaily.length; i++) {
    var ed = existingDaily[i];
    if (ed.date) dailyByDate[String(ed.date)] = ed;
  }

  var datesToRecompute = affectedDatesSet
    ? Object.keys(affectedDatesSet)
    : Object.keys(recordsByDate);

  var nowIso = (meta && meta.last_sync_at) || new Date().toISOString();
  for (i = 0; i < datesToRecompute.length; i++) {
    var dateKey = datesToRecompute[i];
    if (!dateKey) continue;
    var recs = recordsByDate[dateKey] || [];
    var prevBattery = dailyByDate[dateKey] ? String(dailyByDate[dateKey].devices_battery || '') : '';
    var batToUse = deviceBatteryStr || prevBattery;
    if (recs.length === 0) {
      delete dailyByDate[dateKey];
    } else {
      dailyByDate[dateKey] = vbComputeDailySummary(dateKey, recs, batToUse, nowIso);
    }
  }

  var allDaily = Object.keys(dailyByDate).sort(function (a, b) {
    return b.localeCompare(a); // newest date on top
  }).map(function (k) { return dailyByDate[k]; });

  sleepList.sort(function (a, b) { return String(b.start_time).localeCompare(String(a.start_time)); });
  workoutList.sort(function (a, b) { return String(b.start_time).localeCompare(String(a.start_time)); });

  vbRewriteSheetObjects(dailySheet, VB_DAILY_HEADERS, allDaily);
  vbRewriteSheetObjects(sleepSheet, VB_SLEEP_HEADERS, sleepList);
  vbRewriteSheetObjects(workoutSheet, VB_WORKOUT_HEADERS, workoutList);

  // Pull recent non-ping events for the Gemini brief
  var eventRows = vbReadSheetObjects(eventsSheet, VB_EVENT_HEADERS);
  var recentEvents = [];
  for (i = eventRows.length - 1; i >= 0 && recentEvents.length < 5; i--) {
    var er = eventRows[i];
    if (String(er.event_type) === 'test_ping') continue;
    recentEvents.push({
      occurred_at: String(er.occurred_at || ''),
      event_type: String(er.event_type || ''),
      device_name: String(er.device_name || ''),
      summary: String(er.payload_json || '').slice(0, 180)
    });
  }

  var tz = (meta && meta.timezone) || VB_CONFIG.DEFAULT_TIMEZONE;
  var scheduleInfo = vbFetchCalendarSchedule(tz);
  var briefText = vbRenderGeminiBrief(allDaily, workoutList, recentEvents, meta, scheduleInfo);
  var props = vbGetProps();
  var rootFolder = vbGetActiveFolderById(props.getProperty(VB_CONFIG.PROP_KEYS.ROOT_FOLDER_ID));
  var doc = vbIsFileActive(briefDocId)
    ? DocumentApp.openById(briefDocId)
    : vbEnsureBriefDoc(props, rootFolder);
  doc.getBody().setText(briefText);
  doc.saveAndClose();

  return {
    daysCount: allDaily.length,
    workoutsCount: workoutList.length,
    sleepCount: sleepList.length,
    calendarEventsCount: scheduleInfo.events ? scheduleInfo.events.length : 0,
    calendarError: scheduleInfo.error || null
  };
}

/**
 * Main ingestion transaction: persists raw JSONL, updates index & ledger, refreshes 14-day Gemini Doc.
 */
function vbIngestEnvelope(envelope, rawBodyStr) {
  var props = vbGetProps();
  var rawFolderId = props.getProperty(VB_CONFIG.PROP_KEYS.RAW_FOLDER_ID);
  var ssId = props.getProperty(VB_CONFIG.PROP_KEYS.SPREADSHEET_ID);
  var docId = props.getProperty(VB_CONFIG.PROP_KEYS.BRIEF_DOC_ID);
  if (!vbGetActiveFolderById(rawFolderId) || !vbIsFileActive(ssId) || !vbIsFileActive(docId)) {
    var healed = vbInitializeWorkspace();
    rawFolderId = healed.rawFolderId;
    ssId = healed.spreadsheetId;
    docId = healed.briefDocId;
  }

  var ss = SpreadsheetApp.openById(ssId);
  var deliveriesSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.DELIVERIES, VB_DELIVERY_HEADERS);

  if (vbIsDuplicateDelivery(deliveriesSheet, envelope.delivery_id)) {
    return { ok: true, status: 'duplicate', delivery_id: envelope.delivery_id };
  }

  var tz = envelope.timezone || props.getProperty(VB_CONFIG.PROP_KEYS.TIMEZONE) || VB_CONFIG.DEFAULT_TIMEZONE;
  var receivedAtIso = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd'T'HH:mm:ssXXX");
  var sentParts = vbParseLocalDateTime(envelope.sent_at || receivedAtIso, VB_CONFIG.DEFAULT_OFFSET_MINUTES);
  var archiveDate = sentParts ? sentParts.date : Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');

  // 1. Always archive exact unmodified raw envelope to Drive JSONL (full retention)
  var rawFileName = vbAppendRawJsonl(rawFolderId, archiveDate, rawBodyStr);

  // 2. Process by kind ("event" vs "sync")
  var deviceBatteryStr = vbFormatDevicesBattery(envelope.devices);
  var meta = {
    last_sync_at: envelope.sent_at || receivedAtIso,
    timezone: tz,
    devices_battery: deviceBatteryStr
  };

  if (envelope.kind === 'event') {
    var eventsSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.EVENTS, VB_EVENT_HEADERS);
    var ev = envelope.event || {};
    var dev = ev.device || {};
    eventsSheet.appendRow([
      envelope.delivery_id || '',
      ev.occurred_at || envelope.sent_at || receivedAtIso,
      ev.type || 'unknown',
      dev.name || '',
      dev.type || '',
      JSON.stringify(ev.payload || {}),
      receivedAtIso
    ]);
    vbRecordDelivery(deliveriesSheet, envelope, receivedAtIso, 1);

    if (ev.type !== 'test_ping') {
      vbRebuildDerivedViews(ss, docId, {}, deviceBatteryStr, meta);
    }
    return {
      ok: true,
      status: 'accepted',
      kind: 'event',
      event_type: ev.type || 'unknown',
      raw_file: rawFileName,
      delivery_id: envelope.delivery_id
    };
  }

  if (envelope.kind === 'sync') {
    var ops = vbExtractSyncOperations(envelope, VB_CONFIG.DEFAULT_OFFSET_MINUTES);
    var indexSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.INDEX, VB_INDEX_HEADERS);
    var existingIndex = vbReadSheetObjects(indexSheet, VB_INDEX_HEADERS);

    var indexMap = {};
    var hcIdToKeys = {};
    for (var i = 0; i < existingIndex.length; i++) {
      var row = existingIndex[i];
      var rk = String(row.record_key || '');
      if (!rk) continue;
      indexMap[rk] = row;
      var hid = String(row.hc_id || '');
      if (hid) {
        if (!hcIdToKeys[hid]) hcIdToKeys[hid] = [];
        hcIdToKeys[hid].push(rk);
      }
    }

    var affectedDates = {};
    for (i = 0; i < ops.upserts.length; i++) {
      var u = ops.upserts[i];
      var prev = indexMap[u.record_key];
      if (prev && prev.local_date) affectedDates[String(prev.local_date)] = true;
      if (u.local_date) affectedDates[u.local_date] = true;

      indexMap[u.record_key] = {
        record_key: u.record_key,
        record_type: u.record_type,
        hc_id: u.hc_id,
        local_date: u.local_date,
        data_origin: u.data_origin,
        deleted: false,
        updated_at: receivedAtIso,
        payload_json: JSON.stringify(u.payload)
      };
    }

    for (i = 0; i < ops.deletions.length; i++) {
      var delId = ops.deletions[i];
      var matchingKeys = hcIdToKeys[delId] || [];
      for (var k = 0; k < matchingKeys.length; k++) {
        var existingRec = indexMap[matchingKeys[k]];
        if (existingRec) {
          existingRec.deleted = true;
          existingRec.updated_at = receivedAtIso;
          if (existingRec.local_date) affectedDates[String(existingRec.local_date)] = true;
        }
      }
    }

    var mergedIndex = Object.keys(indexMap).map(function (k) { return indexMap[k]; });
    vbRewriteSheetObjects(indexSheet, VB_INDEX_HEADERS, mergedIndex);

    var stats = vbRebuildDerivedViews(ss, docId, affectedDates, deviceBatteryStr, meta);
    var totalOps = ops.upserts.length + ops.deletions.length;
    vbRecordDelivery(deliveriesSheet, envelope, receivedAtIso, totalOps);

    return {
      ok: true,
      status: 'accepted',
      kind: 'sync',
      upserts: ops.upserts.length,
      deletions: ops.deletions.length,
      affected_days: Object.keys(affectedDates).length,
      raw_file: rawFileName,
      ledger_days: stats.daysCount,
      delivery_id: envelope.delivery_id
    };
  }

  vbRecordDelivery(deliveriesSheet, envelope, receivedAtIso, 0);
  return {
    ok: true,
    status: 'ignored_unknown_kind',
    kind: envelope.kind || '',
    raw_file: rawFileName
  };
}

/**
 * Replays every .jsonl file inside Drive `VitaBridge/raw/` chronologically to rebuild
 * Records_Index, Daily_Summary, Sleep_Sessions, Workouts, Events_Log, and the 14-day Gemini Doc.
 * Automatically skips sample test payloads (`sample-sync-*`) and `test_ping` pings.
 */
function vbReplayAllRawJsonl(includeSamplePayloads) {
  var info = vbInitializeWorkspace();
  var props = vbGetProps();
  var tz = props.getProperty(VB_CONFIG.PROP_KEYS.TIMEZONE) || VB_CONFIG.DEFAULT_TIMEZONE;
  var rawFolder = DriveApp.getFolderById(info.rawFolderId);
  var ss = SpreadsheetApp.openById(info.spreadsheetId);

  var files = [];
  var iter = rawFolder.getFiles();
  while (iter.hasNext()) {
    var f = iter.next();
    if (!f.isTrashed() && /\.jsonl$/i.test(f.getName())) {
      files.push(f);
    }
  }
  files.sort(function (a, b) {
    return a.getName().localeCompare(b.getName());
  });

  var indexMap = {};
  var hcIdToKeys = {};
  var eventsRows = [];
  var deliveryRows = [];
  var seenDeliveries = {};
  var lastMeta = {
    last_sync_at: Utilities.formatDate(new Date(), tz, "yyyy-MM-dd'T'HH:mm:ssXXX"),
    timezone: tz,
    devices_battery: ''
  };
  var stats = {
    filesScanned: files.length,
    linesTotal: 0,
    syncEnvelopes: 0,
    eventEnvelopes: 0,
    pingSkipped: 0,
    sampleSkipped: 0,
    duplicateSkipped: 0,
    parseErrors: 0,
    upsertsApplied: 0,
    deletionsApplied: 0
  };

  for (var fi = 0; fi < files.length; fi++) {
    var text = files[fi].getBlob().getDataAsString('UTF-8');
    var rawLines = text.split(/\r?\n/);
    for (var li = 0; li < rawLines.length; li++) {
      var line = rawLines[li].trim();
      if (!line) continue;
      stats.linesTotal++;
      var env;
      try {
        env = JSON.parse(line);
      } catch (e) {
        stats.parseErrors++;
        continue;
      }
      var did = String(env.delivery_id || '');
      if (!includeSamplePayloads && did.indexOf('sample-sync-') === 0) {
        stats.sampleSkipped++;
        continue;
      }
      if (did && seenDeliveries[did]) {
        stats.duplicateSkipped++;
        continue;
      }
      if (did) seenDeliveries[did] = true;

      var ts = env.sent_at || lastMeta.last_sync_at;
      var bat = vbFormatDevicesBattery(env.devices);
      if (env.sent_at) lastMeta.last_sync_at = env.sent_at;
      if (env.timezone) lastMeta.timezone = env.timezone;
      if (bat) lastMeta.devices_battery = bat;

      if (env.kind === 'event') {
        var ev = env.event || {};
        if (ev.type === 'test_ping') {
          stats.pingSkipped++;
          continue;
        }
        stats.eventEnvelopes++;
        var dev = ev.device || {};
        eventsRows.push({
          delivery_id: did,
          occurred_at: ev.occurred_at || ts,
          event_type: ev.type || 'unknown',
          device_name: dev.name || '',
          device_type: dev.type || '',
          payload_json: JSON.stringify(ev.payload || {}),
          received_at: ts
        });
        deliveryRows.push({
          delivery_id: did,
          kind: 'event',
          event_type: ev.type || 'unknown',
          sent_at: ts,
          received_at: ts,
          record_count: 1
        });
        continue;
      }

      if (env.kind === 'sync') {
        stats.syncEnvelopes++;
        var ops = vbExtractSyncOperations(env, VB_CONFIG.DEFAULT_OFFSET_MINUTES);
        for (var ui = 0; ui < ops.upserts.length; ui++) {
          var u = ops.upserts[ui];
          indexMap[u.record_key] = {
            record_key: u.record_key,
            record_type: u.record_type,
            hc_id: u.hc_id,
            local_date: u.local_date,
            data_origin: u.data_origin,
            deleted: false,
            updated_at: ts,
            payload_json: JSON.stringify(u.payload)
          };
          if (!hcIdToKeys[u.hc_id]) hcIdToKeys[u.hc_id] = [];
          if (hcIdToKeys[u.hc_id].indexOf(u.record_key) < 0) {
            hcIdToKeys[u.hc_id].push(u.record_key);
          }
          stats.upsertsApplied++;
        }
        for (var di = 0; di < ops.deletions.length; di++) {
          var keys = hcIdToKeys[ops.deletions[di]] || [];
          for (var ki = 0; ki < keys.length; ki++) {
            if (indexMap[keys[ki]]) {
              indexMap[keys[ki]].deleted = true;
              indexMap[keys[ki]].updated_at = ts;
              stats.deletionsApplied++;
            }
          }
        }
        deliveryRows.push({
          delivery_id: did,
          kind: 'sync',
          event_type: '',
          sent_at: ts,
          received_at: ts,
          record_count: ops.upserts.length + ops.deletions.length
        });
      }
    }
  }

  var indexSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.INDEX, VB_INDEX_HEADERS);
  var eventsSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.EVENTS, VB_EVENT_HEADERS);
  var deliveriesSheet = vbEnsureSheet(ss, VB_CONFIG.SHEETS.DELIVERIES, VB_DELIVERY_HEADERS);

  var mergedIndex = Object.keys(indexMap).map(function (k) { return indexMap[k]; });
  vbRewriteSheetObjects(indexSheet, VB_INDEX_HEADERS, mergedIndex);
  vbRewriteSheetObjects(eventsSheet, VB_EVENT_HEADERS, eventsRows);
  vbRewriteSheetObjects(
    deliveriesSheet,
    VB_DELIVERY_HEADERS,
    deliveryRows.slice(-VB_CONFIG.MAX_DELIVERIES_KEPT)
  );

  var viewStats = vbRebuildDerivedViews(ss, info.briefDocId, null, lastMeta.devices_battery, lastMeta);
  stats.daysBuilt = viewStats.daysCount;
  stats.sleepSessions = viewStats.sleepCount;
  stats.workouts = viewStats.workoutsCount;
  return stats;
}
// --- END DriveStore.gs ---

// --- BEGIN Code.gs ---
/**
 * VitaBridge -> Google Drive & Gemini Bridge
 * Google Apps Script Web App entrypoints and maintenance helpers.
 */

function vbJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function vbExtractRequestKey(e) {
  if (!e) return '';
  if (e.parameter && e.parameter.key) return String(e.parameter.key);
  if (e.parameters && e.parameters.key && e.parameters.key.length > 0) {
    return String(e.parameters.key[0]);
  }
  return '';
}

/**
 * Run this function ONCE manually inside script.google.com after pasting the code.
 * It creates your Drive folder, Google Sheet ledger, 14-day Gemini Doc, and random webhook key.
 */
function setup() {
  var info = vbInitializeWorkspace();
  var calPreview = vbFetchCalendarSchedule(VB_CONFIG.DEFAULT_TIMEZONE);
  Logger.log('=== VitaBridge Google Drive Bridge 初始化完成 ===');
  Logger.log('Drive 根目录: ' + info.rootFolderUrl);
  Logger.log('台账 Google Sheet: ' + info.spreadsheetUrl);
  Logger.log('Gemini 14天简报 Doc: ' + info.briefDocUrl);
  Logger.log('Google Calendar 状态: ' + (calPreview.error ? calPreview.error : ('已连接 ' + calPreview.calendars_used.join('、') + '（共 ' + calPreview.events.length + ' 条近期日程）')));
  Logger.log('Webhook 密钥 (key): ' + info.webhookKey);
  Logger.log('下一步：点击右上角「部署 -> 新建部署 -> 网页应用」，将「谁可以访问」设为「任何人」，部署后在 URL 末尾拼接：');
  Logger.log('?key=' + info.webhookKey);
  return info;
}

/**
 * Lightweight health check endpoint: GET https://script.google.com/macros/s/<ID>/exec?key=<KEY>
 */
function doGet(e) {
  var expectedKey = vbGetProps().getProperty(VB_CONFIG.PROP_KEYS.WEBHOOK_KEY) || '';
  var providedKey = vbExtractRequestKey(e);
  if (!vbConstantTimeEquals(providedKey, expectedKey)) {
    return vbJsonResponse({ ok: false, error: 'unauthorized' });
  }
  return vbJsonResponse({
    ok: true,
    service: 'vitabridge-gas-bridge',
    version: VB_CONFIG.VERSION
  });
}

/**
 * VitaBridge Webhook endpoint: POST https://script.google.com/macros/s/<ID>/exec?key=<KEY>
 */
function doPost(e) {
  var expectedKey = vbGetProps().getProperty(VB_CONFIG.PROP_KEYS.WEBHOOK_KEY) || '';
  var providedKey = vbExtractRequestKey(e);
  if (!vbConstantTimeEquals(providedKey, expectedKey)) {
    return vbJsonResponse({ ok: false, error: 'unauthorized' });
  }

  if (!e || !e.postData || !e.postData.contents) {
    return vbJsonResponse({ ok: false, error: 'empty_body' });
  }

  var rawBody = String(e.postData.contents);
  var envelope;
  try {
    envelope = JSON.parse(rawBody);
  } catch (parseErr) {
    return vbJsonResponse({ ok: false, error: 'invalid_json', detail: String(parseErr) });
  }

  if (!envelope || Number(envelope.schema_version) !== 1) {
    return vbJsonResponse({ ok: false, error: 'unsupported_schema_version' });
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(VB_CONFIG.LOCK_TIMEOUT_MS);
  } catch (lockErr) {
    return vbJsonResponse({ ok: false, error: 'lock_timeout', detail: String(lockErr) });
  }

  try {
    var result = vbIngestEnvelope(envelope, rawBody);
    return vbJsonResponse(result);
  } catch (err) {
    Logger.log('doPost error: ' + err + '\n' + (err && err.stack ? err.stack : ''));
    return vbJsonResponse({ ok: false, error: 'internal_error', detail: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Maintenance helper: rebuilds Daily_Summary, Sleep_Sessions, Workouts, and the 14-day Gemini Doc
 * from scratch using Records_Index.
 */
function rebuildAllFromLedger() {
  var info = vbInitializeWorkspace();
  var props = vbGetProps();
  var tz = props.getProperty(VB_CONFIG.PROP_KEYS.TIMEZONE) || VB_CONFIG.DEFAULT_TIMEZONE;
  var ss = SpreadsheetApp.openById(info.spreadsheetId);
  var nowIso = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd'T'HH:mm:ssXXX");
  var stats = vbRebuildDerivedViews(ss, info.briefDocId, null, '', {
    last_sync_at: nowIso,
    timezone: tz,
    devices_battery: ''
  });
  Logger.log('Rebuild complete: ' + JSON.stringify(stats));
  return stats;
}

/**
 * Re-imports all historical .jsonl files from Drive `VitaBridge/raw/` (including any
 * manually uploaded VitaBridge SAF JSONL files) and rebuilds the Sheet ledger & 14-day Doc.
 */
function replayAllRawJsonl() {
  var stats = vbReplayAllRawJsonl(false);
  Logger.log('Replay raw JSONL complete: ' + JSON.stringify(stats));
  return stats;
}

/**
 * Installs a daily 07:30 morning trigger that refreshes the 14-day Gemini Doc
 * with today's fresh Google Calendar schedule + countdowns even if the phone hasn't synced yet.
 */
function setupDailyCalendarTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'rebuildAllFromLedger') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('rebuildAllFromLedger')
    .timeBased()
    .everyDays(1)
    .atHour(7)
    .nearMinute(30)
    .create();
  Logger.log('Daily 07:30 calendar/brief refresh trigger installed.');
}

/**
 * Self-test helper inside Apps Script editor: simulates a VitaBridge v1 sync payload + event.
 */
function testWithSamplePayload() {
  vbInitializeWorkspace();
  var sampleSync = {
    schema_version: 1,
    delivery_id: 'sample-sync-' + new Date().getTime(),
    sent_at: '2026-12-30T08:10:00+08:00',
    timezone: 'Asia/Shanghai',
    kind: 'sync',
    app: { flavor: 'vitabridge', version_name: '0.2.8', version_code: 271 },
    sync: {
      mode: 'incremental',
      window_start: '2026-12-29T22:00:00+08:00',
      window_end: '2026-12-30T08:10:00+08:00',
      records: {
        sleep_sessions: [
          {
            hc_id: 'sample-sleep-001',
            data_origin: 'nodomain.freeyourgadget.vitabridge',
            start_time: '2026-12-30T00:45:00+08:00',
            end_time: '2026-12-30T07:05:00+08:00',
            stages: [
              { start_time: '2026-12-30T00:45:00+08:00', end_time: '2026-12-30T02:15:00+08:00', stage: 5 },
              { start_time: '2026-12-30T02:15:00+08:00', end_time: '2026-12-30T05:30:00+08:00', stage: 4 },
              { start_time: '2026-12-30T05:30:00+08:00', end_time: '2026-12-30T07:05:00+08:00', stage: 6 }
            ]
          }
        ],
        steps: [
          {
            hc_id: 'sample-steps-001',
            data_origin: 'nodomain.freeyourgadget.vitabridge',
            start_time: '2026-12-30T07:10:00+08:00',
            end_time: '2026-12-30T08:00:00+08:00',
            count: 3420
          }
        ],
        active_calories_burned: [
          {
            hc_id: 'sample-cal-001',
            data_origin: 'nodomain.freeyourgadget.vitabridge',
            start_time: '2026-12-30T07:10:00+08:00',
            end_time: '2026-12-30T08:00:00+08:00',
            kcal: 245.5
          }
        ],
        resting_heart_rate: [
          { hc_id: 'sample-rhr-001', data_origin: 'nodomain.freeyourgadget.vitabridge', time: '2026-12-30T07:05:00+08:00', bpm: 58 }
        ],
        hrv_rmssd: [
          { hc_id: 'sample-hrv-001', data_origin: 'nodomain.freeyourgadget.vitabridge', time: '2026-12-30T06:30:00+08:00', rmssd_ms: 46.5 }
        ],
        spo2: [
          { hc_id: 'sample-spo2-001', data_origin: 'nodomain.freeyourgadget.vitabridge', time: '2026-12-30T06:30:00+08:00', percentage: 98.0 }
        ],
        exercise_sessions: [
          {
            hc_id: 'sample-workout-001',
            data_origin: 'com.opengym.app',
            start_time: '2026-12-30T07:20:00+08:00',
            end_time: '2026-12-30T07:55:00+08:00',
            exercise_type: 56,
            title: '晨跑',
            notes: '配速轻松，体感不错',
            route: [{ time: '2026-12-30T07:20:00+08:00', latitude: 31.2304, longitude: 121.4737 }]
          }
        ]
      },
      deletions: []
    },
    devices: [
      { name: 'Mi Band', type: 'fitness_band', address_hash: 'abc123', battery_percent: 82, state: 'initialized' }
    ]
  };

  var raw = JSON.stringify(sampleSync);
  var res = vbIngestEnvelope(sampleSync, raw);
  Logger.log('Sample ingestion result: ' + JSON.stringify(res));
  return res;
}
// --- END Code.gs ---
